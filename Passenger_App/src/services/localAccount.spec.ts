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
  await saveProfile({ name: 'Ravi', email: 'a@example.org', phone: '9000000002' });
  await saveData('history', 'ride');
  await logoutCurrentAccount();
  await loginAs('9000000003');
  expect(await getData('history')).toBeNull();
  await saveData('history', 'other');
  await logoutCurrentAccount();
  expect((await loginAs('9000000002')).hasProfile).toBe(true);
  expect((await getProfile()).phone).toBe('9000000002');
  expect(await getData('history')).toBe('ride');
  await clearUserData();
  expect(db.has('history:9000000001')).toBe(false);
  expect(db.get('history:9000000003')).toBe('other');
  expect((await loginAs('9000000002')).hasProfile).toBe(false);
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

it('rejects identity edits before writing anything and preserves locks across sign-in', async () => {
  db.clear();
  await loginAs('9000000011');
  await saveProfile({ name: 'Anita', gender: 'Female' });
  for (const patch of [{ name: 'Someone' }, { name: '' }, { gender: 'Male' }, { gender: '' }]) {
    await expect(saveProfile({ ...patch, city: 'Changed' })).rejects.toThrow('Contact support');
  }
  expect((await getProfile()).city).toBe('');
  await saveProfile({ photo: 'photo', phone: '9000000012', email: 'a@example.org', dob: '2000-01-01', city: 'Vizag' });
  await logoutCurrentAccount();
  await loginAs('9000000012');
  expect(await getProfile()).toMatchObject({ name: 'Anita', gender: 'Female', city: 'Vizag', photo: 'photo' });
  await expect(saveProfile({ name: 'Changed' })).rejects.toThrow('Contact support');
});

it('allows only one choice after skipping gender, including simultaneous saves', async () => {
  db.clear();
  await loginAs('9000000013');
  await saveProfile({ name: 'Alex', gender: '' });
  await expect(saveProfile({ gender: 'invalid' })).rejects.toThrow('Invalid gender');
  const results = await Promise.allSettled([
    saveProfile({ gender: 'Prefer not to say' }), saveProfile({ gender: 'Other' }),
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
    await loginAs(phone);
    await saveProfile({ name: 'Test Rider', gender });
    await logoutCurrentAccount();
  }
  for (const [phone, gender] of [...cases, cases[0], cases[1], cases[0]]) {
    await loginAs(phone);
    const profile = await getProfile();
    expect(profile.gender).toBe(gender ?? '');
    const expected = gender === 'Female'
      ? { wallpaper: 'Female', fill: '#FBC4DA', soft: '#FFE8F1', accent: '#A8195B' }
      : { wallpaper: 'Male', fill: '#B3E3F8', soft: '#E3F5FD', accent: '#0369A1' };
    const theme = getProfileTheme(profile.gender);
    expect(new Set(theme.tiles).size).toBe(8); // Distinct merge tiles from 2 through 256.
    expect(theme).toMatchObject({ ...expected, navy: '#0B1B3A' });
    await logoutCurrentAccount();
  }
});
