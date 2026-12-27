import { afterEach, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => vi.fn());
vi.mock('expo-secure-store', () => ({ setItemAsync: store }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

it('requires a ten-digit mobile starting with 6 through 9', async () => {
  const { isValidPhone } = await import('./auth');
  for (const value of ['6123456789', '9876543210']) expect(isValidPhone(value)).toBe(true);
  for (const value of ['', '5123456789', '987654321', '98765432100', '987654321x']) {
    expect(isValidPhone(value)).toBe(false);
  }
});

it('does not fall back to a demo when release configuration is missing', async () => {
  vi.stubGlobal('__DEV__', false);
  vi.stubEnv('EXPO_PUBLIC_PROFILE_API_URL', '');
  const { demoOtp, sendOtp, verifyOtp } = await import('./auth');
  expect(demoOtp).toBe(false);
  expect((await sendOtp('9876543210')).success).toBe(false);
  expect((await verifyOtp('9876543210', '123456')).success).toBe(false);
});

it('stores only an approved release session and never submits the fixed code', async () => {
  vi.stubGlobal('__DEV__', false);
  vi.stubEnv('EXPO_PUBLIC_PROFILE_API_URL', 'https://profile.example.org');
  const api = vi.fn()
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ success: true, accessToken: 'session' }));
  vi.stubGlobal('fetch', api);
  const { sendOtp, verifyOtp } = await import('./auth');
  expect((await sendOtp('9876543210')).success).toBe(true);
  expect((await verifyOtp('9876543210', '123456')).success).toBe(false);
  expect(store).not.toHaveBeenCalled();
  expect((await verifyOtp('9876543210', '384729')).success).toBe(true);
  expect(api).toHaveBeenCalledTimes(2);
  expect(store).toHaveBeenCalledWith('accessToken', 'session');
});

it('keeps the local demo in unconfigured debug builds', async () => {
  vi.stubGlobal('__DEV__', true);
  vi.stubEnv('EXPO_PUBLIC_PROFILE_API_URL', '');
  const { demoOtp, verifyOtp } = await import('./auth');
  expect(demoOtp).toBe(true);
  expect((await verifyOtp('9876543210', '123456')).success).toBe(true);
});
