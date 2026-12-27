import { nationalPhone } from './verifiedPhone';
export const demoOtp = typeof __DEV__ !== 'undefined' && __DEV__ && !process.env.EXPO_PUBLIC_PROFILE_API_URL;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type AuthMethod = 'phone' | 'email';

export const isValidPhone = (value: string) => /^[6-9]\d{9}$/.test(value);
export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value.trim());
export const normalizeEmail = (value: string) => value.trim().toLowerCase();

async function sms(action: 'send' | 'verify', contact: string, otp?: string) {
  const origin = process.env.EXPO_PUBLIC_PROFILE_API_URL;
  const phone = nationalPhone(contact);
  if (!phone || !origin?.startsWith('https://')) return { success: false };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(origin + '/auth/otp/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contact: phone, otp }),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401) return { success: false };
      throw new Error('OTP service unavailable');
    }
    const result = await response.json();
    if (result.success !== true) return { success: false };
    if (action === 'verify') {
      if (typeof result.accessToken !== 'string' || !result.accessToken) return { success: false };
      const { setItemAsync } = await import('expo-secure-store');
      await setItemAsync('accessToken', result.accessToken);
    }
    return { success: true };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendOtp(contact: string, method: AuthMethod = 'phone') {
  if (!demoOtp) return method === 'phone' ? sms('send', contact) : { success: false };
  await wait(600);
  return { success: true };
}

export async function verifyOtp(contact: string, otp: string, method: AuthMethod = 'phone') {
  if (demoOtp) {
    await wait(600);
    return { success: otp === '123456' };
  }
  if (method !== 'phone' || otp === '123456') return { success: false };
  return sms('verify', contact, otp);
}
