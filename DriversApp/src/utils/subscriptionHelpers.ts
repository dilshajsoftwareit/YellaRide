import { COMMISSION_POLICY } from '../config/policy';
import { getSubscriptionPlanConfig } from '../config/subscriptionPlans';
import {
  BillingCycle,
  PaidSubscriptionTierId,
  SubscriptionRecord,
  SubscriptionTierId,
} from '../types';
import { buildUpiPaymentUri } from './qrGenerator';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const RENEWAL_WARNING_DAYS = 3;

export interface SubscriptionEvaluation {
  effectiveTier: SubscriptionTierId;
  isActive: boolean;
  isExpired: boolean;
  isCancelled: boolean;
  isExpiringSoon: boolean;
  daysRemaining: number;
}

export function createEmptySubscription(): SubscriptionRecord {
  return {
    tier: 'none',
    billingCycle: 'monthly',
    startedAt: null,
    renewsAt: null,
    status: 'none',
  };
}

export function computeRenewalTimestamp(startedAtMs: number, billingCycle: BillingCycle): string {
  const days = billingCycle === 'yearly' ? 365 : 30;
  return new Date(startedAtMs + days * MS_PER_DAY).toISOString();
}

export function evaluateSubscriptionStatus(
  sub: SubscriptionRecord | null | undefined,
  nowMs: number = Date.now(),
): SubscriptionEvaluation {
  if (!sub || sub.tier === 'none' || sub.status === 'none') {
    return {
      effectiveTier: 'none',
      isActive: false,
      isExpired: false,
      isCancelled: false,
      isExpiringSoon: false,
      daysRemaining: 0,
    };
  }

  if (sub.status === 'cancelled') {
    return {
      effectiveTier: 'none',
      isActive: false,
      isExpired: false,
      isCancelled: true,
      isExpiringSoon: false,
      daysRemaining: 0,
    };
  }

  const renewsMs = sub.renewsAt ? Date.parse(sub.renewsAt) : NaN;
  const pastExpiry = Number.isFinite(renewsMs) && nowMs >= renewsMs;
  if (sub.status === 'expired' || pastExpiry) {
    return {
      effectiveTier: 'none',
      isActive: false,
      isExpired: true,
      isCancelled: false,
      isExpiringSoon: false,
      daysRemaining: 0,
    };
  }

  const daysRemaining = Number.isFinite(renewsMs)
    ? Math.max(0, Math.ceil((renewsMs - nowMs) / MS_PER_DAY))
    : 30;

  return {
    effectiveTier: sub.tier,
    isActive: true,
    isExpired: false,
    isCancelled: false,
    isExpiringSoon: daysRemaining <= RENEWAL_WARNING_DAYS,
    daysRemaining,
  };
}

export function getEffectiveCommissionPct(
  baseCommissionPct: number = COMMISSION_POLICY.commissionPct,
  sub?: SubscriptionRecord | null,
  nowMs: number = Date.now(),
): {
  effectivePct: number;
  discountPct: number;
  tier: SubscriptionTierId;
  tierBadgeLabel: string | null;
} {
  const evalRes = evaluateSubscriptionStatus(sub, nowMs);
  if (!evalRes.isActive || evalRes.effectiveTier === 'none') {
    return {
      effectivePct: baseCommissionPct,
      discountPct: 0,
      tier: 'none',
      tierBadgeLabel: null,
    };
  }
  const plan = getSubscriptionPlanConfig(evalRes.effectiveTier);
  const discountPct = plan?.commissionDiscountPct ?? 0;
  const effectivePct = Math.max(0, baseCommissionPct - discountPct);
  const tierName =
    evalRes.effectiveTier.charAt(0).toUpperCase() + evalRes.effectiveTier.slice(1);
  return {
    effectivePct,
    discountPct,
    tier: evalRes.effectiveTier,
    tierBadgeLabel: discountPct > 0 ? `${tierName} -${discountPct}%` : null,
  };
}

export interface WalletSubscriptionBreakdown {
  walletAvailablePaise: number;
  pricePaise: number;
  canPayFullFromWallet: boolean;
  canUsePartialWallet: boolean;
  walletDeductionPaise: number;
  remainderPaise: number;
}

/**
 * Computes subscription payment allocation from withdrawable wallet balance ONLY.
 * Dues and held balances are intentionally excluded and wallet balance is never negative.
 */
export function computeWalletSubscriptionBreakdown(
  withdrawablePaise: number,
  pricePaise: number,
): WalletSubscriptionBreakdown {
  const safePrice = Math.max(0, Math.round(Number.isFinite(pricePaise) ? pricePaise : 0));
  const safeAvailable = Math.max(
    0,
    Math.round(Number.isFinite(withdrawablePaise) ? withdrawablePaise : 0),
  );
  const canPayFullFromWallet = safePrice > 0 && safeAvailable >= safePrice;
  const canUsePartialWallet = safePrice > 0 && safeAvailable > 0 && safeAvailable < safePrice;
  const walletDeductionPaise = Math.min(safeAvailable, safePrice);
  const remainderPaise = Math.max(0, safePrice - walletDeductionPaise);
  return {
    walletAvailablePaise: safeAvailable,
    pricePaise: safePrice,
    canPayFullFromWallet,
    canUsePartialWallet,
    walletDeductionPaise,
    remainderPaise,
  };
}

export type UpiAppOptionId = 'gpay' | 'phonepe' | 'paytm' | 'bhim' | 'other';

const UPI_SCHEME_PREFIX: Record<UpiAppOptionId, string> = {
  gpay: 'tez://upi/pay?',
  phonepe: 'phonepe://pay?',
  paytm: 'paytmmp://pay?',
  bhim: 'bhim://upi/pay?',
  other: 'upi://pay?',
};

export function buildUpiAppDeepLink(input: {
  appId: UpiAppOptionId;
  payeeVpa: string;
  payeeName: string;
  amountPaise: number;
  reference: string;
}): string {
  const base = buildUpiPaymentUri({
    pa: input.payeeVpa,
    pn: input.payeeName,
    am: input.amountPaise > 0 ? Number((input.amountPaise / 100).toFixed(2)) : undefined,
    tn: input.reference,
    cu: 'INR',
  });
  const prefix = UPI_SCHEME_PREFIX[input.appId] ?? 'upi://pay?';
  return base.replace(/^upi:\/\/pay\?/, prefix);
}

export function estimateMonthlyCommissionSavingsPaise(
  lastMonthGrossEarningsPaise: number,
  tierId: PaidSubscriptionTierId,
): number {
  const plan = getSubscriptionPlanConfig(tierId);
  if (!plan || lastMonthGrossEarningsPaise <= 0) return 0;
  return Math.round((lastMonthGrossEarningsPaise * plan.commissionDiscountPct) / 100);
}
