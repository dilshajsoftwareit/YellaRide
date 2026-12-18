import AsyncStorage from '@react-native-async-storage/async-storage';

async function scopedKey(key: string) {
  const id = await AsyncStorage.getItem('userPhone');
  return key + ':' + (id || 'guest');
}

export async function migrateSessionData() {
  const id = await AsyncStorage.getItem('userPhone');
  if (!id) return;
  for (const key of ['savedRiders', 'recentIntercityPlaces', 'savedHome', 'savedWork', 'walletBalance', 'walletTx', 'payMethodLabel', 'payCoupon', 'helpTickets']) {
    const old = await AsyncStorage.getItem(key);
    if (old === null) continue;
    const target = key + ':' + id;
    if (await AsyncStorage.getItem(target) === null) await AsyncStorage.setItem(target, old);
    await AsyncStorage.removeItem(key);
  }
}

export async function getData(key: string) {
  return AsyncStorage.getItem(await scopedKey(key));
}
export async function saveData(key: string, value: string) {
  await AsyncStorage.setItem(await scopedKey(key), value);
}
export async function removeData(key: string) {
  await AsyncStorage.removeItem(await scopedKey(key));
}
export async function updateData(key: string, change: (old: string | null) => string) {
  const target = await scopedKey(key);
  await AsyncStorage.setItem(target, change(await AsyncStorage.getItem(target)));
}

export const accountStorage = {
  getItem: getData,
  setItem: saveData,
  removeItem: removeData,
  async multiGet(keys: string[]): Promise<[string, string | null][]> {
    return Promise.all(keys.map(async key => [key, await getData(key)] as [string, string | null]));
  },
};
