import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLastAccount, getLastAccount, saveLastAccount } from './authStorage';

const storage = vi.hoisted(() => {
  const asyncValues = new Map<string, string>();
  const secureValues = new Map<string, string>();

  return {
    asyncValues,
    secureValues,
    asyncStorage: {
      getItem: vi.fn(async (key: string) => asyncValues.get(key) ?? null),
      setItem: vi.fn(async (key: string, value: string) => { asyncValues.set(key, value); }),
      removeItem: vi.fn(async (key: string) => { asyncValues.delete(key); }),
    },
    secureStore: {
      getItemAsync: vi.fn(async (key: string) => secureValues.get(key) ?? null),
      setItemAsync: vi.fn(async (key: string, value: string) => { secureValues.set(key, value); }),
      deleteItemAsync: vi.fn(async (key: string) => { secureValues.delete(key); }),
    },
  };
});

vi.mock('@react-native-async-storage/async-storage', () => ({ default: storage.asyncStorage }));
vi.mock('expo-secure-store', () => storage.secureStore);

describe('saved account storage', () => {
  beforeEach(() => {
    storage.asyncValues.clear();
    storage.secureValues.clear();
    vi.clearAllMocks();
  });

  it('stores only a masked phone in AsyncStorage and restores the phone from SecureStore', async () => {
    await saveLastAccount({
      name: 'Jaswanth Rao',
      phone: '8294510205',
      email: 'jaswanth@example.com',
      gender: '',
      photo: 'https://example.com/avatar.png',
    }, 'account-1');

    const rawSnapshot = storage.asyncValues.get('lastAccount');
    expect(rawSnapshot).toBeDefined();
    expect(rawSnapshot).not.toContain('8294510205');
    expect(JSON.parse(rawSnapshot ?? '{}')).toEqual({
      name: 'Jaswanth Rao',
      maskedPhone: '+91 82\u2022\u2022\u2022\u2022\u2022205',
      initial: 'J',
      userId: 'account-1',
      photo: 'https://example.com/avatar.png',
    });
    expect(storage.secureValues.get('lastAccountPhone')).toBe('+918294510205');
    await expect(getLastAccount()).resolves.toMatchObject({
      name: 'Jaswanth Rao',
      maskedPhone: '+91 82\u2022\u2022\u2022\u2022\u2022205',
      phone: '8294510205',
    });
  });

  it('rejects invalid numbers without writing saved account data', async () => {
    await expect(saveLastAccount({
      name: 'Test',
      phone: '123',
      email: '',
      gender: '',
    }, 'account-1')).rejects.toThrow('A valid phone number is required');

    expect(storage.asyncStorage.setItem).not.toHaveBeenCalled();
    expect(storage.secureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('uses a stable opaque local id when no backend user id is available', async () => {
    const profile = {
      name: 'Jaswanth Rao',
      phone: '8294510205',
      email: '',
      gender: '',
    };

    await saveLastAccount(profile);
    const first = await getLastAccount();
    await saveLastAccount(profile);
    const refreshed = await getLastAccount();

    expect(first?.userId).toMatch(/^local-/);
    expect(first?.userId).toBe(refreshed?.userId);
    expect(storage.asyncValues.get('lastAccount')).not.toContain(profile.phone);
  });

  it('removes the snapshot and secure phone when the account is cleared', async () => {
    await saveLastAccount({
      name: 'Jaswanth Rao',
      phone: '8294510205',
      email: '',
      gender: '',
    }, 'account-1');

    await clearLastAccount();

    expect(storage.asyncValues.has('lastAccount')).toBe(false);
    expect(storage.secureValues.has('lastAccountPhone')).toBe(false);
  });
});
