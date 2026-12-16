import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { DEMO_OTP } from '../mocks/data';
import { kycConfig } from '../services/kyc/kycConfig';
import {
  secureStorage,
  SecureStorageUnavailableError,
} from '../services/storage/secureStorage';
import { useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';

const mockAsyncBackingStore = new Map<string, string>();
const mockSecureBackingStore = new Map<string, string>();
let mockSecureAvailable = true;

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockAsyncBackingStore.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mockAsyncBackingStore.set(k, v);
    }),
    removeItem: jest.fn(async (k: string) => {
      mockAsyncBackingStore.delete(k);
    }),
  },
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(async () => mockSecureAvailable),
  getItemAsync: jest.fn(async (k: string) => mockSecureBackingStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    mockSecureBackingStore.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    mockSecureBackingStore.delete(k);
  }),
}));

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestBackgroundPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  hasServicesEnabledAsync: async () => true,
  getForegroundPermissionsAsync: async () => ({ granted: true }),
  getCurrentPositionAsync: async () => ({
    coords: { latitude: 17.44, longitude: 78.38, heading: 0 },
  }),
  watchPositionAsync: async () => ({ remove: jest.fn() }),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  scheduleNotificationAsync: jest.fn(async () => 'notif-1'),
}));

describe('Phase 0 Group C — account isolation & token/secret hygiene', () => {
  beforeEach(() => {
    mockAsyncBackingStore.clear();
    mockSecureBackingStore.clear();
    mockSecureAvailable = true;
    jest.clearAllMocks();
  });

  test('F-10: login A -> create data -> logout -> login B sees nothing from A', async () => {
    // 1. Driver A registers & logs in
    await useAppStore.getState().register({
      name: 'Driver Alpha',
      mobile: '9876500111',
      city: 'Visakhapatnam',
      language: 'en',
    });
    await useAppStore.getState().verifyOtp('9876500111', DEMO_OTP);
    await useWalletPrototypeStore.getState().createTopup({
      amountPaise: 90000,
      methodLabel: 'UPI',
      outcome: 'SUCCESS',
    });
    useWalletPrototypeStore.getState().simulateRide('ONLINE', 50000);
    await useAppStore.getState().saveEmergencyContact({
      id: 'ec_alpha',
      name: 'Alpha Spouse',
      phone: '9876500999',
      relation: 'Spouse',
    });

    expect(useWalletPrototypeStore.getState().driver.name).toBe('Driver Alpha');
    expect(useWalletPrototypeStore.getState().rides.length).toBeGreaterThan(0);

    // 2. Logout wipes every store
    await useAppStore.getState().logout();
    expect(useAppStore.getState().isAuthenticated).toBe(false);
    expect(useAppStore.getState().driver).toBeNull();
    expect(useAppStore.getState().rideHistory).toEqual([]);
    expect(useAppStore.getState().notifications).toEqual([]);
    expect(useAppStore.getState().emergencyContacts).toEqual([]);
    expect(useAppStore.getState().todayEarnings).toBe(0);
    expect(useAppStore.getState().todayTripsCount).toBe(0);
    expect(useWalletPrototypeStore.getState().rides).toEqual([]);
    expect(useWalletPrototypeStore.getState().ledger).toEqual([]);
    expect(useWalletPrototypeStore.getState().transactions).toEqual([]);
    expect(useWalletPrototypeStore.getState().withdrawals).toEqual([]);
    expect(useWalletPrototypeStore.getState().balances).toEqual({
      withdrawablePaise: 0,
      onHoldPaise: 0,
      duesPaise: 0,
    });

    // 3. Driver B logs in -> isolated state, no data from A or Ramesh Kumar
    await useAppStore.getState().register({
      name: 'Driver Beta',
      mobile: '9876500222',
      city: 'Visakhapatnam',
      language: 'en',
    });
    await useAppStore.getState().verifyOtp('9876500222', DEMO_OTP);

    expect(useWalletPrototypeStore.getState().driver.name).toBe('Driver Beta');
    expect(useWalletPrototypeStore.getState().rides).toEqual([]);
    expect(useWalletPrototypeStore.getState().payoutMethods).toEqual([]);
    expect(useAppStore.getState().emergencyContacts).toEqual([]);
  });

  test('F-11: persisted AsyncStorage snapshot excludes tokens; SecureStore fails closed without fallback', async () => {
    await useAppStore.getState().verifyOtp('9876500333', DEMO_OTP);

    const persistedRaw = mockAsyncBackingStore.get('yellaride-driver-session-v1') ?? '{}';
    const persisted = JSON.parse(persistedRaw) as { state?: Record<string, unknown> };
    expect(persisted.state).toBeDefined();
    expect(persisted.state?.tokens).toBeUndefined();
    expect(persistedRaw).not.toContain('mock-jwt-');
    expect(persistedRaw).not.toContain('mock-refresh-');

    // Tokens should reside in SecureStore
    expect(mockSecureBackingStore.get('yellaride_auth_tokens')).toContain('mock-jwt-');

    // Unavailable SecureStore must fail closed and NEVER write to AsyncStorage
    mockSecureAvailable = false;
    (SecureStore.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
    await expect(secureStorage.setItem('yellaride_auth_tokens', 'secret')).rejects.toThrow(
      SecureStorageUnavailableError,
    );
    expect(AsyncStorage.setItem).not.toHaveBeenCalledWith('sec_yellaride_auth_tokens', 'secret');
    await expect(secureStorage.getItem('yellaride_auth_tokens')).rejects.toThrow(
      SecureStorageUnavailableError,
    );

    // kycConfig contains no third-party client secrets
    const kycCfgJson = JSON.stringify(kycConfig);
    expect(kycCfgJson).not.toContain('token');
    expect(kycCfgJson).not.toContain('apiKey');
    expect(kycCfgJson).not.toContain('clientId');
  });
});
