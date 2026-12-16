export interface KvStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

function resolveAsyncStorage(): KvStorage | null {
  try {
    // Resolve lazily so environments without the native module can still render previews.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-async-storage/async-storage').default as KvStorage;
  } catch {
    return null;
  }
}

export const kvStorage: KvStorage = {
  async getItem(key) {
    try {
      return await resolveAsyncStorage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },

  async setItem(key, value) {
    try {
      await resolveAsyncStorage()?.setItem(key, value);
    } catch {
      // Best-effort persistence in constrained environments
    }
  },

  async removeItem(key) {
    try {
      await resolveAsyncStorage()?.removeItem(key);
    } catch {
      // Best-effort cleanup
    }
  },
};
