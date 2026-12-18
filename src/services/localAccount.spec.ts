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

it('keeps history across logout and deletes only the active account', async () => {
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
