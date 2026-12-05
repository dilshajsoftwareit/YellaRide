import AsyncStorage from '@react-native-async-storage/async-storage';

export type WalletTx = { id: string; text: string; amount: number; date: number; refund: boolean };

const BAL = 'walletBalance';
const TX = 'walletTx';

export const MIN_TOPUP = 10;
export const MAX_TOPUP = 10000;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const v = await AsyncStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch (e) {
    return fallback;
  }
}

// Mock, kept on this phone. Later: GET /wallet/balance and GET /wallet/transactions.
export async function getBalance(): Promise<number> {
  return readJson<number>(BAL, 0);
}

export async function getTransactions(): Promise<WalletTx[]> {
  return readJson<WalletTx[]>(TX, []);
}

// Mock top-up. Later: POST /wallet/topup and the Cashfree payment sheet.
export async function topUp(amount: number): Promise<number> {
  if (!Number.isFinite(amount) || amount < MIN_TOPUP) {
    throw new Error('Minimum amount is \u20B9' + MIN_TOPUP + '.');
  }
  if (amount > MAX_TOPUP) {
    throw new Error('Maximum amount is \u20B9' + MAX_TOPUP + '.');
  }
  const rounded = Math.round(amount);
  const balance = (await getBalance()) + rounded;
  const tx: WalletTx = {
    id: String(Date.now()),
    text: 'Added money',
    amount: rounded,
    date: Date.now(),
    refund: false,
  };
  const list = await getTransactions();
  await AsyncStorage.setItem(BAL, JSON.stringify(balance));
  await AsyncStorage.setItem(TX, JSON.stringify([tx, ...list]));
  return balance;
}