import { getProfileTheme } from '../theme/colors';
import { expect, it, vi } from 'vitest';
import { getProfile, loginAs, saveProfile } from './userProfile';
import { getData, saveData } from './storageService';
import { clearUserData, logoutCurrentAccount } from './authSession';

const db = vi.hoisted(() => new Map<string, string>());
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {
  getItem: async (k: string) => db.get(k) ?? null,
  setItem: async (k: string, v: string) => db.set(k, v),
  removeItem: async (k: string) => db.delete(k),
  getAllKeys: async () => Array.from(db.keys()),
  multiGet: async (keys: string[]) => keys.map(k => [k, db.get(k)]),
  multiRemove: async (keys: string[]) => keys.forEach(k => db.delete(k)),
} }));
vi.mock('./reminders', () => ({ syncReminders: async () => undefined }));
vi.mock('./authStorage', () => ({
  clearLastAccount: vi.fn(), saveLastAccount: vi.fn(), clearStoredSessionTokens: vi.fn(),
}));

it('repairs stale numbers and ignores editable phone aliases across login', async () => {
  db.clear();
  db.set('profileSnap:6305938614', JSON.stringify({ name: 'Ravi', phone: '9163059386' }));
  db.set('userContactPhone', '9163059386');
  db.set('contactLink:9123456789', '6305938614');
  await loginAs('+916305938614');
  expect((await getProfile()).phone).toBe('6305938614');
  expect(JSON.parse(db.get('profileSnap:6305938614')!).phone).toBe('+916305938614');
  await logoutCurrentAccount();
  expect((await loginAs('9123456789')).hasProfile).toBe(false);
  await saveProfile({ name: 'Test' });
  expect(JSON.parse(db.get('profileSnap:9123456789')!).phone).toBe('+919123456789');
  await logoutCurrentAccount();
  await loginAs('9123456789');
  expect((await getProfile()).phone).toBe('9123456789');
});

it('preserves an omitted email and clears it only when explicitly set to null', async () => {
  db.clear();
  await loginAs('9000000005');
  await saveProfile({ email: 'saved@example.org' });
  await saveProfile({ name: 'Ravi' });
  expect((await getProfile()).email).toBe('saved@example.org');
  await expect(saveProfile({ email: '' })).rejects.toThrow('Invalid email');
  expect((await getProfile()).email).toBe('saved@example.org');
  await saveProfile({ email: null });
  expect((await getProfile()).email).toBe('');
  expect(db.has('contactLink:saved@example.org')).toBe(false);
});

it('keeps history across logout and deletes only the active account', async () => {
  db.clear();
  await loginAs('9000000001');
  await expect(saveProfile({email: ''})).rejects.toThrow();
  await saveProfile({ name: 'Ravi', email: 'a@example.org' });
  await saveData('history', 'ride');
  await logoutCurrentAccount();
  await loginAs('9000000003');
  expect(await getData('history')).toBeNull();
  await saveData('history', 'other');
  await logoutCurrentAccount();
  expect((await loginAs('9000000001')).hasProfile).toBe(true);
  expect((await getProfile()).phone).toBe('9000000001');
  expect(await getData('history')).toBe('ride');
  await clearUserData();
  expect(db.has('history:9000000001')).toBe(false);
  expect(db.get('history:9000000003')).toBe('other');
  expect((await loginAs('9000000001')).hasProfile).toBe(false);
});

it('rejects a second account claiming an existing email and safely handles corrupt snapshots', async () => {
  db.clear();
  db.set('profileSnap:9000000004', '{invalid');
  expect((await loginAs('9000000004')).hasProfile).toBe(false);
  await saveProfile({name: 'First', email: 'demo@example.org'});
  await logoutCurrentAccount();
  await loginAs('9000000005');
  await expect(saveProfile({name: 'Second', email: 'DEMO@example.org'})).rejects.toThrow();
  expect((await getProfile()).name).toBe('');
});

it('persists a renamed profile across sign-in while keeping gender and phone locked', async () => {
  db.clear();
  await loginAs('9000000011');
  await saveProfile({ name: 'Anita', gender: 'Female' });
  for (const patch of [{ gender: 'Male' }, { gender: '' }]) {
    await expect(saveProfile({ ...patch, city: 'Changed' })).rejects.toThrow('Contact support');
  }
  expect((await getProfile()).city).toBe('');
  await expect(saveProfile({ phone: '9000000012' })).rejects.toThrow('Contact support');
  await saveProfile({ name: '  Anita   Rao  ', photo: 'photo', email: 'a@example.org', dob: '2000-01-01', city: 'Vizag' });
  await logoutCurrentAccount();
  await loginAs('9000000011');
  expect(await getProfile()).toMatchObject({ name: 'Anita Rao', phone: '9000000011', gender: 'Female', city: 'Vizag', photo: 'photo' });
  await expect(saveProfile({ name: 'Invalid1' })).rejects.toThrow('Invalid name');
  expect((await getProfile()).name).toBe('Anita Rao');
});

