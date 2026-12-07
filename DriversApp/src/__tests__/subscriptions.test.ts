import { getPlanBenefitsWithInheritance, SUBSCRIPTION_PLANS } from '../config/subscriptionPlans';
import { migratePersistedAppState, useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { SubscriptionRecord } from '../types';
import {
  buildUpiAppDeepLink,
  computeWalletSubscriptionBreakdown,
  estimateMonthlyCommissionSavingsPaise,
  evaluateSubscriptionStatus,
  getEffectiveCommissionPct,
} from '../utils/subscriptionHelpers';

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
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

describe('Partner Subscriptions (Silver / Gold / Diamond)', () => {
  test('tier benefit inheritance includes all lower-tier benefits without losing own benefits', () => {
    const silver = getPlanBenefitsWithInheritance('silver');
    const gold = getPlanBenefitsWithInheritance('gold');
    const diamond = getPlanBenefitsWithInheritance('diamond');

    expect(silver.inheritedFromTier).toBeNull();
    expect(gold.inheritedFromTier).toBe('silver');
    expect(diamond.inheritedFromTier).toBe('gold');

    expect(gold.allBenefits.length).toBe(
      silver.allBenefits.length + gold.ownBenefits.length,
    );
    expect(diamond.allBenefits.length).toBe(
      gold.allBenefits.length + diamond.ownBenefits.length,
    );
    for (const b of silver.ownBenefits) {
      expect(diamond.allBenefits.some((d) => d.id === b.id)).toBe(true);
    }
  });

  test('expiry & 3-day renewal banner evaluation reverts frame and benefits to none after expiry', () => {
    const t0 = Date.parse('2026-12-01T00:00:00.000Z');
    const sub: SubscriptionRecord = {
      tier: 'gold',
      billingCycle: 'monthly',
      startedAt: new Date(t0).toISOString(),
      renewsAt: new Date(t0 + 30 * 86_400_000).toISOString(),
      status: 'active',
    };

    // 10 days in -> active, not expiring soon
    const midEval = evaluateSubscriptionStatus(sub, t0 + 10 * 86_400_000);
    expect(midEval.isActive).toBe(true);
    expect(midEval.effectiveTier).toBe('gold');
    expect(midEval.isExpiringSoon).toBe(false);

    // 2 days left -> renewal banner triggers (<= 3 days)
    const soonEval = evaluateSubscriptionStatus(sub, t0 + 28 * 86_400_000);
    expect(soonEval.isActive).toBe(true);
    expect(soonEval.isExpiringSoon).toBe(true);
    expect(soonEval.daysRemaining).toBe(2);

    // Past renewsAt -> expired, reverts to none
    const expiredEval = evaluateSubscriptionStatus(sub, t0 + 31 * 86_400_000);
    expect(expiredEval.isActive).toBe(false);
    expect(expiredEval.isExpired).toBe(true);
    expect(expiredEval.effectiveTier).toBe('none');
  });

  test('commission discount math & savings calculator reflect tier discount accurately', () => {
    const t0 = Date.parse('2026-12-01T00:00:00.000Z');
    const diamondSub: SubscriptionRecord = {
      tier: 'diamond',
      billingCycle: 'yearly',
      startedAt: new Date(t0).toISOString(),
      renewsAt: new Date(t0 + 365 * 86_400_000).toISOString(),
      status: 'active',
    };

    const comm = getEffectiveCommissionPct(20, diamondSub, t0 + 86_400_000);
    expect(comm.discountPct).toBe(SUBSCRIPTION_PLANS.diamond.commissionDiscountPct);
    expect(comm.effectivePct).toBe(10);
    expect(comm.tierBadgeLabel).toBe('Diamond -10%');

    // After expiry, commission reverts to base 20%
    const expiredComm = getEffectiveCommissionPct(20, diamondSub, t0 + 400 * 86_400_000);
    expect(expiredComm.discountPct).toBe(0);
    expect(expiredComm.effectivePct).toBe(20);
    expect(expiredComm.tierBadgeLabel).toBeNull();

    // Last month ₹30,000 gross -> Gold (5%) saves ₹1,500
    expect(estimateMonthlyCommissionSavingsPaise(3_000_000, 'gold')).toBe(150_000);
  });

  test('subscriptionSlice syncs wallet commission discount and migratePersistedAppState safely upgrades old snapshots', () => {
    useWalletPrototypeStore.getState().resetDemoData();
    const nowMs = Date.parse('2026-12-05T10:00:00.000Z');
    useAppStore.getState().subscribeToPlan('gold', 'monthly', nowMs);

    expect(useAppStore.getState().subscription.tier).toBe('gold');
    expect(useWalletPrototypeStore.getState().activeSubscriptionDiscountPct).toBe(5);

    const settled = useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'sub_disc_ride_1',
      routeShort: 'A -> B',
      paymentMode: 'ONLINE',
      farePaise: 100_000,
    });
    expect(settled.ride.commissionPct).toBe(15);
    expect(settled.ride.commissionPaise).toBe(15_000);

    // Expiry reverts discount back to 0
    useAppStore.getState().syncSubscriptionExpiry(nowMs + 35 * 86_400_000);
    expect(useAppStore.getState().subscription.status).toBe('expired');
    expect(useWalletPrototypeStore.getState().activeSubscriptionDiscountPct).toBe(0);

    // Persisted migration handles legacy snapshots missing subscription/expenses/acceptSharedRides
    const legacy = {
      isAuthenticated: true,
      driver: { id: 'drv_1', name: 'Ramesh' },
      rideHistory: [{ id: 'old_r1', fare: 100 }],
    };
    const migrated = migratePersistedAppState(legacy);
    expect(migrated.acceptSharedRides).toBe(true);
    expect((migrated.subscription as SubscriptionRecord).tier).toBe('none');
    expect((migrated.rideHistory as { rideMode?: string }[])[0].rideMode).toBe('solo');
  });

  test('Issue 6: wallet subscription breakdown uses withdrawable only, pays full/partial safely, never goes negative', () => {
    // 1. Pure allocation cases
    expect(computeWalletSubscriptionBreakdown(0, 19_900)).toEqual({
      walletAvailablePaise: 0,
      pricePaise: 19_900,
      canPayFullFromWallet: false,
      canUsePartialWallet: false,
      walletDeductionPaise: 0,
      remainderPaise: 19_900,
    });

    expect(computeWalletSubscriptionBreakdown(10_000, 19_900)).toEqual({
      walletAvailablePaise: 10_000,
      pricePaise: 19_900,
      canPayFullFromWallet: false,
      canUsePartialWallet: true,
      walletDeductionPaise: 10_000,
      remainderPaise: 9_900,
    });

    expect(computeWalletSubscriptionBreakdown(25_000, 19_900)).toEqual({
      walletAvailablePaise: 25_000,
      pricePaise: 19_900,
      canPayFullFromWallet: true,
      canUsePartialWallet: false,
      walletDeductionPaise: 19_900,
      remainderPaise: 0,
    });

    // 2. UPI deep link helper builds valid scheme links
    const gpayUrl = buildUpiAppDeepLink({
      appId: 'gpay',
      payeeVpa: 'yellaride.subscriptions@okaxis',
      payeeName: 'YellaRide',
      amountPaise: 19_900,
      reference: 'SUB_SILVER_MONTHLY',
    });
    expect(gpayUrl.startsWith('tez://upi/pay?')).toBe(true);
    expect(gpayUrl).toContain('am=199');
    expect(gpayUrl).toContain('tn=SUB_SILVER_MONTHLY');

    // 3. Wallet store debit: ignores onHold / dues, blocks insufficient, records ledger & supports rollback
    useWalletPrototypeStore.getState().clearSessionData();
    useWalletPrototypeStore.setState(() => ({
      balances: { withdrawablePaise: 0, onHoldPaise: 50_000, duesPaise: 0 },
    }));
    const zeroFail = useWalletPrototypeStore.getState().paySubscriptionFromWallet({
      amountPaise: 19_900,
      planLabel: 'Silver',
      referenceId: 'SUB_ZERO_FAIL',
    });
    expect(zeroFail.ok).toBe(false);
    expect(zeroFail.reason).toBe('insufficient_balance');
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(0);

    // Seed exact 30,000 withdrawable via ride settlement or ledger topup
    useWalletPrototypeStore.getState().resetDemoData();
    const startWithdrawable = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const payRes = useWalletPrototypeStore.getState().paySubscriptionFromWallet({
      amountPaise: 19_900,
      planLabel: 'Silver',
      referenceId: 'SUB_WALLET_OK_1',
    });
    expect(payRes.ok).toBe(true);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(
      startWithdrawable - 19_900,
    );
    expect(
      useWalletPrototypeStore.getState().ledger.some((e) => e.title === 'Subscription – Silver'),
    ).toBe(true);
    expect(
      useWalletPrototypeStore
        .getState()
        .transactions.some((tx) => tx.kind === 'SUBSCRIPTION' && tx.title === 'Subscription – Silver'),
    ).toBe(true);

    // Rollback restores exact withdrawable balance
    const refundRes = useWalletPrototypeStore.getState().refundSubscriptionFromWallet({
      amountPaise: 19_900,
      planLabel: 'Silver',
      referenceId: 'SUB_WALLET_OK_1',
    });
    expect(refundRes.refunded).toBe(true);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(startWithdrawable);

    // Over-deduction blocked (never goes negative)
    const overFail = useWalletPrototypeStore.getState().paySubscriptionFromWallet({
      amountPaise: startWithdrawable + 5_000,
      planLabel: 'Diamond',
      referenceId: 'SUB_OVER_FAIL',
    });
    expect(overFail.ok).toBe(false);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(startWithdrawable);
  });
});
