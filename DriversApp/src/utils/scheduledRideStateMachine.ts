import { SCHEDULED_RIDE_POLICY } from '../config/policy';
import { DEFAULT_WALLET_CONFIG } from '../mock/wallet/config';
import {
  FareBreakdown,
  GeoPoint,
  QueuedRide,
  Ride,
  ScheduledRide,
  ScheduledRideStatus,
} from '../types';
import { getIstScheduleDayGroup } from './istDate';
import { calculateRideSettlement, RideSettlementBreakdown } from './walletCalculator';

/**
 * Authoritative typed transition table for ScheduledRide lifecycles.
 * Every UI action and store/API mutation must validate against this map.
 */
export const SCHEDULED_RIDE_TRANSITIONS: Record<
  ScheduledRideStatus,
  readonly ScheduledRideStatus[]
> = {
  OFFERED: ['ACCEPTED', 'EXPIRED'],
  ACCEPTED: ['EN_ROUTE', 'RELEASED', 'CANCELLED_BY_RIDER', 'REASSIGNED'],
  EN_ROUTE: ['ARRIVED', 'RELEASED', 'CANCELLED_BY_RIDER', 'REASSIGNED'],
  ARRIVED: ['STARTED', 'RELEASED', 'CANCELLED_BY_RIDER', 'REASSIGNED'],
  STARTED: ['COMPLETED', 'CANCELLED_BY_RIDER'],
  COMPLETED: [],
  RELEASED: [],
  CANCELLED_BY_RIDER: [],
  EXPIRED: [],
  REASSIGNED: [],
};

export const SCHEDULED_UPCOMING_STATUSES: readonly ScheduledRideStatus[] = [
  'ACCEPTED',
  'EN_ROUTE',
  'ARRIVED',
  'STARTED',
];

export const SCHEDULED_PAST_STATUSES: readonly ScheduledRideStatus[] = [
  'COMPLETED',
  'RELEASED',
  'CANCELLED_BY_RIDER',
  'EXPIRED',
  'REASSIGNED',
];

export const SCHEDULED_TERMINAL_STATUSES: readonly ScheduledRideStatus[] = [
  'COMPLETED',
  'RELEASED',
  'CANCELLED_BY_RIDER',
  'EXPIRED',
  'REASSIGNED',
];

export function canTransitionScheduledRide(
  from: ScheduledRideStatus,
  to: ScheduledRideStatus,
): boolean {
  return SCHEDULED_RIDE_TRANSITIONS[from].includes(to);
}

export function transitionScheduledRideStatus(
  ride: ScheduledRide,
  nextStatus: ScheduledRideStatus,
  options?: { nowMs?: number; reason?: string; finalFarePaise?: number },
): ScheduledRide {
  if (!canTransitionScheduledRide(ride.status, nextStatus)) {
    throw new Error(
      `INVALID_SCHEDULED_RIDE_TRANSITION:${ride.status}->${nextStatus}`,
    );
  }
  const nowIso = new Date(options?.nowMs ?? Date.now()).toISOString();
  const base: ScheduledRide = {
    ...ride,
    status: nextStatus,
    ...(options?.reason ? { statusReason: options.reason } : {}),
  };

  switch (nextStatus) {
    case 'ACCEPTED':
      return { ...base, acceptedAt: ride.acceptedAt ?? nowIso };
    case 'EN_ROUTE':
      return { ...base, enRouteAt: ride.enRouteAt ?? nowIso };
    case 'ARRIVED':
      return { ...base, arrivedAt: ride.arrivedAt ?? nowIso };
    case 'STARTED':
      return { ...base, startedAt: ride.startedAt ?? nowIso };
    case 'COMPLETED':
      return {
        ...base,
        completedAt: ride.completedAt ?? nowIso,
        ...(options?.finalFarePaise !== undefined
          ? { finalFarePaise: options.finalFarePaise }
          : {}),
      };
    case 'RELEASED':
      return { ...base, releasedAt: ride.releasedAt ?? nowIso };
    case 'CANCELLED_BY_RIDER':
      return { ...base, cancelledAt: ride.cancelledAt ?? nowIso };
    case 'REASSIGNED':
      return { ...base, reassignedAt: ride.reassignedAt ?? nowIso };
    case 'EXPIRED':
    default:
      return base;
  }
}

