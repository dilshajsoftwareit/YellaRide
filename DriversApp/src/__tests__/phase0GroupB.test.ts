import { DEMO_MOBILE, DEMO_OTP, DEMO_RIDE_OTP } from '../mocks/data';
import { createMockAdapter } from '../services/api/mockAdapter';
import { useAppStore } from '../store/useAppStore';
import {
  computeNetWithdrawablePaise,
  formatCoolingRemaining,
  getEffectivePayoutMethodStatus,
  useWalletPrototypeStore,
} from '../store/walletPrototypeStore';
import { validateTopupAmountPaise } from '../utils/walletCalculator';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k: string) => store.get(k) ?? null),
      setItem: jest.fn(async (k: string, v: string) => {
        store.set(k, v);
      }),
      removeItem: jest.fn(async (k: string) => {
        store.delete(k);
      }),
    },
  };
});

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

jest.mock('expo-secure-store', () => {
  const sec = new Map<string, string>();
  return {
    isAvailableAsync: async () => true,
    getItemAsync: async (k: string) => sec.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => {
      sec.set(k, v);
    },
    deleteItemAsync: async (k: string) => {
      sec.delete(k);
    },
  };
});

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

describe('Phase 0 Group B — payment idempotency, cash/online settlement, dues & cooling', () => {
  beforeEach(() => {
    useWalletPrototypeStore.getState().resetDemoData();
  });

  test('F-05: mockAdapter confirmPayment is idempotent across repeated calls', async () => {
    const adapter = createMockAdapter();
    await adapter.auth.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    const startWallet = (await adapter.wallet.getWalletSummary()).balance;

    const req = await adapter.rides.simulateIncomingRequest('cab');
    await adapter.rides.acceptRide(req.id);
    await adapter.rides.markArrived(req.id);
    await adapter.rides.verifyAndStartRide(req.id, DEMO_RIDE_OTP);
    const completed = await adapter.rides.completeRide(req.id);

    const first = await adapter.rides.confirmPayment(req.id, false, 'upi');
    const second = await adapter.rides.confirmPayment(req.id, false, 'upi');

    expect(first.paymentStatus).toBe('completed');
    expect(second.paymentStatus).toBe('completed');
    const endSummary = await adapter.wallet.getWalletSummary();
    expect(endSummary.balance).toBe(startWallet + completed.fareBreakdown.netEarnings);
    const matchingTxs = endSummary.transactions.filter((t) => t.rideId === req.id);
    expect(matchingTxs).toHaveLength(1);
  });

  test('F-05: store confirmPayment ignores concurrent/duplicate confirmations', async () => {
    const store = useAppStore.getState();
    await store.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    await store.setOnline(true);
    await store.triggerSimulatedRequest();
    await store.acceptIncomingRide();
    await store.markArrived();
    await store.verifyAndStartRide(DEMO_RIDE_OTP);
    await store.completeTrip();

    const startToday = useAppStore.getState().todayEarnings;
    const startTrips = useAppStore.getState().todayTripsCount;
    const expectedNet = useAppStore.getState().activeRide!.fareBreakdown.netEarnings;

    const [r1, r2] = await Promise.all([
      useAppStore.getState().confirmPayment(false, 'upi'),
      useAppStore.getState().confirmPayment(false, 'upi'),
    ]);
    const r3 = await useAppStore.getState().confirmPayment(false, 'upi');

    expect(r1).toBe(true);
    expect(r2).toBe(true);
    expect(r3).toBe(true);
    expect(useAppStore.getState().todayEarnings).toBe(startToday + expectedNet);
    expect(useAppStore.getState().todayTripsCount).toBe(startTrips + 1);
  });

  test('F-04 & F-06: cash settlement deducts platformCommission and honors chosen payment method', async () => {
    const adapter = createMockAdapter();
    await adapter.auth.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    const startBal = (await adapter.wallet.getWalletSummary()).balance;

    const req = await adapter.rides.simulateIncomingRequest('cab');
    await adapter.rides.acceptRide(req.id);
    await adapter.rides.markArrived(req.id);
    await adapter.rides.verifyAndStartRide(req.id, DEMO_RIDE_OTP);
    const completed = await adapter.rides.completeRide(req.id);

    // Override payment mode to 'cash' on confirmation
    const settled = await adapter.rides.confirmPayment(req.id, false, 'cash');
    expect(settled.paymentMethod).toBe('cash');

    const summary = await adapter.wallet.getWalletSummary();
    expect(summary.balance).toBe(startBal - completed.fareBreakdown.platformCommission);
    expect(summary.transactions[0].type).toBe('debit');
    expect(summary.transactions[0].category).toBe('commission');
  });

  test('F-09: submitWithdrawal caps available funds by withdrawable minus pending dues', async () => {
    // Create dues cleanly without zeroing withdrawable: directly test helper & store rule
    useWalletPrototypeStore.setState(() => ({
      balances: {
        withdrawablePaise: 50000, // Rs 500
        onHoldPaise: 0,
        duesPaise: 20000, // Rs 200 (under hard limit)
      },
    }));
    const state = useWalletPrototypeStore.getState();
    expect(computeNetWithdrawablePaise(state.balances)).toBe(30000);

    // Trying to withdraw Rs 400 when Rs 200 dues exist must fail
    await expect(
      state.submitWithdrawal({ amountPaise: 40000, payoutMethodId: 'pm_upi_1' }),
    ).rejects.toThrow(/pending dues/i);

    // Withdrawing Rs 300 (withdrawable - dues) succeeds
    const wd = await state.submitWithdrawal({ amountPaise: 30000, payoutMethodId: 'pm_upi_1' });
    expect(wd.amountPaise).toBe(30000);
  });

  test('F-16: validateTopupAmountPaise permits exact dues below Rs 10 minimum', () => {
    expect(validateTopupAmountPaise(450, 450)).toEqual({ valid: true });
    expect(validateTopupAmountPaise(450, 0).valid).toBe(false);
    expect(validateTopupAmountPaise(500, 450).valid).toBe(false);
    expect(validateTopupAmountPaise(1000, 450)).toEqual({ valid: true });
  });

  test('F-08: expired COOLING payout method resolves to ACTIVE and unlocks withdrawal', async () => {
    const expiredMethod = {
      id: 'pm_expired_test',
      kind: 'UPI' as const,
      label: 'Expired Cooling UPI',
      maskedDetail: 'ramesh@ybl',
      accountHolderName: 'Ramesh Kumar',
      vpa: 'ramesh@ybl',
      status: 'COOLING' as const,
      isDefault: false,
      coolingEndsAt: new Date(Date.now() - 60_000).toISOString(),
      createdAt: new Date(Date.now() - 86400_000).toISOString(),
    };
    expect(getEffectivePayoutMethodStatus(expiredMethod)).toBe('ACTIVE');
    expect(formatCoolingRemaining(expiredMethod.coolingEndsAt)).toBeNull();

    const activeCooling = {
      ...expiredMethod,
      coolingEndsAt: new Date(Date.now() + 3600_000).toISOString(),
    };
    expect(getEffectivePayoutMethodStatus(activeCooling)).toBe('COOLING');
    expect(formatCoolingRemaining(activeCooling.coolingEndsAt)).toMatch(/h|m remaining/);

    useWalletPrototypeStore.setState((s) => ({
      payoutMethods: [expiredMethod, ...s.payoutMethods],
    }));
    const wd = await useWalletPrototypeStore.getState().submitWithdrawal({
      amountPaise: 20000,
      payoutMethodId: 'pm_expired_test',
    });
    expect(wd.amountPaise).toBe(20000);
  });
});
