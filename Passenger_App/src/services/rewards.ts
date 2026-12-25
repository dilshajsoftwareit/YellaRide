import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules } from 'react-native';
import { uuid } from 'expo';
import { getItemAsync } from 'expo-secure-store';

const origin = process.env.EXPO_PUBLIC_PROFILE_API_URL;
const bundle = __DEV__ && !origin ? NativeModules.SourceCode?.getConstants?.().scriptURL : '';
const demo = bundle?.match(/^https?:\/\/[^/]+/)?.[0];
export const rewardsConfigured = !!origin || !!demo;

const demoIds = new Map<string, Promise<string>>();
function demoId(account: string) {
  let task = demoIds.get(account);
  if (!task) {
    const key = 'demoRewardId:' + account;
    task = AsyncStorage.getItem(key).then(async saved => {
      if (saved) return saved;
      const id = uuid.v4();
      await AsyncStorage.setItem(key, id);
      return id;
    });
    demoIds.set(account, task);
  }
  return task;
}

export type RewardDay = 'pending' | 'completed';
export type RewardProgress = {
  weeks: { days: RewardDay[]; unlocked: boolean; creditId: string | null }[];
  earned: number;
  completedDays: number;
  expiry: string | null;
  refreshInMs: number;
};
type WalletSnapshot = {
  balance: number;
  transactions: { id: string; amount: number; date: number }[];
};

async function request<T>(path: string, post?: object, account?: string): Promise<T> {
  const id = account ?? await AsyncStorage.getItem('userPhone');
  if (!id) throw new Error('Sign in required');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (demo) {
    headers['X-Demo-Account'] = await demoId(id);
  } else {
    if (!origin?.startsWith('https://')) throw new Error('Secure rewards API required');
    const token = await getItemAsync('accessToken');
    if (!token) throw new Error('Sign in required');
    headers.Authorization = 'Bearer ' + token;
    headers['X-Expected-Account'] = id;
  }
  const base = demo ? demo + '/__yellaride-demo/' : origin + '/users/me/';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(base + path, {
      method: post ? 'POST' : 'GET', headers, signal: controller.signal,
      body: post ? JSON.stringify(post) : undefined,
    });
    if (!response.ok || await AsyncStorage.getItem('userPhone') !== id) throw new Error('Rewards unavailable');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Only new completions enter the outbox. Never import or rewrite old ride history.
const listeners = new Set<(account: string) => void>();
export function onRewardChange(listener: (account: string) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const prefix = (account: string) => 'rewardSync:' + (demo ? 'demo:' : 'api:') + encodeURIComponent(account) + ':';
const syncing = new Map<string, Promise<void>>();

function flush(account: string) {
  const pending = syncing.get(account) ?? Promise.resolve();
  const next = pending.catch(() => undefined).then(async () => {
    const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefix(account)));
    if (!keys.length) return;
    const events = (await AsyncStorage.multiGet(keys)).flatMap(([key, raw]) => {
      if (!raw) return [];
      const event: { rideId: string; completedAt: number } = JSON.parse(raw);
      return [{ key, ...event }];
    }).sort((a, b) => a.completedAt - b.completedAt);
    for (const { key, rideId, completedAt } of events) {
      const reply = await request<{ confirmed: boolean }>('rewards/sync',
        demo ? { rideId, completedAt } : { rideId }, account);
      if (reply.confirmed) await AsyncStorage.removeItem(key);
    }
  }).finally(() => {
    if (syncing.get(account) === next) syncing.delete(account);
  });
  syncing.set(account, next);
  return next;
}

export async function queueCompletedRide(rideId: string, completedAt: number) {
  if (!rewardsConfigured) return;
  const account = await AsyncStorage.getItem('userPhone');
  if (!account) return;
  const key = prefix(account) + rideId;
  if (!await AsyncStorage.getItem(key)) await AsyncStorage.setItem(key, JSON.stringify({ rideId, completedAt }));
  void flush(account).then(() => listeners.forEach(notify => notify(account)))
    .catch(() => console.warn('Reward sync will retry on focus'));
}

export async function fetchProgress(account: string) {
  await flush(account).catch(() => undefined);
  return request<RewardProgress>('rewards', undefined, account);
}

export function rewardWallet(): Promise<WalletSnapshot> {
  return rewardsConfigured ? request<WalletSnapshot>('reward-wallet') : Promise.resolve({ balance: 0, transactions: [] });
}

export function spendRewards(rideId: string, amount: number) {
  return request<{ ok: boolean; balance: number }>('reward-wallet/pay', { rideId, amount });
}