/**
 * Derives scheduled ride net earnings strictly from COMMISSION_POLICY via calculateRideSettlement.
 * Never duplicates or overrides the commission/GST/TDS formula.
 */
export function computeScheduledNetEstimate(
  fareEstimatePaise: number,
  paymentMethod: ScheduledRide['paymentMethod'],
  hasPan: boolean = true,
): RideSettlementBreakdown {
  return calculateRideSettlement({
    farePaise: Math.max(0, Math.round(fareEstimatePaise)),
    paymentMode: paymentMethod === 'cash' ? 'CASH' : 'ONLINE',
    config: DEFAULT_WALLET_CONFIG,
    hasPan,
  });
}

export function buildScheduledFareBreakdown(input: {
  fareEstimatePaise: number;
  distanceKm: number;
  durationMinutes: number;
  paymentMethod: ScheduledRide['paymentMethod'];
  hasPan?: boolean;
}): FareBreakdown {
  const settlement = computeScheduledNetEstimate(
    input.fareEstimatePaise,
    input.paymentMethod,
    input.hasPan ?? true,
  );
  const grossTotal = settlement.farePaise / 100;
  const baseFare = Math.min(grossTotal, 50);
  const timeFare = Math.min(Math.max(0, grossTotal - baseFare), Math.round(input.durationMinutes * 1.5));
  const distanceFare = Math.max(0, grossTotal - baseFare - timeFare);

  return {
    baseFare,
    distanceFare,
    timeFare,
    surgeAmount: 0,
    tipAmount: 0,
    platformCommission: settlement.commissionPaise / 100,
    gstOnCommission: settlement.gstOnCommissionPaise / 100,
    tdsAmount: settlement.tdsPaise / 100,
    netEarnings: settlement.netPaise / 100,
    grossTotal,
    grossPaise: settlement.farePaise,
    commissionPaise: settlement.commissionPaise,
    gstPaise: settlement.gstOnCommissionPaise,
    tdsPaise: settlement.tdsPaise,
    netPaise: settlement.netPaise,
  };
}

export function getMinutesUntilPickup(pickupAt: string, nowMs: number = Date.now()): number {
  const pickupMs = Date.parse(pickupAt);
  if (!Number.isFinite(pickupMs)) return 0;
  return Math.ceil((pickupMs - nowMs) / 60_000);
}

export function isOfferExpired(ride: ScheduledRide, nowMs: number = Date.now()): boolean {
  if (ride.status === 'EXPIRED') return true;
  if (ride.status !== 'OFFERED') return false;
  const expiresMs = Date.parse(ride.offerExpiresAt);
  const pickupMs = Date.parse(ride.pickupAt);
  if (Number.isFinite(expiresMs) && nowMs >= expiresMs) return true;
  if (Number.isFinite(pickupMs) && pickupMs - nowMs < SCHEDULED_RIDE_POLICY.minLeadToAcceptMinutes * 60_000) {
    return true;
  }
  return false;
}

export function isOfferInBroadcastWindow(
  ride: ScheduledRide,
  nowMs: number = Date.now(),
): boolean {
  if (ride.status !== 'OFFERED') return false;
  if (isOfferExpired(ride, nowMs)) return false;
  const pickupMs = Date.parse(ride.pickupAt);
  const offeredMs = Date.parse(ride.offeredAt);
  if (!Number.isFinite(pickupMs)) return false;
  const leadWindowStart = pickupMs - SCHEDULED_RIDE_POLICY.broadcastLeadMinutes * 60_000;
  const effectiveStart = Number.isFinite(offeredMs) ? Math.min(offeredMs, leadWindowStart) : leadWindowStart;
  return nowMs >= effectiveStart && nowMs < pickupMs;
}

