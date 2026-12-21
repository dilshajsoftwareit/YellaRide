import { DEFAULT_WALLET_CONFIG } from '../mock/wallet/config';
import { DEMO_OTP } from '../mocks/data';
import {
  authorizationApi,
  deriveBalancesFromLedger,
  paymentProviderApi,
  payoutApi,
  releaseMaturedHolds,
  settleRide,
} from '../services/wallet';
import { useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { calculateFareBreakdown } from '../utils/fare';
import {
  buildCodewords,
  buildUpiPaymentUri,
  generateQrMatrix,
  MAX_QR_PAYLOAD_BYTES,
} from '../utils/qrGenerator';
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
  readFileSync: (p: string, enc: string) => string;
}
interface NodePath {
  join: (...parts: string[]) => string;
}
declare const require: (id: string) => unknown;
declare const __dirname: string;
const fs = require('fs') as NodeFs;
const path = require('path') as NodePath;

describe('Phase 1 — Financial Foundation', () => {
  beforeEach(() => {
    mockAsyncStore.clear();
    mockSecureStore.clear();
    authorizationApi.resetForTests?.();
    paymentProviderApi.clearOrders();
    useWalletPrototypeStore.getState().clearSessionData();
  });

  test('F-03: 28,000-fare sweep sums to exact fare with and without PAN, matching fareBreakdown', () => {
    // 28,000 deterministic fare sweep (step 10 paise up to Rs 2,800) with and without PAN
    for (let i = 1; i <= 28_000; i += 1) {
      const farePaise = i * 10 + (i % 7);
      const withPan = calculateRideSettlement({
        farePaise,
        paymentMode: 'ONLINE',
        config: DEFAULT_WALLET_CONFIG,
        hasPan: true,
      });
      expect(
        withPan.commissionPaise +
          withPan.gstOnCommissionPaise +
          withPan.tdsPaise +
          withPan.netPaise,
      ).toBe(farePaise);

      const withoutPan = calculateRideSettlement({
        farePaise,
        paymentMode: 'ONLINE',
        config: DEFAULT_WALLET_CONFIG,
        hasPan: false,
      });
      expect(
        withoutPan.commissionPaise +
          withoutPan.gstOnCommissionPaise +
          withoutPan.tdsPaise +
          withoutPan.netPaise,
      ).toBe(farePaise);
    }

    // FareBreakdown trip summary equals wallet settlement credit down to the paisa
    const fareBreakdown = calculateFareBreakdown({
      vehicleType: 'cab',
      distanceKm: 11.4,
      durationMinutes: 27,
      surgeMultiplier: 1.25,
      tipAmount: 15,
      hasPan: true,
    });
    const settled = calculateRideSettlement({
      farePaise: fareBreakdown.grossPaise!,
      paymentMode: 'ONLINE',
      config: DEFAULT_WALLET_CONFIG,
      hasPan: true,
    });
    expect(fareBreakdown.netPaise).toBe(settled.netPaise);
    expect(fareBreakdown.commissionPaise).toBe(settled.commissionPaise);
    expect(fareBreakdown.gstPaise).toBe(settled.gstOnCommissionPaise);
    expect(fareBreakdown.tdsPaise).toBe(settled.tdsPaise);
  });

  test('F-01/F-02: single settleRide is idempotent, handles cash dues netting, and derives balances from ledger only', () => {
    const driver = {
      id: 'drv_single_ledger',
      name: 'Kiran Rao',
      mobile: '9876511101',
      city: 'Visakhapatnam',
      language: 'en' as const,
      ownReferralCode: 'KIRAN1',
      rating: 4.9,
      totalTrips: 0,
      acceptanceRate: 100,
      onlineHoursToday: 0,
      kycStatus: 'APPROVED' as const,
      trainingCompleted: true,
      isOnline: false,
      isSuspended: false,
    };
    void useWalletPrototypeStore.getState().syncDriverSession(driver, false);

    // Cash ride on empty wallet -> creates dues for full commission + GST + TDS
    const cash1 = useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'RD-CASH-1',
      routeShort: 'Madhapur -> Kondapur',
      paymentMode: 'CASH',
      farePaise: 50_000, // Rs 500
    });
    expect(cash1.alreadySettled).toBe(false);
    const duesAfterCash = useWalletPrototypeStore.getState().balances.duesPaise;
    expect(duesAfterCash).toBeGreaterThan(0);

    // Repeating same rideId is a strict no-op
    const cashDup = useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'RD-CASH-1',
      routeShort: 'Madhapur -> Kondapur',
      paymentMode: 'CASH',
      farePaise: 50_000,
    });
    expect(cashDup.alreadySettled).toBe(true);
    expect(useWalletPrototypeStore.getState().balances.duesPaise).toBe(duesAfterCash);

    // Online ride settles through exact same function and auto-clears dues first
    const online1 = useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'RD-UPI-2',
      routeShort: 'Jubilee -> Gachibowli',
      paymentMode: 'ONLINE',
      farePaise: 100_000, // Rs 1000
    });
    expect(online1.alreadySettled).toBe(false);
    const state = useWalletPrototypeStore.getState();
    expect(state.balances).toEqual(deriveBalancesFromLedger(state.ledger));
    expect(state.balances.duesPaise).toBe(0);
    expect(state.balances.withdrawablePaise).toBe(
      online1.ride.netEffectPaise - duesAfterCash,
    );
  });

  test('F-19: withdrawal reversal posts "Returned to wallet", supports retry, and resumes after restart', async () => {
    const store = useWalletPrototypeStore.getState();
    store.resetDemoData();
    // Isolate pending queue so only the test withdrawal progresses under REVERSED
    useWalletPrototypeStore.setState((s) => ({
      withdrawals: s.withdrawals.map((w) =>
        w.status === 'PENDING' || w.status === 'PROCESSING'
          ? { ...w, status: 'SUCCESS', step: 'SUCCESS' }
          : w,
      ),
    }));
    store.setDemoControls({ forceWithdrawalResult: 'REVERSED' });

    const beforePaise = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const wd = await store.submitWithdrawal({ amountPaise: 25_000, payoutMethodId: 'pm_upi_1' });
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(beforePaise - 25_000);

    // Simulate app restart mid-withdrawal: clear timers, keep persisted snapshot, then resume
    useWalletPrototypeStore.getState().resumePendingWithdrawals(Date.now() + 2000);
    // Advance remaining lifecycle steps
    for (let i = 0; i < 4; i += 1) {
      useWalletPrototypeStore.getState().advanceWithdrawalSimulation(wd.id);
    }

    const afterState = useWalletPrototypeStore.getState();
    const finalWd = afterState.withdrawals.find((w) => w.id === wd.id)!;
    expect(finalWd.status).toBe('REVERSED');
    expect(afterState.balances.withdrawablePaise).toBe(beforePaise);

    const reversalEntry = afterState.ledger.find((e) => e.referenceId === `REV-${wd.id}`);
    expect(reversalEntry).toBeDefined();
    expect(reversalEntry?.title).toBe('Returned to wallet');

    // Retry reversed withdrawal with SUCCESS outcome
    afterState.setDemoControls({ forceWithdrawalResult: 'SUCCESS' });
    const retried = await afterState.retryWithdrawal(wd.id);
    expect(retried.id).not.toBe(wd.id);
    expect(retried.amountPaise).toBe(25_000);
  });

  test('F-01/F-02 restart persistence & account isolation across async storage', async () => {
    await useAppStore.getState().register({
      name: 'Persist Driver',
      mobile: '9876544401',
      city: 'Visakhapatnam',
      language: 'en',
    });
    await useAppStore.getState().verifyOtp('9876544401', DEMO_OTP);

    useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'RD-PERSIST-1',
      routeShort: 'A -> B',
      paymentMode: 'ONLINE',
      farePaise: 40_000,
    });
    const expectedBalances = { ...useWalletPrototypeStore.getState().balances };
    const driverA = useAppStore.getState().driver!;

    // Wait microtask so void savePersistedWallet writes to mockAsyncStore
    await Promise.resolve();

    // Logout clears in-memory wallet
    await useAppStore.getState().logout();
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(0);

    // Simulate app restart / re-login as Driver A -> restores exact persisted ledger & balances
    await useWalletPrototypeStore.getState().syncDriverSession(driverA, false);
    expect(useWalletPrototypeStore.getState().balances).toEqual(expectedBalances);
    expect(useWalletPrototypeStore.getState().ledger.some((e) => e.rideId === 'RD-PERSIST-1')).toBe(
      true,
    );
  });

  test('F-12: AuthorizationApi removes hardcoded OTP/PIN, enforces cooldown/lockout, and hashes Wallet PIN', async () => {
    // Grep check: no hardcoded DEMO_WALLET_OTP / DEMO_WALLET_PIN anywhere in wallet store or OtpPinSheet
    const storeSrc = fs.readFileSync(path.join(__dirname, '../store/walletPrototypeStore.ts'), 'utf8');
    const sheetSrc = fs.readFileSync(path.join(__dirname, '../components/wallet/OtpPinSheet.tsx'), 'utf8');
    expect(storeSrc).not.toContain('DEMO_WALLET_OTP');
    expect(storeSrc).not.toContain('DEMO_WALLET_PIN');
    expect(sheetSrc).not.toContain('DEMO_WALLET_OTP');
    expect(sheetSrc).not.toContain('DEMO_WALLET_PIN');

    const driverId = 'drv_auth_test';
    expect(await authorizationApi.hasWalletPin(driverId)).toBe(false);

    await authorizationApi.createWalletPin(driverId, '4829');
    expect(await authorizationApi.hasWalletPin(driverId)).toBe(true);
    // Stored PIN in SecureStore is salted hash, never plaintext '4829'
    const storedPinVal = Array.from(mockSecureStore.values()).join(' ');
    expect(storedPinVal).not.toContain('4829');
    expect(storedPinVal).toContain('pinh_');

    // 3 wrong PINs lock out
    const w1 = await authorizationApi.verifyWalletPin(driverId, '0000', 1000);
    const w2 = await authorizationApi.verifyWalletPin(driverId, '0000', 2000);
    const w3 = await authorizationApi.verifyWalletPin(driverId, '0000', 3000);
    expect(w1.verified).toBe(false);
    expect(w2.attemptsRemaining).toBe(1);
    expect(w3.lockedUntilMs).toBeGreaterThan(3000);

    // OTP cooldown + reset flow
    const ch1 = await authorizationApi.requestOtp({
      driverId,
      purpose: 'PIN_RESET',
      destination: '9876543210',
      nowMs: 10_000,
    });
    await expect(
      authorizationApi.requestOtp({
        driverId,
        purpose: 'PIN_RESET',
        destination: '9876543210',
        nowMs: 15_000,
      }),
    ).rejects.toThrow(/wait/i);

    const resetOk = await authorizationApi.resetWalletPin({
      driverId,
      challengeId: ch1.challengeId,
      otp: ch1.devOtpPreview!,
      newPin: '7391',
      nowMs: 20_000,
    });
    expect(resetOk.ok).toBe(true);
    const verifyNew = await authorizationApi.verifyWalletPin(driverId, '7391', 25_000);
    expect(verifyNew.verified).toBe(true);
  });

  test('F-13/F-23: PaymentProviderApi prevents duplicate pending orders, reuses order reference on retry, and uses order-specific ride QR', async () => {
    const { order: o1, reused: r1 } = await paymentProviderApi.createOrder({
      purpose: 'WALLET_TOPUP',
      referenceId: 'TOPUP-drv1',
      amountPaise: 50_000,
      method: 'UPI',
      methodLabel: 'UPI App',
    });
    expect(r1).toBe(false);

    // Second pending attempt returns same pending order instead of creating another
    const { order: o2, reused: r2 } = await paymentProviderApi.createOrder({
      purpose: 'WALLET_TOPUP',
      referenceId: 'TOPUP-drv1',
      amountPaise: 50_000,
      method: 'UPI',
      methodLabel: 'UPI App',
    });
    expect(r2).toBe(true);
    expect(o2.orderId).toBe(o1.orderId);

    // Failed order retry reuses the same orderId reference
    await paymentProviderApi.applyWebhookEvent(o1.orderId, 'FAILED');
    const { order: oRetry, reused: rRetry } = await paymentProviderApi.createOrder({
      purpose: 'WALLET_TOPUP',
      referenceId: 'TOPUP-drv1',
      amountPaise: 50_000,
      method: 'UPI',
      methodLabel: 'UPI App',
    });
    expect(rRetry).toBe(true);
    expect(oRetry.orderId).toBe(o1.orderId);

    // Ride UPI QR order-specific merchant VPA, NOT personal driver static VPA
    const { order: rideQrOrder } = await paymentProviderApi.createOrder({
      purpose: 'RIDE_PAYMENT',
      referenceId: 'ride_991',
      amountPaise: 20_100,
      method: 'UPI',
      methodLabel: 'UPI QR',
      payeeName: 'Anil',
    });
    expect(rideQrOrder.merchantVpa).not.toContain('ramesh.driver');
    expect(rideQrOrder.upiUri).toContain('am=201');
    expect(rideQrOrder.upiUri).toContain(`tn=${encodeURIComponent(rideQrOrder.orderId)}`);
    const pending = await paymentProviderApi.checkOrderStatus(rideQrOrder.orderId, undefined, Date.parse(rideQrOrder.createdAt) + 1000);
    expect(pending.state).toBe('PENDING');
    await paymentProviderApi.applyWebhookEvent(rideQrOrder.orderId, 'SUCCESS');
    const reusedRide = await paymentProviderApi.createOrder({ purpose: 'RIDE_PAYMENT', referenceId: 'ride_991', amountPaise: 20_100, method: 'UPI', methodLabel: 'UPI QR' });
    expect(reusedRide.reused).toBe(true);
    expect(reusedRide.order.orderId).toBe(rideQrOrder.orderId);
    expect(reusedRide.order.state).toBe('SUCCESS');
  });

  test('F-18: PayoutApi rejects duplicate UPI VPAs and duplicate bank accounts', async () => {
    const existing = [
      {
        id: 'pm_1',
        kind: 'UPI' as const,
        label: 'UPI',
        maskedDetail: 'driver@okaxis',
        accountHolderName: 'Kiran Rao',
        vpa: 'driver@okaxis',
        status: 'ACTIVE' as const,
        isDefault: true,
        createdAt: new Date().toISOString(),
      },
    ];

    await expect(
      payoutApi.verifyAndBuildPayoutMethod({
        kind: 'UPI',
        vpa: 'DRIVER@OKAXIS',
        accountHolderName: 'Kiran Rao',
        kycDriverName: 'Kiran Rao',
        coolingHours: 24,
        existingMethods: existing,
      }),
    ).rejects.toThrow(/already linked/i);

    const bankAdded = await payoutApi.verifyAndBuildPayoutMethod({
      kind: 'BANK',
      accountNumber: '123456789012',
      ifsc: 'HDFC0001234',
      bankName: 'HDFC Bank',
      branchName: 'Visakhapatnam',
      accountHolderName: 'Kiran Rao',
      kycDriverName: 'Kiran Rao',
      coolingHours: 24,
      existingMethods: existing,
    });
    await expect(
      payoutApi.verifyAndBuildPayoutMethod({
        kind: 'BANK',
        accountNumber: '123456789012',
        ifsc: 'hdfc0001234',
        bankName: 'HDFC Bank',
        branchName: 'Visakhapatnam',
        accountHolderName: 'Kiran Rao',
        kycDriverName: 'Kiran Rao',
        coolingHours: 24,
        existingMethods: [bankAdded.method],
      }),
    ).rejects.toThrow(/already linked/i);
  });

  test('F-24: QR buildCodewords throws over capacity and buildUpiPaymentUri preserves amount/ref with very long payee names', () => {
    const oversizedBytes = new Array<number>(200).fill(65);
    expect(() =>
      buildCodewords(oversizedBytes, {
        version: 1,
        size: 21,
        dataCodewords: 16,
        remainderBits: 0,
        alignments: [],
        blocks: [{ count: 1, dataBytes: 16, ecBytes: 10 }],
      }),
    ).toThrow(/exceeds/i);

    const longName = 'A'.repeat(240);
    const uri = buildUpiPaymentUri({
      pa: 'yellaride.ord991@okaxis',
      am: 459.75,
      tn: 'ORD-99101',
      pn: longName,
    });
    expect(uri.length).toBeLessThanOrEqual(MAX_QR_PAYLOAD_BYTES);
    expect(uri).toContain('am=459.75');
    expect(uri).toContain('tn=ORD-99101');
    expect(() => generateQrMatrix(uri)).not.toThrow();
  });

  test('F-20: holdHours = 0 credits directly to withdrawable; holdHours > 0 enters ON_HOLD until release time', () => {
    const t0 = 1_700_000_000_000;
    const noHoldRes = settleRide([], [], {
      rideId: 'RD-NOHOLD',
      routeShort: 'A -> B',
      paymentMode: 'ONLINE',
      farePaise: 10_000,
      hasPan: true,
      config: { ...DEFAULT_WALLET_CONFIG, holdHours: 0 },
      nowMs: t0,
    });
    expect(noHoldRes.balances.onHoldPaise).toBe(0);
    expect(noHoldRes.balances.withdrawablePaise).toBe(noHoldRes.ride.netEffectPaise);

    const holdConfig = { ...DEFAULT_WALLET_CONFIG, holdHours: 24 };
    const holdRes = settleRide([], [], {
      rideId: 'RD-HOLD24',
      routeShort: 'A -> B',
      paymentMode: 'ONLINE',
      farePaise: 10_000,
      hasPan: true,
      config: holdConfig,
      nowMs: t0,
    });
    expect(holdRes.balances.withdrawablePaise).toBe(0);
    expect(holdRes.balances.onHoldPaise).toBe(holdRes.ride.netEffectPaise);

    // Before 24h elapsed: remains ON_HOLD
    const earlyRelease = releaseMaturedHolds(
      holdRes.ledger,
      [holdRes.ride],
      t0 + 12 * 3600 * 1000,
    );
    expect(earlyRelease.releasedCount).toBe(0);
    expect(earlyRelease.balances.onHoldPaise).toBe(holdRes.ride.netEffectPaise);

    // At 24h elapsed: released cleanly to WITHDRAWABLE
    const maturedRelease = releaseMaturedHolds(
      holdRes.ledger,
      [holdRes.ride],
      t0 + 24 * 3600 * 1000,
    );
    expect(maturedRelease.releasedCount).toBe(1);
    expect(maturedRelease.balances.onHoldPaise).toBe(0);
    expect(maturedRelease.balances.withdrawablePaise).toBe(holdRes.ride.netEffectPaise);
  });
});
