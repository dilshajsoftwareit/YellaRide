import { PaidSubscriptionTierId, SubscriptionTierId } from '../types';

export interface SubscriptionBenefit {
  id: string;
  labelKey: string;
  params?: Record<string, string | number>;
}

export interface SubscriptionPlanConfig {
  id: PaidSubscriptionTierId;
  rank: 1 | 2 | 3;
  nameKey: string;
  taglineKey: string;
  badgeIcon: 'Award' | 'Crown' | 'Gem';
  monthlyPricePaise: number; // DEMO value
  yearlyPricePaise: number; // DEMO value
  annualSavingPercent: number; // DEMO value
  commissionDiscountPct: number; // DEMO value: percentage points off base 20% commission
  priorityDispatchLevel: 'standard_plus' | 'high' | 'top'; // DEMO value
  instantPayoutDailyLimitPaise: number; // DEMO value
  insuranceCoverPaise: number; // DEMO value
  coinMultiplier: number; // DEMO value
  penaltyWaiversPerMonth: number; // DEMO value
  inheritsFrom?: PaidSubscriptionTierId;
  ownBenefits: SubscriptionBenefit[];
}

export const SUBSCRIPTION_TIER_ORDER: readonly PaidSubscriptionTierId[] = [
  'silver',
  'gold',
  'diamond',
] as const;

/**
 * Generic subscription tier configuration (all values marked DEMO).
 * Higher tiers inherit every benefit from the lower tier via `inheritsFrom`.
 */