export function isPriorityOffer(ride: ScheduledRide, nowMs: number = Date.now()): boolean {
  if (ride.priority) return true;
  const pickupMs = Date.parse(ride.pickupAt);
  if (!Number.isFinite(pickupMs)) return false;
  return pickupMs - nowMs <= SCHEDULED_RIDE_POLICY.priorityDispatchAtMinutes * 60_000;
}

export function isWithinStartHeadingWindow(
  ride: ScheduledRide,
  nowMs: number = Date.now(),
): boolean {
  if (!canTransitionScheduledRide(ride.status, 'EN_ROUTE')) return false;
  const pickupMs = Date.parse(ride.pickupAt);
  if (!Number.isFinite(pickupMs)) return false;
  return pickupMs - nowMs <= SCHEDULED_RIDE_POLICY.startHeadingWindowMinutes * 60_000;
}

export function canMarkScheduledArrived(
  pickupAt: string,
  nowMs: number = Date.now(),
): { allowed: boolean; earliestAtIso: string; minutesRemaining: number } {
  const pickupMs = Date.parse(pickupAt);
  if (!Number.isFinite(pickupMs)) {
    return { allowed: true, earliestAtIso: new Date(nowMs).toISOString(), minutesRemaining: 0 };
  }
  const earliestMs = pickupMs - SCHEDULED_RIDE_POLICY.arrivedEarliestMinutes * 60_000;
  const allowed = nowMs >= earliestMs;
  const minutesRemaining = allowed ? 0 : Math.ceil((earliestMs - nowMs) / 60_000);
  return {
    allowed,
    earliestAtIso: new Date(earliestMs).toISOString(),
    minutesRemaining,
  };
}

export function computeReleasePenaltyInfo(
  ride: ScheduledRide,
  nowMs: number = Date.now(),
): { hasPenalty: boolean; penaltyPaise: number; insideFreeWindow: boolean } {
  const pickupMs = Date.parse(ride.pickupAt);
  const minutesBeforePickup = Number.isFinite(pickupMs) ? (pickupMs - nowMs) / 60_000 : 999;
  const insideFreeWindow =
    minutesBeforePickup >= SCHEDULED_RIDE_POLICY.releaseWithoutPenaltyUntilMinutes;
  const policyPenalty = SCHEDULED_RIDE_POLICY.releasePenaltyPaise;
  const hasPenalty = !insideFreeWindow && policyPenalty > 0;
  return {
    hasPenalty,
    penaltyPaise: hasPenalty ? policyPenalty : 0,
    insideFreeWindow,
  };
}

export type ScheduledConflictReason =
  | 'max_accepted_reached'
  | 'lead_time_too_short'
  | 'overlaps_scheduled_ride'
  | 'overlaps_active_ride'
  | 'overlaps_next_ride';

export interface ScheduledConflictResult {
  hasConflict: boolean;
  reason?: ScheduledConflictReason;
  conflictingScheduledRide?: ScheduledRide;
  conflictingRide?: Ride | QueuedRide;
}

