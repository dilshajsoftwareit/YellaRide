import AsyncStorage from '@react-native-async-storage/async-storage';
import { REWARDS, storageKey } from '../screens/profile/MyRewardsScreen';
import { getCoinRewardDates } from './coinTransactionStore';

export type CoinTx = {
  id: string;
  text: string;
  coins: number;
  createdAt?: string;
  reference?: string;
  balanceAfter?: number;
};

const ALWAYS = 'coinsAlwaysUse';

async function openedIds(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(await storageKey());
  return raw ? JSON.parse(raw) as string[] : [];
}

// Coins come from the scratch cards opened in My Rewards. Later: GET /coins and GET /coins/transactions.
export async function getCoinTransactions(): Promise<CoinTx[]> {
  const [ids, dates] = await Promise.all([openedIds(), getCoinRewardDates()]);
  const transactions: CoinTx[] = REWARDS.filter((r) => r.kind === 'coins' && ids.includes(r.id)).map((r) => ({
    id: r.id,
    text: 'Coins earned from scratch card',
    coins: r.coins ?? 0,
    createdAt: dates[r.id],
    reference: r.title,
  }));
  const allDated = transactions.every((tx) => !!tx.createdAt && Number.isFinite(Date.parse(tx.createdAt)));
  if (allDated) {
    let balance = 0;
    for (const tx of [...transactions].sort((a, b) => Date.parse(a.createdAt!) - Date.parse(b.createdAt!))) {
      balance += tx.coins;
      tx.balanceAfter = balance;
    }
  }
  return transactions.sort((a, b) => {
    if (!a.createdAt) return b.createdAt ? 1 : a.id.localeCompare(b.id);
    if (!b.createdAt) return -1;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

export async function getCoinBalance(): Promise<number> {
  const list = await getCoinTransactions();
  return list.reduce((sum, t) => sum + t.coins, 0);
}

export async function getAlwaysUse(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ALWAYS)) === 'true';
  } catch (e) {
    return false;
  }
}

export async function setAlwaysUse(on: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(ALWAYS, String(on));
  } catch (e) {
    console.log('Saving coin setting failed:', e);
  }
}
