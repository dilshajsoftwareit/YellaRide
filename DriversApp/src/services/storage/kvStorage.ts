export interface KvStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

function resolveAsyncStorage(): KvStorage | null {
  try {
    // Lazy require avoids crashing pure Jest unit tests that import stores without native AsyncStorage mocks.
    const mod = require('@react-native-async-storage/async-storage') as {
      default?: KvStorage;
    };
    return mod?.default ?? null;
  } catch {
    return null;
  }
}

export const kvStorage: KvStorage = {
  async getItem(key) {
    const store = resolveAsyncStorage();
    if (!store) return null;
    try {
      return await store.getItem(key);
    } catch {
      return null;
    }
  },

  async setItem(key, value) {
    const store = resolveAsyncStorage();
    if (!store) return;
    try {
      await store.setItem(key, value);
    } catch {
      // Best-effort persistence in constrained environments
    }
  },

  async removeItem(key) {
    const store = resolveAsyncStorage();
    if (!store) return;
    try {
      await store.removeItem(key);
    } catch {
      // Best-effort cleanup
    }
  },
};
