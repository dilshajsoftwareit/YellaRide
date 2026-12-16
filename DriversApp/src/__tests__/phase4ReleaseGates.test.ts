import { COMMISSION_POLICY } from '../config/policy';
import { DEFAULT_WALLET_CONFIG } from '../mock/wallet/config';
import { DEMO_OTP } from '../mocks/data';
import { paymentProviderApi } from '../services/wallet';
import { useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { Driver } from '../types';
import { calculateFareBreakdown } from '../utils/fare';
import { getIndiaDateParts, getIndiaDayKey } from '../utils/istDate';
import { calculateRideSettlement } from '../utils/walletCalculator';

const mockAsyncStore = new Map<string, string>();
const mockSecureStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockAsyncStore.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mockAsyncStore.set(k, v);
    }),
    removeItem: jest.fn(async (k: string) => {
      mockAsyncStore.delete(k);
    }),
  },
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(async () => true),
  getItemAsync: jest.fn(async (k: string) => mockSecureStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    mockSecureStore.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    mockSecureStore.delete(k);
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

interface NodeFs {
  readFileSync: (filePath: string, encoding: string) => string;
}
interface NodePath {
  join: (...parts: string[]) => string;
}
declare const require: (id: string) => unknown;
declare const __dirname: string;
const fs = require('fs') as NodeFs;
const path = require('path') as NodePath;

function buildDriver(id: string, name: string, mobile: string): Driver {
  return {
    id,
    name,
    mobile,
    city: 'Visakhapatnam',
    language: 'en',
    ownReferralCode: `REF-${id}`,
    rating: 4.9,
    totalTrips: 12,
    acceptanceRate: 95,
    onlineHoursToday: 3,
    kycStatus: 'APPROVED',
    trainingCompleted: true,
    isOnline: false,
    isSuspended: false,
    vehicle: {
      id: `veh_${id}`,
      type: 'cab',
      registrationNumber: 'AP31EF4821',
      model: 'Maruti Dzire',
      color: 'White',
    },
  };
}

describe('Phase 4 — Release Gates & End-to-End Integrity', () => {
  beforeEach(() => {
    mockAsyncStore.clear();
    mockSecureStore.clear();
    paymentProviderApi.clearOrders();
    useWalletPrototypeStore.getState().clearSessionData();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('F-15 IST calendar boundaries (23:59, 00:00, 01:00), month/year rollover & daily limit reset', () => {
    // 23:59 IST on Dec 31, 2026 = 18:29 UTC on Dec 31, 2026
    const istDec31_2359 = Date.UTC(2026, 11, 31, 18, 29, 0);
    // 00:00 IST on Jan 1, 2027 = 18:30 UTC on Dec 31, 2026
    const istJan01_0000 = Date.UTC(2026, 11, 31, 18, 30, 0);
    // 01:00 IST on Jan 1, 2027 = 19:30 UTC on Dec 31, 2026
    const istJan01_0100 = Date.UTC(2026, 11, 31, 19, 30, 0);
    // Month rollover: Jan 31 23:59 IST -> Feb 1 00:00 IST
    const istJan31_2359 = Date.UTC(2027, 0, 31, 18, 29, 0);
    const istFeb01_0000 = Date.UTC(2027, 0, 31, 18, 30, 0);

    expect(getIndiaDayKey(istDec31_2359)).toBe('2026-12-31');
    expect(getIndiaDayKey(istJan01_0000)).toBe('2027-01-01');
    expect(getIndiaDayKey(istJan01_0100)).toBe('2027-01-01');
    expect(getIndiaDayKey(istJan31_2359)).toBe('2027-01-31');
    expect(getIndiaDayKey(istFeb01_0000)).toBe('2027-02-01');
    expect(getIndiaDateParts(new Date(istJan01_0000)).year).toBe(2027);
    expect(getIndiaDateParts(new Date(istJan01_0000)).month).toBe(1);

    // Daily withdrawal limit resets across IST midnight even though UTC date hasn't rolled over yet
    jest.useFakeTimers();
    jest.setSystemTime(istDec31_2359);
    const driver = buildDriver('drv_ist_1', 'Arjun', '9000011111');
    useWalletPrototypeStore.setState({
      driver: {
        id: driver.id,
        name: driver.name,
        mobile: driver.mobile,
        city: driver.city,
        vehicleNumber: 'AP31EF4821',
        kycApproved: true,
        panPresent: true,
        panMasked: 'ABCDE1234F',
      },
      balances: { withdrawablePaise: 6_000_000, onHoldPaise: 0, duesPaise: 0 },
      payoutMethods: [
        {
          id: 'pm_test',
          kind: 'UPI',
          label: 'UPI',
          maskedDetail: 'arjun@okaxis',
          vpa: 'arjun@okaxis',
          accountHolderName: 'Arjun',
          status: 'ACTIVE',
          isDefault: true,
          createdAt: new Date(istDec31_2359).toISOString(),
        },
      ],
      withdrawals: [
        {
          id: 'WD-LIMIT-1',
          amountPaise: 4_000_000,
          payoutMethodId: 'pm_test',
          destinationLabel: 'arjun@okaxis',
          mode: 'UPI',
          status: 'SUCCESS',
          step: 'SUCCESS',
          etaText: 'Completed',
          createdAt: new Date(istDec31_2359).toISOString(),
          updatedAt: new Date(istDec31_2359).toISOString(),
          linkedLedgerIds: [],
        },
      ],
    });
    expect(useWalletPrototypeStore.getState().getSummary().dailyWithdrawnPaise).toBe(4_000_000);
    jest.setSystemTime(istJan01_0000);
    expect(useWalletPrototypeStore.getState().getSummary().dailyWithdrawnPaise).toBe(0);
    expect(useWalletPrototypeStore.getState().getSummary().remainingDailyLimitPaise).toBe(
      DEFAULT_WALLET_CONFIG.withdrawalDailyLimitPaise,
    );
  });

  test('Reversal returns funds with "Returned to wallet" label & restores withdrawable balance', async () => {
    const driver = buildDriver('drv_rev_1', 'Vikram', '9000022222');
    await useWalletPrototypeStore.getState().syncDriverSession(driver, false);
    useWalletPrototypeStore.getState().setDemoControls({ kycApproved: true, forceWithdrawalResult: 'REVERSED' });
    useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'ride_rev_1',
      routeShort: 'Madhapur -> Airport',
      paymentMode: 'ONLINE',
      farePaise: 200_000,
    });
    await useWalletPrototypeStore.getState().addPayoutMethod({
      kind: 'UPI',
      vpa: 'vikram@okaxis',
      accountHolderName: 'Vikram',
    });
    const methodId = useWalletPrototypeStore.getState().payoutMethods[0].id;
    useWalletPrototypeStore.setState((s) => ({
      payoutMethods: s.payoutMethods.map((m) => ({ ...m, status: 'ACTIVE', coolingEndsAt: undefined })),
    }));

    const balBefore = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const wd = await useWalletPrototypeStore.getState().submitWithdrawal({
      amountPaise: 50_000,
      payoutMethodId: methodId,
    });
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(balBefore - 50_000);

    // Advance PROCESSING -> REVERSED
    let cur = wd;
    for (let i = 0; i < 4 && cur.status !== 'REVERSED'; i += 1) {
      cur = useWalletPrototypeStore.getState().advanceWithdrawalSimulation(wd.id) ?? cur;
    }
    expect(cur.status).toBe('REVERSED');
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(balBefore);

    const reversalTx = useWalletPrototypeStore
      .getState()
      .transactions.find((t) => t.kind === 'REVERSAL' && t.withdrawalId === wd.id);
    expect(reversalTx?.title).toBe('Returned to wallet');
    expect(reversalTx?.signedAmountPaise).toBe(50_000);
  });

  test('Restart persistence preserves ledger, pending withdrawals, and pending payment orders', async () => {
    const driver = buildDriver('drv_restart', 'Suresh', '9000033333');
    await useWalletPrototypeStore.getState().syncDriverSession(driver, false);
    useWalletPrototypeStore.getState().setDemoControls({ kycApproved: true, forceWithdrawalResult: 'SUCCESS' });
    useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'ride_rst_1',
      routeShort: 'Gachibowli -> Jubilee',
      paymentMode: 'ONLINE',
      farePaise: 150_000,
    });
    await useWalletPrototypeStore.getState().addPayoutMethod({
      kind: 'UPI',
      vpa: 'suresh@okicici',
      accountHolderName: 'Suresh',
    });
    const methodId = useWalletPrototypeStore.getState().payoutMethods[0].id;
    useWalletPrototypeStore.setState((s) => ({
      payoutMethods: s.payoutMethods.map((m) => ({ ...m, status: 'ACTIVE', coolingEndsAt: undefined })),
    }));
    const pendingWd = await useWalletPrototypeStore.getState().submitWithdrawal({
      amountPaise: 25_000,
      payoutMethodId: methodId,
    });
    const pendingOrder = await useWalletPrototypeStore.getState().createTopupOrder({
      amountPaise: 30_000,
      method: 'UPI',
      methodLabel: 'UPI QR',
    });
    const expectedLedgerCount = useWalletPrototypeStore.getState().ledger.length;

    // Simulate cold app restart
    useWalletPrototypeStore.getState().clearSessionData();
    expect(useWalletPrototypeStore.getState().ledger).toHaveLength(0);

    await useWalletPrototypeStore.getState().syncDriverSession(driver, false);
    expect(useWalletPrototypeStore.getState().ledger).toHaveLength(expectedLedgerCount);
    expect(
      useWalletPrototypeStore.getState().withdrawals.some((w) => w.id === pendingWd.id),
    ).toBe(true);
    expect(
      useWalletPrototypeStore
        .getState()
        .paymentOrders.some((o) => o.orderId === pendingOrder.order.orderId && o.state === 'PENDING'),
    ).toBe(true);
  });

  test('Account-switch isolation between two drivers on one device prevents all data leakage', async () => {
    const store = useAppStore.getState();
    await store.logout();
    await store.register({ name: 'Driver One', mobile: '9876511111', city: 'Visakhapatnam', language: 'en' });
    await store.verifyOtp('9876511111', DEMO_OTP);
    const drvA = useAppStore.getState().driver!;
    useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'ride_iso_a',
      routeShort: 'A -> B',
      paymentMode: 'ONLINE',
      farePaise: 90_000,
    });
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBeGreaterThan(0);

    // Switch to Driver B
    await useAppStore.getState().logout();
    expect(useWalletPrototypeStore.getState().ledger).toHaveLength(0);

    await useAppStore.getState().register({
      name: 'Driver Two',
      mobile: '9876522222',
      city: 'Bengaluru',
      language: 'en',
    });
    await useAppStore.getState().verifyOtp('9876522222', DEMO_OTP);
    const drvB = useAppStore.getState().driver!;
    expect(drvB.id).not.toBe(drvA.id);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(0);
    expect(useWalletPrototypeStore.getState().rides).toHaveLength(0);
    expect(useWalletPrototypeStore.getState().withdrawals).toHaveLength(0);
  });

  test('Concurrent double-tap protection prevents double withdrawal and duplicate top-up settlement', async () => {
    const driver = buildDriver('drv_conc', 'Prakash', '9000044444');
    await useWalletPrototypeStore.getState().syncDriverSession(driver, false);
    useWalletPrototypeStore.getState().setDemoControls({ kycApproved: true, forceWithdrawalResult: 'SUCCESS' });
    useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'ride_conc_1',
      routeShort: 'Ameerpet -> Secunderabad',
      paymentMode: 'ONLINE',
      farePaise: 200_000,
    });
    await useWalletPrototypeStore.getState().addPayoutMethod({
      kind: 'UPI',
      vpa: 'prakash@okaxis',
      accountHolderName: 'Prakash',
    });
    const methodId = useWalletPrototypeStore.getState().payoutMethods[0].id;
    useWalletPrototypeStore.setState((s) => ({
      payoutMethods: s.payoutMethods.map((m) => ({ ...m, status: 'ACTIVE', coolingEndsAt: undefined })),
    }));
    const startBal = useWalletPrototypeStore.getState().balances.withdrawablePaise;

    // Concurrent double-tap withdraw
    const [w1, w2] = await Promise.allSettled([
      useWalletPrototypeStore.getState().submitWithdrawal({ amountPaise: 50_000, payoutMethodId: methodId }),
      useWalletPrototypeStore.getState().submitWithdrawal({ amountPaise: 50_000, payoutMethodId: methodId }),
    ]);
    const fulfilled = [w1, w2].filter((r) => r.status === 'fulfilled');
    const rejected = [w1, w2].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(startBal - 50_000);

    // Concurrent double-tap top-up check shares one credit
    const { order } = await useWalletPrototypeStore.getState().createTopupOrder({
      amountPaise: 20_000,
      method: 'UPI',
      methodLabel: 'UPI QR',
    });
    await paymentProviderApi.applyWebhookEvent(order.orderId, 'SUCCESS');
    await Promise.all([
      useWalletPrototypeStore.getState().checkTopupOrderStatus(order.orderId),
      useWalletPrototypeStore.getState().checkTopupOrderStatus(order.orderId),
    ]);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(startBal - 50_000 + 20_000);
  });

  test('Policy values flow identically to ride fare breakdown & wallet settlement, and i18n keys match across en/hi/te', () => {
    expect(DEFAULT_WALLET_CONFIG.commissionPct).toBe(COMMISSION_POLICY.commissionPct);
    expect(DEFAULT_WALLET_CONFIG.gstPct).toBe(COMMISSION_POLICY.gstPct);
    expect(DEFAULT_WALLET_CONFIG.tdsPct).toBe(COMMISSION_POLICY.tdsWithPanPct);

    const rideFare = calculateFareBreakdown({
      vehicleType: 'cab',
      distanceKm: 12,
      durationMinutes: 30,
      hasPan: true,
    });
    const grossPaise = rideFare.grossPaise ?? Math.round(rideFare.grossTotal * 100);
    const walletSettle = calculateRideSettlement({
      farePaise: grossPaise,
      paymentMode: 'ONLINE',
      config: DEFAULT_WALLET_CONFIG,
      hasPan: true,
    });
    expect(walletSettle.commissionPaise).toBe(rideFare.commissionPaise);
    expect(walletSettle.gstOnCommissionPaise).toBe(rideFare.gstPaise);
    expect(walletSettle.tdsPaise).toBe(rideFare.tdsPaise);
    expect(walletSettle.netPaise).toBe(rideFare.netPaise);

    // i18n parity check across all namespaces and placeholders
    const flatten = (obj: Record<string, unknown>, prefix = '', out: Record<string, string> = {}) => {
      for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          flatten(v as Record<string, unknown>, key, out);
        } else {
          out[key] = String(v);
        }
      }
      return out;
    };
    const placeholders = (str: string) =>
      [...str.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join(',');

    const en = flatten(JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n/en.json'), 'utf8')));
    const hi = flatten(JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n/hi.json'), 'utf8')));
    const te = flatten(JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n/te.json'), 'utf8')));

    for (const key of Object.keys(en)) {
      expect(hi[key]).toBeDefined();
      expect(te[key]).toBeDefined();
      expect(placeholders(hi[key])).toBe(placeholders(en[key]));
      expect(placeholders(te[key])).toBe(placeholders(en[key]));
    }
  });
});
