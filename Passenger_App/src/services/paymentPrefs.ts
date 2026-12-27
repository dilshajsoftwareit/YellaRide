import { colors } from '../theme/colors';
import { accountStorage } from './storageService';

export type PayOption = {
  id: string;
  label: string;
  sub: string;
  badge: string;
  color: string;
  enabled: boolean;
};

// Only three methods. Later: the list of enabled methods can come from GET /payment-methods.
export const PAY_OPTIONS: PayOption[] = [
  { id: 'wallet', label: 'Wallet', sub: 'Pay from your Yella Wallet', badge: 'W', get color() { return colors.primary; }, enabled: true },
  { id: 'upi', label: 'UPI', sub: 'Pay with any UPI app', badge: 'UPI', color: '#0B1F3A', enabled: true },
  { id: 'cash', label: 'Cash', sub: 'Pay the driver at the end of the trip', badge: '\u20B9', color: '#2E9E5B', enabled: true },
];

const VALID_LABELS = PAY_OPTIONS.map((o) => o.label);

// Methods that were removed. Anyone who saved one of them is moved to UPI.
const OLD_UPI_LABELS = ['Google Pay', 'PhonePe', 'Paytm', 'Other UPI app', 'Pay at drop'];

// Turns any saved method into one that still exists.
export function normalizeMethod(label: string | null | undefined): string {
  if (!label) return 'Cash';
  if (VALID_LABELS.indexOf(label) >= 0) return label;
  if (OLD_UPI_LABELS.indexOf(label) >= 0) return 'UPI';
  return 'Cash';
}

export type Coupon = {
  code: string;
  title: string;
  desc: string;
  percent?: number;
  flat?: number;
  max?: number;
  minFare: number;
};

// Mock coupons. Later: GET /offers and POST /offers/validate.
export const COUPONS: Coupon[] = [
  { code: 'FIRST50', title: '50% off, up to \u20B950', desc: 'On any ride', percent: 50, max: 50, minFare: 0 },
  { code: 'BIKE20', title: '\u20B920 off', desc: 'On rides above \u20B960', flat: 20, minFare: 60 },
  { code: 'WEEKEND', title: '10% off', desc: 'On rides above \u20B9100', percent: 10, minFare: 100 },
];

export function findCoupon(code: string): Coupon | undefined {
  return COUPONS.find((c) => c.code === code.trim().toUpperCase());
}

export function couponDiscount(code: string | null, fare: number): number {
  if (!code) return 0;
  const c = findCoupon(code);
  if (!c || fare < c.minFare) return 0;
  let d = c.flat !== undefined ? c.flat : Math.round((fare * (c.percent ?? 0)) / 100);
  if (c.max !== undefined) d = Math.min(d, c.max);
  return Math.min(d, fare);
}

export async function getPaymentPrefs(): Promise<{ method: string; coupon: string | null }> {
  const saved = await accountStorage.getItem('payMethodLabel');
  const method = normalizeMethod(saved);
  // An old saved method is replaced once, so every screen sees the new one.
  if (saved && saved !== method) await accountStorage.setItem('payMethodLabel', method);
  const coupon = await accountStorage.getItem('payCoupon');
  return { method, coupon: coupon ?? null };
}

export async function savePaymentPrefs(method: string, coupon: string | null): Promise<void> {
  await accountStorage.setItem('payMethodLabel', normalizeMethod(method));
  if (coupon) await accountStorage.setItem('payCoupon', coupon);
  else await accountStorage.removeItem('payCoupon');
}

export async function saveMethod(method: string): Promise<void> {
  await accountStorage.setItem('payMethodLabel', normalizeMethod(method));
}

export async function saveCoupon(coupon: string | null): Promise<void> {
  if (coupon) await accountStorage.setItem('payCoupon', coupon);
  else await accountStorage.removeItem('payCoupon');
}