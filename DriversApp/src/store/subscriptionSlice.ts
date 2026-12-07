import { BillingCycle, PaidSubscriptionTierId, SubscriptionRecord } from '../types';
import {
  computeRenewalTimestamp,
  createEmptySubscription,
  evaluateSubscriptionStatus,
  getEffectiveCommissionPct,
} from '../utils/subscriptionHelpers';
import { AppSliceCreator, SubscriptionSlice } from './types';
import { useWalletPrototypeStore } from './walletPrototypeStore';

function syncWalletDiscount(sub: SubscriptionRecord, nowMs = Date.now()) {
  const { discountPct } = getEffectiveCommissionPct(undefined, sub, nowMs);
  useWalletPrototypeStore.getState().setActiveSubscriptionDiscountPct(discountPct);
}

export const createSubscriptionSlice: AppSliceCreator<SubscriptionSlice> = (set, get) => ({
  subscription: createEmptySubscription(),

  subscribeToPlan(tier: PaidSubscriptionTierId, billingCycle: BillingCycle, nowMs = Date.now()) {
    const startedAt = new Date(nowMs).toISOString();
    const renewsAt = computeRenewalTimestamp(nowMs, billingCycle);
    const next: SubscriptionRecord = {
      tier,
      billingCycle,
      startedAt,
      renewsAt,
      status: 'active',
    };
    set({ subscription: next });
    syncWalletDiscount(next, nowMs);
    return next;
  },

  changeSubscriptionPlan(
    tier: PaidSubscriptionTierId,
    billingCycle: BillingCycle,
    nowMs = Date.now(),
  ) {
    return get().subscribeToPlan(tier, billingCycle, nowMs);
  },

  renewSubscription(nowMs = Date.now()) {
    const cur = get().subscription;
    const tier: PaidSubscriptionTierId =
      cur.tier === 'none' ? 'silver' : cur.tier;
    const next: SubscriptionRecord = {
      tier,
      billingCycle: cur.billingCycle,
      startedAt: new Date(nowMs).toISOString(),
      renewsAt: computeRenewalTimestamp(nowMs, cur.billingCycle),
      status: 'active',
    };
    set({ subscription: next });
    syncWalletDiscount(next, nowMs);
    return next;
  },

  cancelSubscription() {
    const cur = get().subscription;
    const next: SubscriptionRecord = {
      ...cur,
      status: cur.tier === 'none' ? 'none' : 'cancelled',
    };
    set({ subscription: next });
    syncWalletDiscount(next);
  },

  syncSubscriptionExpiry(nowMs = Date.now()) {
    const cur = get().subscription;
    const evalRes = evaluateSubscriptionStatus(cur, nowMs);
    if (evalRes.isExpired && cur.status === 'active') {
      const expired: SubscriptionRecord = { ...cur, status: 'expired' };
      set({ subscription: expired });
      syncWalletDiscount(expired, nowMs);
      return;
    }
    syncWalletDiscount(cur, nowMs);
  },

  simulateSubscriptionExpiringSoon(nowMs = Date.now()) {
    const cur = get().subscription;
    const tier: PaidSubscriptionTierId = cur.tier === 'none' ? 'gold' : cur.tier;
    const next: SubscriptionRecord = {
      tier,
      billingCycle: cur.billingCycle,
      startedAt: new Date(nowMs - 28 * 86_400_000).toISOString(),
      renewsAt: new Date(nowMs + 2 * 86_400_000).toISOString(),
      status: 'active',
    };
    set({ subscription: next });
    syncWalletDiscount(next, nowMs);
  },

  simulateSubscriptionExpired(nowMs = Date.now()) {
    const cur = get().subscription;
    const tier: PaidSubscriptionTierId = cur.tier === 'none' ? 'gold' : cur.tier;
    const next: SubscriptionRecord = {
      tier,
      billingCycle: cur.billingCycle,
      startedAt: new Date(nowMs - 32 * 86_400_000).toISOString(),
      renewsAt: new Date(nowMs - 2 * 86_400_000).toISOString(),
      status: 'expired',
    };
    set({ subscription: next });
    syncWalletDiscount(next, nowMs);
  },
});
