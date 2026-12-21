// Mock server. Later this file will call the Java Spring Boot API.
const MOCK_OTP = '123456';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type AuthMethod = 'phone' | 'email';

export const isValidPhone = (value: string) => /^[6-9]\d{9}$/.test(value);
export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value.trim());
export const normalizeEmail = (value: string) => value.trim().toLowerCase();

// Later: POST /auth/otp/send { method, contact }. Phone gets an SMS, email gets a message.
export async function sendOtp(contact: string, method: AuthMethod = 'phone') {
  await wait(600);
  return { success: true };
}

// Later: POST /auth/otp/verify { method, contact, otp }.
export async function verifyOtp(contact: string, otp: string, method: AuthMethod = 'phone') {
  await wait(600);
  return { success: otp === MOCK_OTP };
}