export function detectScheduledAcceptConflict(input: {
  candidate: ScheduledRide;
  existingScheduled: ScheduledRide[];
  activeRide: Ride | null;
  nextRide: QueuedRide | null;
  nowMs?: number;
}): ScheduledConflictResult {
  const nowMs = input.nowMs ?? Date.now();
  const bufferMs = SCHEDULED_RIDE_POLICY.overlapBufferMinutes * 60_000;
  const candidatePickupMs = Date.parse(input.candidate.pickupAt);
  const candidateDurationMs = Math.max(10, input.candidate.durationMinutes) * 60_000;

  if (
    !Number.isFinite(candidatePickupMs) ||
    candidatePickupMs - nowMs < SCHEDULED_RIDE_POLICY.minLeadToAcceptMinutes * 60_000
  ) {
    return { hasConflict: true, reason: 'lead_time_too_short' };
  }

  const activeAccepted = input.existingScheduled.filter(
    (r) =>
      r.id !== input.candidate.id &&
      (r.status === 'ACCEPTED' ||
        r.status === 'EN_ROUTE' ||
        r.status === 'ARRIVED' ||
        r.status === 'STARTED'),
  );

  if (activeAccepted.length >= SCHEDULED_RIDE_POLICY.maxAcceptedScheduledRides) {
    return {
      hasConflict: true,
      reason: 'max_accepted_reached',
      conflictingScheduledRide: activeAccepted[0],
    };
  }

  const candStart = candidatePickupMs - bufferMs;
  const candEnd = candidatePickupMs + candidateDurationMs + bufferMs;

  for (const other of activeAccepted) {
    const otherPickupMs = Date.parse(other.pickupAt);
    if (!Number.isFinite(otherPickupMs)) continue;
    const otherDurationMs = Math.max(10, other.durationMinutes) * 60_000;
    const otherEnd = otherPickupMs + otherDurationMs;
    // Overlap if candidate buffer window touches other's trip window or vice-versa
    if (candStart < otherEnd && otherPickupMs - bufferMs < candidatePickupMs + candidateDurationMs) {
      return {
        hasConflict: true,
        reason: 'overlaps_scheduled_ride',
        conflictingScheduledRide: other,
      };
    }
    if (Math.abs(candidatePickupMs - otherPickupMs) < bufferMs) {
      return {
        hasConflict: true,
        reason: 'overlaps_scheduled_ride',
        conflictingScheduledRide: other,
      };
    }
  }

  if (input.activeRide && input.activeRide.status !== 'COMPLETED' && input.activeRide.status !== 'CANCELLED') {
    const estActiveEndMs =
      nowMs + Math.max(10, input.activeRide.etaMinutes + Math.round(input.activeRide.distanceKm * 2.5)) * 60_000;
    if (candidatePickupMs - bufferMs < estActiveEndMs && candEnd > nowMs) {
      return {
        hasConflict: true,
        reason: 'overlaps_active_ride',
        conflictingRide: input.activeRide,
      };
    }
  }

  if (input.nextRide && input.nextRide.queueStatus === 'queued') {
    const estQueuedEndMs =
      nowMs +
      Math.max(
        20,
        (input.activeRide?.etaMinutes ?? 10) +
          input.nextRide.etaMinutes +
          Math.round(input.nextRide.distanceKm * 2.5),
      ) *
        60_000;
    if (candidatePickupMs - bufferMs < estQueuedEndMs) {
      return {
        hasConflict: true,
        reason: 'overlaps_next_ride',
        conflictingRide: input.nextRide,
      };
    }
  }

  return { hasConflict: false };
}

/**
 * Checks whether accepting an on-demand ride now would collide with an accepted scheduled ride.
 */
export function wouldOnDemandRideOverlapScheduled(
  scheduledRides: ScheduledRide[],
  nowMs: number = Date.now(),
  estimatedTripMinutes: number = 25,
): { blocked: boolean; conflictingScheduledRide?: ScheduledRide } {
  const bufferMs = SCHEDULED_RIDE_POLICY.overlapBufferMinutes * 60_000;
  const estimatedEndMs = nowMs + Math.max(10, estimatedTripMinutes) * 60_000;

  const upcoming = scheduledRides
    .filter((r) => r.status === 'ACCEPTED' || r.status === 'EN_ROUTE' || r.status === 'ARRIVED')
    .sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt));

  for (const sched of upcoming) {
    const pickupMs = Date.parse(sched.pickupAt);
    if (!Number.isFinite(pickupMs)) continue;
    if (pickupMs - bufferMs <= estimatedEndMs && pickupMs + sched.durationMinutes * 60_000 >= nowMs) {
      return { blocked: true, conflictingScheduledRide: sched };
    }
  }
  return { blocked: false };
}

/**
 * Returns an imminent scheduled ride that blocks going online for random on-demand requests
 * (inside startHeadingWindowMinutes or already EN_ROUTE/ARRIVED).
 */
export function findImminentOnlineBlockingScheduledRide(
  scheduledRides: ScheduledRide[],
  nowMs: number = Date.now(),
): ScheduledRide | null {
  const windowMs = SCHEDULED_RIDE_POLICY.startHeadingWindowMinutes * 60_000;
  const active = scheduledRides
    .filter((r) => r.status === 'ACCEPTED' || r.status === 'EN_ROUTE' || r.status === 'ARRIVED')
    .sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt));

  for (const ride of active) {
    if (ride.status === 'EN_ROUTE' || ride.status === 'ARRIVED') {
      return ride;
    }
    const pickupMs = Date.parse(ride.pickupAt);
    if (Number.isFinite(pickupMs) && pickupMs - nowMs <= windowMs) {
      return ride;
    }
  }
  return null;
}

