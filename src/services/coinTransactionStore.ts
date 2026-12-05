import AsyncStorage from '@react-native-async-storage/async-storage';

async function storageKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return `coinTxDates:${phone}`;
}

export async function recordCoinRewardOpened(rewardId: string) {
  const key = await storageKey();
  const raw = await AsyncStorage.getItem(key);
  const dates = raw ? JSON.parse(raw) as Record<string, string> : {};
  if (!dates[rewardId]) {
    dates[rewardId] = new Date().toISOString();
    await AsyncStorage.setItem(key, JSON.stringify(dates));
  }
}

export async function getCoinRewardDates(): Promise<Record<string, string>> {
  const raw = await AsyncStorage.getItem(await storageKey());
  return raw ? JSON.parse(raw) as Record<string, string> : {};
}
