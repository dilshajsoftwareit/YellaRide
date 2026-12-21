import { accountStorage } from './storageService';
import { notify } from './notifications';

export type WalletTx = { id: string; text: string; amount: number; date: number; refund: boolean };

const BAL = 'walletBalance';
const TX = 'walletTx';

export const MIN_TOPUP = 10;
export const MAX_TOPUP = 10000;
export const LOW_BALANCE = 50;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const v = await accountStorage.getItem(key);
    const parsed = v ? JSON.parse(v) : null;
    if (key === BAL) return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
    return Array.isArray(parsed) ? parsed as T : fallback;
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
  await accountStorage.setItem(BAL, JSON.stringify(balance));
  await accountStorage.setItem(TX, JSON.stringify([tx, ...list]));
  // In-app notification, sent only after the balance is saved. One per transaction.
  void notify({
    key: 'wallet-topup:' + tx.id,
    title: '\uD83D\uDCB0 Money added',
    body: '\u20B9' + rounded + ' was added to your wallet. Balance: \u20B9' + balance + '.',
    target: { type: 'wallet' },
  });
  return balance;
}

export type WalletPayResult = { ok: true; balance: number } | { ok: false; balance: number };

// Pays a ride from the wallet. Takes the money out only if the balance is enough.
// Each ride is charged once, so a second call for the same ride does not charge again.
// Later: POST /wallet/pay (the server checks the balance and takes the money).
export async function payFromWallet(amount: number, rideId: string, place: string): Promise<WalletPayResult> {
  const fare = Math.round(amount);
  const balance = await getBalance();
  const list = await getTransactions();
  const txId = 'ride-' + rideId;

  if (list.some((t) => t.id === txId)) return { ok: true, balance }; // already paid

  if (!Number.isFinite(fare) || fare <= 0 || balance < fare) return { ok: false, balance };

  const next = balance - fare;
  const tx: WalletTx = {
    id: txId,
    text: 'Ride payment' + (place ? ' \u00B7 ' + place : ''),
    amount: -fare,
    date: Date.now(),
    refund: false,
  };
  await accountStorage.setItem(BAL, JSON.stringify(next));
  await accountStorage.setItem(TX, JSON.stringify([tx, ...list]));

  // In-app notification, sent only after the balance is saved. One per ride.
  void notify({
    key: 'wallet-paid:' + rideId,
    title: '\uD83D\uDCB3 Paid from wallet',
    body: '\u20B9' + fare + ' paid for your ride to ' + place + '. Balance: \u20B9' + next + '.' +
      (next < LOW_BALANCE ? ' Your balance is low. Add money for your next ride.' : ''),
    target: { type: 'ride', id: rideId },
  });
  return { ok: true, balance: next };
}