it('rejects Other for signup while preserving legacy accounts', async () => {
  db.clear();
  await loginAs('9000000028');
  await expect(saveProfile({ name: 'New Rider', gender: 'Other' })).rejects.toThrow('Invalid gender');
  db.set('profileSnap:9000000029', JSON.stringify({ name: 'Existing Rider', gender: 'Other' }));
  await loginAs('9000000029');
  await saveProfile({ name: 'Updated Rider' });
  expect((await getProfile()).gender).toBe('Other');
  await expect(saveProfile({ gender: 'Male' })).rejects.toThrow('Contact support');
});

it('allows only one choice after skipping gender, including simultaneous saves', async () => {
  db.clear();
  await loginAs('9000000013');
  await saveProfile({ name: 'Alex', gender: '' });
  await expect(saveProfile({ gender: 'invalid' })).rejects.toThrow('Invalid gender');
  const results = await Promise.allSettled([
    saveProfile({ gender: 'Prefer not to say' }), saveProfile({ gender: 'Male' }),
  ]);
  expect(results.map(r => r.status)).toEqual(['fulfilled', 'rejected']);
  expect((await getProfile()).gender).toBe('Prefer not to say');
});

it('selects the shared referral and games palette from each restored account, including skipped gender', async () => {
  db.clear();
  const cases = [
    ['9000000020', 'Female'],
    ['9000000021', 'Male'],
    ['9000000022', 'Other'],
    ['9000000023', 'Prefer not to say'],
    ['9000000024', undefined],
  ] as const;
  for (const [phone, gender] of cases) {
    if (gender === 'Other') {
      db.set('profileSnap:' + phone, JSON.stringify({ name: 'Test Rider', gender }));
      continue;
    }
    await loginAs(phone);
    await saveProfile({ name: 'Test Rider', gender });
    await logoutCurrentAccount();
  }
  for (const [phone, gender] of [...cases, cases[0], cases[1], cases[0]]) {
    await loginAs(phone);
    const profile = await getProfile();
    expect(profile.gender).toBe(gender ?? '');
    const wallpaper = gender === 'Other' ? null : gender ?? null;
    const fill = wallpaper === 'Female' ? '#FBCFE3' : wallpaper === 'Male' ? '#B3E2F9'
      : wallpaper === 'Prefer not to say' ? '#D3D7EF' : '#E1E3E7';
    const expected = { wallpaper, fill, accent: '#0057FF' };
    const theme = getProfileTheme(profile.gender);
    expect(new Set(theme.tiles).size).toBe(8); // Distinct merge tiles from 2 through 256.
    expect(theme).toMatchObject({ ...expected, navy: '#0B1B3A' });
    await logoutCurrentAccount();
  }
});

it('persists successive local edits to name, email and DOB across reopening', async () => {
  db.clear();
  await loginAs('6305938614');
  await saveProfile({ name: 'Anita', gender: 'Female', dob: '2000-01-01' });
  await saveProfile({ name: 'Meera Rao' });
  expect((await getProfile()).name).toBe('Meera Rao');
  await saveProfile({ email: 'meera@example.org', dob: '2001-02-03' });
  await logoutCurrentAccount();
  await loginAs('6305938614');
  expect(await getProfile()).toMatchObject({
    name: 'Meera Rao', email: 'meera@example.org', dob: '2001-02-03',
    phone: '6305938614', gender: 'Female',
  });
});

it('keeps the stored name on network failure and retries the normalized PUT', async () => {
  db.clear();
  db.set('userPhone', '6305938614');
  db.set('userName', 'Anita');
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_PROFILE_API_URL', 'https://profile.example.org');
  vi.doMock('expo-secure-store', () => ({ getItemAsync: async () => 'test-token' }));
  const request = vi.fn().mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce({ ok: true, status: 204 });
  vi.stubGlobal('fetch', request);
  try {
    const service = await import('./userProfile');
    const changes = { name: '  Meera   Rao ' };
    await expect(service.saveProfile(changes)).rejects.toThrow('Offline');
    expect((await service.getProfile()).name).toBe('Anita');
    expect(changes.name).toBe('  Meera   Rao ');
    await expect(service.saveProfile(changes)).rejects.toThrow('Profile request failed: 503');
    expect((await service.getProfile()).name).toBe('Anita');
    await service.saveProfile(changes);
    expect(request).toHaveBeenLastCalledWith('https://profile.example.org/users/me',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ name: 'Meera Rao' }) }));
    expect((await service.getProfile()).name).toBe('Meera Rao');
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.doUnmock('expo-secure-store');
    vi.resetModules();
  }
});