export function findDueScheduledRideForPostPayment(
  scheduledRides: ScheduledRide[],
  nowMs: number = Date.now(),
): ScheduledRide | null {
  const windowMs = SCHEDULED_RIDE_POLICY.startHeadingWindowMinutes * 60_000;
  const accepted = scheduledRides
    .filter((r) => r.status === 'ACCEPTED')
    .sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt));

  for (const ride of accepted) {
    const pickupMs = Date.parse(ride.pickupAt);
    if (Number.isFinite(pickupMs) && pickupMs - nowMs <= windowMs) {
      return ride;
    }
  }
  return null;
}

export interface ScheduledRideCapabilities {
  canAccept: boolean;
  canStartHeading: boolean;
  canMarkArrived: boolean;
  canVerifyAndStart: boolean;
  canRelease: boolean;
  canChat: boolean;
  chatReadOnly: boolean;
  canCall: boolean;
  canSos: boolean;
  isUpcoming: boolean;
  isPast: boolean;
  minutesUntilPickup: number;
  leaveByIso: string;
}

export function deriveScheduledRideCapabilities(
  ride: ScheduledRide,
  nowMs: number = Date.now(),
): ScheduledRideCapabilities {
  const pickupMs = Date.parse(ride.pickupAt);
  const leaveByMs = Number.isFinite(pickupMs)
    ? pickupMs - SCHEDULED_RIDE_POLICY.startHeadingWindowMinutes * 60_000
    : nowMs;

  const isUpcoming = SCHEDULED_UPCOMING_STATUSES.includes(ride.status);
  const isPast = SCHEDULED_PAST_STATUSES.includes(ride.status);
  const isLiveTrip =
    ride.status === 'EN_ROUTE' || ride.status === 'ARRIVED' || ride.status === 'STARTED';

  return {
    canAccept: canTransitionScheduledRide(ride.status, 'ACCEPTED') && !isOfferExpired(ride, nowMs),
    canStartHeading: isWithinStartHeadingWindow(ride, nowMs),
    canMarkArrived:
      canTransitionScheduledRide(ride.status, 'ARRIVED') &&
      canMarkScheduledArrived(ride.pickupAt, nowMs).allowed,
    canVerifyAndStart: canTransitionScheduledRide(ride.status, 'STARTED'),
    canRelease: canTransitionScheduledRide(ride.status, 'RELEASED'),
    canChat: isLiveTrip || ride.status === 'COMPLETED' || ride.status === 'CANCELLED_BY_RIDER',
    chatReadOnly: !isLiveTrip,
    canCall: isLiveTrip,
    canSos: isLiveTrip,
    isUpcoming,
    isPast,
    minutesUntilPickup: getMinutesUntilPickup(ride.pickupAt, nowMs),
    leaveByIso: new Date(leaveByMs).toISOString(),
  };
}

export interface ScheduledDayGroup {
  key: string;
  kind: 'today' | 'tomorrow' | 'date';
  formattedDate: string;
  rides: ScheduledRide[];
}

export function groupScheduledRidesByIstDay(
  rides: ScheduledRide[],
  nowMs: number = Date.now(),
): ScheduledDayGroup[] {
  const sorted = [...rides].sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt));
  const map = new Map<string, ScheduledDayGroup>();
  for (const ride of sorted) {
    const info = getIstScheduleDayGroup(ride.pickupAt, nowMs);
    const existing = map.get(info.key);
    if (existing) {
      existing.rides.push(ride);
    } else {
      map.set(info.key, { ...info, rides: [ride] });
    }
  }
  return Array.from(map.values());
}

/** Haversine distance in meters between two WGS84 points. */
export function calculateDistanceMeters(a: GeoPoint | { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