export const SUBSCRIPTION_PLANS: Record<PaidSubscriptionTierId, SubscriptionPlanConfig> = {
  silver: {
    id: 'silver',
    rank: 1,
    nameKey: 'subscription.tiers.silver.name',
    taglineKey: 'subscription.tiers.silver.tagline',
    badgeIcon: 'Award',
    monthlyPricePaise: 19_900, // DEMO: ₹199/mo
    yearlyPricePaise: 199_000, // DEMO: ₹1,990/yr (save 17%)
    annualSavingPercent: 17, // DEMO
    commissionDiscountPct: 2, // DEMO: 18% effective commission vs 20% base
    priorityDispatchLevel: 'standard_plus', // DEMO
    instantPayoutDailyLimitPaise: 1_000_000, // DEMO: ₹10,000/day
    insuranceCoverPaise: 20_000_000, // DEMO: ₹2,00,000 cover
    coinMultiplier: 1.25, // DEMO
    penaltyWaiversPerMonth: 1, // DEMO
    ownBenefits: [
      { id: 'silver_comm', labelKey: 'subscription.benefits.commissionDiscount', params: { pct: 2 } },
      { id: 'silver_payout', labelKey: 'subscription.benefits.instantPayout', params: { amount: '₹10,000' } },
      { id: 'silver_ins', labelKey: 'subscription.benefits.insuranceCover', params: { amount: '₹2L' } },
      { id: 'silver_coins', labelKey: 'subscription.benefits.coinMultiplier', params: { mult: '1.25x' } },
      { id: 'silver_waiver', labelKey: 'subscription.benefits.penaltyWaiver', params: { count: 1 } },
    ],
  },
  gold: {
    id: 'gold',
    rank: 2,
    nameKey: 'subscription.tiers.gold.name',
    taglineKey: 'subscription.tiers.gold.tagline',
    badgeIcon: 'Crown',
    monthlyPricePaise: 49_900, // DEMO: ₹499/mo
    yearlyPricePaise: 499_000, // DEMO: ₹4,990/yr (save 17%)
    annualSavingPercent: 17, // DEMO
    commissionDiscountPct: 5, // DEMO: 15% effective commission vs 20% base
    priorityDispatchLevel: 'high', // DEMO
    instantPayoutDailyLimitPaise: 2_500_000, // DEMO: ₹25,000/day
    insuranceCoverPaise: 50_000_000, // DEMO: ₹5,00,000 cover
    coinMultiplier: 1.5, // DEMO
    penaltyWaiversPerMonth: 3, // DEMO
    inheritsFrom: 'silver',
    ownBenefits: [
      { id: 'gold_comm', labelKey: 'subscription.benefits.commissionDiscount', params: { pct: 5 } },
      { id: 'gold_dispatch', labelKey: 'subscription.benefits.priorityDispatch' },
      { id: 'gold_support', labelKey: 'subscription.benefits.prioritySupport' },
      { id: 'gold_ins', labelKey: 'subscription.benefits.insuranceCover', params: { amount: '₹5L' } },
      { id: 'gold_coins', labelKey: 'subscription.benefits.coinMultiplier', params: { mult: '1.5x' } },
      { id: 'gold_waiver', labelKey: 'subscription.benefits.penaltyWaiver', params: { count: 3 } },
    ],
  },
  diamond: {
    id: 'diamond',
    rank: 3,
    nameKey: 'subscription.tiers.diamond.name',
    taglineKey: 'subscription.tiers.diamond.tagline',
    badgeIcon: 'Gem',
    monthlyPricePaise: 99_900, // DEMO: ₹999/mo
    yearlyPricePaise: 999_000, // DEMO: ₹9,990/yr (save 17%)
    annualSavingPercent: 17, // DEMO
    commissionDiscountPct: 10, // DEMO: 10% effective commission vs 20% base
    priorityDispatchLevel: 'top', // DEMO
    instantPayoutDailyLimitPaise: 5_000_000, // DEMO: ₹50,000/day
    insuranceCoverPaise: 100_000_000, // DEMO: ₹10,00,000 cover
    coinMultiplier: 2, // DEMO
    penaltyWaiversPerMonth: 5, // DEMO
    inheritsFrom: 'gold',
    ownBenefits: [
      { id: 'diamond_comm', labelKey: 'subscription.benefits.commissionDiscount', params: { pct: 10 } },
      { id: 'diamond_dispatch', labelKey: 'subscription.benefits.topDispatch' },
      { id: 'diamond_offers', labelKey: 'subscription.benefits.exclusiveOffers' },
      { id: 'diamond_payout', labelKey: 'subscription.benefits.instantPayout', params: { amount: '₹50,000' } },
      { id: 'diamond_ins', labelKey: 'subscription.benefits.insuranceCover', params: { amount: '₹10L' } },
      { id: 'diamond_coins', labelKey: 'subscription.benefits.coinMultiplier', params: { mult: '2x' } },
    ],
  },
};

export function getSubscriptionPlanConfig(
  tier: SubscriptionTierId,
): SubscriptionPlanConfig | null {
  if (tier === 'none') return null;
  return SUBSCRIPTION_PLANS[tier];
}

/**
 * Resolves full inherited benefit list for a tier without duplicating lower-tier entries.
 * Higher tiers include an `inheritedFrom` tier marker ("Everything in Silver, plus...").
 */
export function getPlanBenefitsWithInheritance(tier: PaidSubscriptionTierId): {
  plan: SubscriptionPlanConfig;
  inheritedFromTier: PaidSubscriptionTierId | null;
  inheritedBenefits: SubscriptionBenefit[];
  ownBenefits: SubscriptionBenefit[];
  allBenefits: SubscriptionBenefit[];
} {
  const plan = SUBSCRIPTION_PLANS[tier];
  const inheritedFromTier = plan.inheritsFrom ?? null;
  const inheritedBenefits: SubscriptionBenefit[] = [];

  if (inheritedFromTier) {
    const parent = getPlanBenefitsWithInheritance(inheritedFromTier);
    inheritedBenefits.push(...parent.allBenefits);
  }

  return {
    plan,
    inheritedFromTier,
    inheritedBenefits,
    ownBenefits: plan.ownBenefits,
    allBenefits: [...inheritedBenefits, ...plan.ownBenefits],
  };
}
