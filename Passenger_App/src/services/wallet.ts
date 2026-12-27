import { rewardWallet, spendRewards } from './rewards';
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
  } catch {
    return fallback;
  }
}

// Keep existing demo funds separate. Never persist server credits as local top-ups.
async function walletFunds() {
  const local = await readJson<number>(BAL, 0);
  const rewards = await rewardWallet().catch(() => null);
  return { local, rewards, total: local + (rewards?.balance ?? 0) };
}

export async function getBalance(): Promise<number> {
  return (await walletFunds()).total;
}

export async function getTransactions(): Promise<WalletTx[]> {
  const local = await readJson<WalletTx[]>(TX, []);
  const rewards = await rewardWallet().catch(() => null);
  const remote = (rewards?.transactions ?? []).flatMap(tx => {
    if (tx.id.startsWith('expiry:')) return [{ ...tx, text: '28-Day Reward expired', refund: false }];
    const debit = tx.amount < 0;
    const id = debit ? 'ride-' + tx.id.slice(5) : 'reward-' + tx.id;
    if (debit && local.some(item => item.id === id)) return [];
    return [{ ...tx, id, text: debit ? 'Ride payment' : '28-Day Reward \u00b7 Week ' + tx.id.split(':')[2], refund: false }];
  });
  return [...local, ...remote].sort((a, b) => b.date - a.date);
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
  const funds = await walletFunds();
  const balance = funds.total + rounded;
  const tx: WalletTx = {
    id: String(Date.now()),
    text: 'Added money',
    amount: rounded,
    date: Date.now(),
    refund: false,
  };
  const list = await readJson<WalletTx[]>(TX, []);
  await accountStorage.setItem(BAL, JSON.stringify(funds.local + rounded));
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
export async function payFromWallet(amount: number, rideId: string, place: string, kind: 'ride' | 'parcel' = 'ride'): Promise<WalletPayResult> {
  const fare = Math.round(amount);
  const { total: balance, local, rewards } = await walletFunds();
  const list = await readJson<WalletTx[]>(TX, []);
  const txId = 'ride-' + rideId;

  if (list.some((t) => t.id === txId)) return { ok: true, balance }; // already paid

  if (!Number.isFinite(fare) || fare <= 0 || !rewards) return { ok: false, balance };

  // A response may have been lost after a successful server debit. Reuse it on retry.
  const prior = rewards.transactions.find(tx => tx.id === 'ride:' + rideId);
  const rewardPart = prior ? -prior.amount : Math.max(0, fare - local);
  const localPart = fare - rewardPart;
  if (localPart < 0 || localPart > local || (!prior && rewardPart > rewards.balance)) return { ok: false, balance };
  let remaining = rewards.balance;
  if (rewardPart && !prior) {
    const result = await spendRewards(rideId, rewardPart).catch(() => null);
    if (!result?.ok) return { ok: false, balance };
    remaining = result.balance;
  }
  const next = local - localPart + remaining;
  const tx: WalletTx = {
    id: txId,
    text: (kind === 'parcel' ? 'Parcel payment' : 'Ride payment') + (place ? ' \u00B7 ' + place : ''),
    amount: -fare,
    date: Date.now(),
    refund: false,
  };
  await accountStorage.setItem(BAL, JSON.stringify(local - localPart));
  await accountStorage.setItem(TX, JSON.stringify([tx, ...list]));

  // Parcel checkout sends its own confirmation after saving the receipt.
  if (kind === 'parcel') return { ok: true, balance: next };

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
