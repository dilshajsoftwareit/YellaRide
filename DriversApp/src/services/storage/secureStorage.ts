import * as SecureStore from 'expo-secure-store';

export class SecureStorageUnavailableError extends Error {
  constructor(
    message = 'Encrypted device storage (SecureStore) is unavailable. Refusing to store tokens in plaintext.',
  ) {
    super(message);
    this.name = 'SecureStorageUnavailableError';
  }
}

async function assertSecureStoreAvailable(): Promise<void> {
  let available = false;
  try {
    available = await SecureStore.isAvailableAsync();
  } catch {
    available = false;
  }
  if (!available) {
    throw new SecureStorageUnavailableError();
  }
}

export const secureStorage = {
  async setItem(key: string, value: string): Promise<void> {
    await assertSecureStoreAvailable();
    await SecureStore.setItemAsync(key, value);
  },

  async getItem(key: string): Promise<string | null> {
    await assertSecureStoreAvailable();
    return SecureStore.getItemAsync(key);
  },

  async deleteItem(key: string): Promise<void> {
    await assertSecureStoreAvailable();
    await SecureStore.deleteItemAsync(key);
  },
};
