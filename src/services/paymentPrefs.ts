import AsyncStorage from '@react-native-async-storage/async-storage';

export type PayOption = {
  id: string;
  label: string;
  sub: string;
  badge: string;
  color: string;
  enabled: boolean;
};

// Later: the list of enabled methods can come from GET /payment-methods.
export const PAY_OPTIONS: PayOption[] = [
  { id: 'cash', label: 'Cash', sub: 'Pay the driver at the end of the trip', badge: '\u20B9', color: '#2E9E5B', enabled: true },
  { id: 'gpay', label: 'Google Pay', sub: 'UPI', badge: 'G', color: '#4285F4', enabled: true },
  { id: 'phonepe', label: 'PhonePe', sub: 'UPI', badge: 'Pe', color: '#5F259F', enabled: true },
  { id: 'paytm', label: 'Paytm', sub: 'UPI', badge: 'P', color: '#00B9F1', enabled: true },
  { id: 'upi', label: 'Other UPI app', sub: 'BHIM, bank apps and more', badge: 'UPI', color: '#0B1F3A', enabled: true },
  { id: 'card', label: 'Credit or debit card', sub: 'Coming soon', badge: 'C', color: '#A8B3C7', enabled: false },
  { id: 'drop', label: 'Pay at drop', sub: 'Pay by scanning the driver QR after the ride', badge: 'QR', color: '#0B1F3A', enabled: true },
];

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
  const method = await AsyncStorage.getItem('payMethodLabel');
  const coupon = await AsyncStorage.getItem('payCoupon');
  return { method: method ?? 'Cash', coupon: coupon ?? null };
}

export async function savePaymentPrefs(method: string, coupon: string | null): Promise<void> {
  await AsyncStorage.setItem('payMethodLabel', method);
  if (coupon) await AsyncStorage.setItem('payCoupon', coupon);
  else await AsyncStorage.removeItem('payCoupon');
}
export async function saveMethod(method: string): Promise<void> {
  await AsyncStorage.setItem('payMethodLabel', method);
}

export async function saveCoupon(coupon: string | null): Promise<void> {
  if (coupon) await AsyncStorage.setItem('payCoupon', coupon);
  else await AsyncStorage.removeItem('payCoupon');
}