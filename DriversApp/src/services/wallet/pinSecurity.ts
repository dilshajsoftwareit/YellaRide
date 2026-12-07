import { secureStorage } from '../storage/secureStorage';

const PIN_KEY_PREFIX = 'yellaride_wallet_pin_v1_';

/**
 * Computes a salted deterministic digest for client-side mock PIN storage.
 * Never persists or logs plaintext PINs.
 */
export function hashWalletPin(driverId: string, pin: string): string {
  const payload = `yellaride-pin::${driverId}::${pin}`;
  let h1 = 0x811c9dc5;
  let h2 = 0xdeadbeef;
  for (let i = 0; i < payload.length; i += 1) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `pinh_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function isValidWalletPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export function generateEphemeralOtp(digits = 6): string {
  const min = Math.pow(10, digits - 1);
  const span = 9 * min;
  return String(Math.floor(min + Math.random() * span));
}

export function fingerprintBankAccount(accountNumber: string, ifsc: string): string {
  const cleanAcc = accountNumber.replace(/\D/g, '');
  const cleanIfsc = ifsc.trim().toUpperCase();
  const payload = `${cleanIfsc}:${cleanAcc}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${cleanIfsc}_${cleanAcc.slice(-4)}_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export async function loadStoredWalletPinHash(driverId: string): Promise<string | null> {
  if (!driverId) return null;
  try {
    return await secureStorage.getItem(`${PIN_KEY_PREFIX}${driverId}`);
  } catch {
    return null;
  }
}

export async function saveStoredWalletPinHash(driverId: string, pin: string): Promise<void> {
  if (!driverId) throw new Error('Signed-in driver required to save Wallet PIN.');
  const hashed = hashWalletPin(driverId, pin);
  await secureStorage.setItem(`${PIN_KEY_PREFIX}${driverId}`, hashed);
}

export async function clearStoredWalletPinHash(driverId: string): Promise<void> {
  if (!driverId) return;
  try {
    await secureStorage.deleteItem(`${PIN_KEY_PREFIX}${driverId}`);
  } catch {
    // Best-effort cleanup on logout/delete
  }
}
