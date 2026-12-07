/**
 * Central application financial, security, support, and feature policy module.
 * All financial defaults require finance sign-off before production release.
 */

export const COMMISSION_POLICY = {
  commissionPct: 20, // TODO(finance): confirm
  commissionRate: 0.2, // TODO(finance): confirm
  gstPct: 18, // TODO(finance): confirm
  tdsWithPanPct: 0.1, // TODO(finance): confirm
  tdsNoPanPct: 5, // TODO(finance): confirm
} as const;

export const WALLET_POLICY = {
  holdHours: 0, // TODO(finance): confirm
  duesSoftLimitPaise: 50_000, // TODO(finance): confirm
  duesHardLimitPaise: 150_000, // TODO(finance): confirm
  withdrawalMinPaise: 10_000, // TODO(finance): confirm
  withdrawalMaxPaise: 2_500_000, // TODO(finance): confirm
  withdrawalDailyLimitPaise: 5_000_000, // TODO(finance): confirm
  topupMinPaise: 1_000, // TODO(finance): confirm
  topupMaxPaise: 5_000_000, // TODO(finance): confirm
  payoutCoolingHours: 24, // TODO(finance): confirm
  noShowFeeRupees: 40, // TODO(finance): confirm
  noShowWaitSeconds: 180, // 3 minutes wait threshold before rider no-show fee
} as const;

export const SECURITY_POLICY = {
  maxRidePinAttempts: 3,
  pinLockoutMs: 5 * 60 * 1000,
  maxLoginOtpAttempts: 5,
  loginOtpLockoutMs: 5 * 60 * 1000,
} as const;

export const SUPPORT_CONTACTS = {
  supportPhone: '+91 1800-000-0000', // TODO(ops): replace with production helpline
  supportEmail: 'support@yellaride.in', // TODO(ops): replace with production inbox
  sosEmergencyNumber: '112',
} as const;

export const FEATURE_FLAGS = {
  /**
   * Manual KYC entry remains enabled as fallback behind a single policy flag.
   */
  kycManualEntryFallback: process.env.EXPO_PUBLIC_ENABLE_KYC_MANUAL !== 'false',
} as const;

export const QUEUE_POLICY = {
  maxQueuedRides: 1,
  /** Behaviour when a new ride request arrives while activeRide and nextRide are both filled. */
  secondIncomingWhileQueued: 'auto_decline' as 'auto_decline' | 'ignore',
  postPaymentReceiptAutoAdvanceMs: 2000,
  queuedRideTtlMs: 30 * 60 * 1000,
} as const;

export const DISPATCH_THROTTLE_POLICY = {
  MIN_GAP_BETWEEN_OFFERS_MS: 90_000,
  OFFER_COOLDOWN_AFTER_ACCEPT_MS: 120_000,
  DEMO_OFFER_MIN_INTERVAL_MS: 60_000,
  DEMO_OFFER_MAX_INTERVAL_MS: 150_000,
} as const;

export const SCHEDULED_RIDE_POLICY = {
  broadcastLeadMinutes: 45, // TODO(finance/product): confirm
  acceptWindowMinMinutes: 30, // TODO(finance/product): confirm
  acceptWindowMaxMinutes: 60, // TODO(finance/product): confirm
  priorityDispatchAtMinutes: 15, // TODO(finance/product): confirm
  reminderOffsetsMinutes: [0, 30, 10] as const, // TODO(finance/product): confirm
  startHeadingWindowMinutes: 20, // TODO(finance/product): confirm
  arrivedEarliestMinutes: 10, // TODO(finance/product): confirm
  minLeadToAcceptMinutes: 10, // TODO(finance/product): confirm
  overlapBufferMinutes: 45, // TODO(finance/product): confirm
  releaseWithoutPenaltyUntilMinutes: 60, // TODO(finance/product): confirm
  releasePenaltyPaise: 0, // TODO(finance/product): confirm (0 = no penalty by default)
  maxAcceptedScheduledRides: 3, // TODO(finance/product): confirm
  noShowWaitSeconds: WALLET_POLICY.noShowWaitSeconds, // TODO(finance/product): confirm
  pickupArrivalRadiusMeters: 500, // TODO(finance/product): confirm
} as const;

export const SHARED_RIDE_POLICY = {
  eligibleVehicles: ['auto', 'cab'] as const,
  seatCapacityByVehicle: { auto: 3, cab: 4 } as const,
  sharedDiscountPercent: 20, // DEMO value: 20% rider fare discount on shared rides
  sharedDriverBonusPerExtraPassengerPaise: 1_500, // DEMO value: ₹15 bonus per extra co-rider
  maxPassengersPerTrip: { auto: 3, cab: 4 } as const,
} as const;

/**
 * Gates demo quick-fills, simulation buttons, developer scenario controls, and
 * hardcoded demo bypasses. Disabled in non-dev release builds unless explicitly opted in.
 */
export function isDemoMode(): boolean {
  if (process.env.EXPO_PUBLIC_DEMO_MODE === 'false') {
    return false;
  }
  if (process.env.EXPO_PUBLIC_DEMO_MODE === 'true') {
    return true;
  }
  return typeof __DEV__ !== 'undefined' && Boolean(__DEV__);
}

export const DEMO_BUILD = isDemoMode();
