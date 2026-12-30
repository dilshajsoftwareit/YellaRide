import {
  DISPATCH_THROTTLE_POLICY,
  QUEUE_POLICY,
  SHARED_RIDE_POLICY,
} from '../config/policy';
import {
  PaymentMethod,
  PaymentStatus,
  QueuedRide,
  Ride,
  RideStatus,
  ScheduledRide,
  SharedJoinOffer,
  SharedPassenger,
  SharedRide,
  SharedStop,
  SharedVehicleType,
  VehicleType,
} from '../types';
import { isVehicleEligibleForShared } from './fare';
import { findDueScheduledRideForPostPayment } from './scheduledRideStateMachine';

export interface RideSlotState {
  activeRide: Ride | null;
  nextRide: QueuedRide | null;
}

export type RideFlowPhase =
  | 'IDLE'
  | 'ACTIVE_TO_PICKUP'
  | 'ACTIVE_ARRIVED'
  | 'ACTIVE_IN_TRIP'
  | 'AWAITING_PAYMENT'
  | 'SETTLED_READY_TO_ADVANCE';

export type PostPaymentDecision =
  | { type: 'STAY_ON_PAYMENT' }
  | {
      type: 'PROMOTE_NEXT_RIDE';
      promotedRide: Ride;
      destination: { root: 'RideFlow'; screen: 'NavigateToPickup' };
    }
  | {
      type: 'SKIP_CANCELLED_TO_HOME';
      reasonMessage: string;
      destination: { root: 'Main'; screen: 'HomeTab' };
    }
  | {
      type: 'PROMPT_SCHEDULED_RIDE';
      scheduledRide: ScheduledRide;
      destination: {
        root: 'Main';
        screen: 'ScheduledTab';
        params: { screen: 'ScheduledRideDetail'; params: { rideId: string; fromPostPayment: true } };
      };
    }
  | {
      type: 'GO_HOME';
      destination: { root: 'Main'; screen: 'HomeTab' };
    };

export function deriveRideFlowPhase(slots: RideSlotState): RideFlowPhase {
  const { activeRide } = slots;
  if (!activeRide) return 'IDLE';
  if (activeRide.status === RideStatus.ARRIVED) return 'ACTIVE_ARRIVED';
  if (activeRide.status === RideStatus.STARTED) return 'ACTIVE_IN_TRIP';
  if (activeRide.status === RideStatus.COMPLETED) {
    return activeRide.paymentStatus === 'completed'
      ? 'SETTLED_READY_TO_ADVANCE'
      : 'AWAITING_PAYMENT';
  }
  return 'ACTIVE_TO_PICKUP';
}

export function canAcceptNewIncomingRequest(slots: RideSlotState): boolean {
  if (!slots.activeRide) return true;
  if (slots.activeRide.rideMode === 'shared') return false;
  if (slots.activeRide.status !== RideStatus.STARTED) return false;
  return slots.nextRide === null;
}

export interface OfferThrottleInput {
  activeRide: Ride | null;
  nextRide: QueuedRide | null;
  incomingRide: Ride | null;
  lastOfferAtMs: number | null;
  lastAcceptedAtMs: number | null;
  lastDeclinedAtMs: number | null;
  nowMs?: number;
}

export interface OfferThrottleDecision {
  allowed: boolean;
  reason?:
    | 'incoming_active'
    | 'shared_in_progress'
    | 'solo_not_near_end'
    | 'queue_full'
    | 'min_gap_cooldown'
    | 'accept_cooldown';
  retryAfterMs: number;
}

export function evaluateOfferThrottle(input: OfferThrottleInput): OfferThrottleDecision {
  const nowMs = input.nowMs ?? Date.now();
  if (input.incomingRide) {
    return { allowed: false, reason: 'incoming_active', retryAfterMs: DISPATCH_THROTTLE_POLICY.MIN_GAP_BETWEEN_OFFERS_MS };
  }
  if (input.activeRide) {
    if (input.activeRide.rideMode === 'shared') {
      return { allowed: false, reason: 'shared_in_progress', retryAfterMs: 0 };
    }
    if (input.nextRide) {
      return { allowed: false, reason: 'queue_full', retryAfterMs: 0 };
    }
    if (input.activeRide.status !== RideStatus.STARTED) {
      return {
        allowed: false,
        reason: 'solo_not_near_end',
        retryAfterMs: DISPATCH_THROTTLE_POLICY.OFFER_COOLDOWN_AFTER_ACCEPT_MS,
      };
    }
  }

  let retryAfterMs = 0;
  let blockReason: OfferThrottleDecision['reason'] | undefined;

  if (input.lastAcceptedAtMs !== null) {
    const remaining = DISPATCH_THROTTLE_POLICY.OFFER_COOLDOWN_AFTER_ACCEPT_MS - (nowMs - input.lastAcceptedAtMs);
    if (remaining > 0) {
      retryAfterMs = Math.max(retryAfterMs, remaining);
      blockReason = 'accept_cooldown';
    }
  }

  const lastActivityMs = Math.max(
    input.lastOfferAtMs ?? -Infinity,
    input.lastDeclinedAtMs ?? -Infinity,
  );
  if (Number.isFinite(lastActivityMs)) {
    const remaining = DISPATCH_THROTTLE_POLICY.MIN_GAP_BETWEEN_OFFERS_MS - (nowMs - lastActivityMs);
    if (remaining > 0) {
      retryAfterMs = Math.max(retryAfterMs, remaining);
      blockReason = blockReason ?? 'min_gap_cooldown';
    }
  }

  if (blockReason) {
    return { allowed: false, reason: blockReason, retryAfterMs };
  }

  return { allowed: true, retryAfterMs: 0 };
}

export function canOfferSharedJoin(input: {
  activeRide: Ride | null;
  incomingRide: Ride | null;
  lastOfferAtMs: number | null;
  lastAcceptedAtMs: number | null;
  lastDeclinedAtMs: number | null;
  nowMs?: number;
}): boolean {
  const { activeRide, incomingRide } = input;
  if (!activeRide || activeRide.rideMode !== 'shared' || !activeRide.sharedRide) return false;
  if (incomingRide || activeRide.sharedRide.pendingJoinOffer) return false;
  if (!canAddSharedPassenger(activeRide.sharedRide, 1)) return false;

  const nowMs = input.nowMs ?? Date.now();
  if (
    input.lastAcceptedAtMs !== null &&
    nowMs - input.lastAcceptedAtMs < DISPATCH_THROTTLE_POLICY.OFFER_COOLDOWN_AFTER_ACCEPT_MS
  ) {
    return false;
  }
  const lastActivityMs = Math.max(
    input.lastOfferAtMs ?? -Infinity,
    input.lastDeclinedAtMs ?? -Infinity,
  );
  if (
    Number.isFinite(lastActivityMs) &&
    nowMs - lastActivityMs < DISPATCH_THROTTLE_POLICY.MIN_GAP_BETWEEN_OFFERS_MS
  ) {
    return false;
  }
  return true;
}

export function shouldAutoDeclineIncomingRequest(slots: RideSlotState): boolean {
  if (!slots.activeRide || !slots.nextRide) return false;
  return QUEUE_POLICY.secondIncomingWhileQueued === 'auto_decline';
}

export function acceptRequestIntoSlots(
  slots: RideSlotState,
  acceptedRide: Ride,
  nowMs: number = Date.now(),
): { slots: RideSlotState; targetSlot: 'active' | 'next' | 'rejected' } {
  const nowIso = new Date(nowMs).toISOString();
  if (!slots.activeRide) {
    return {
      targetSlot: 'active',
      slots: {
        activeRide: {
          ...acceptedRide,
          status: RideStatus.ACCEPTED,
          acceptedAt: acceptedRide.acceptedAt ?? nowIso,
        },
        nextRide: slots.nextRide,
      },
    };
  }
  if (!slots.nextRide) {
    const queued: QueuedRide = {
      ...acceptedRide,
      status: RideStatus.ACCEPTED,
      acceptedAt: acceptedRide.acceptedAt ?? nowIso,
      queueStatus: 'queued',
      queuedAt: nowIso,
      expiresAt: nowMs + QUEUE_POLICY.queuedRideTtlMs,
    };
    return {
      targetSlot: 'next',
      slots: {
        activeRide: slots.activeRide,
        nextRide: queued,
      },
    };
  }
  return {
    targetSlot: 'rejected',
    slots,
  };
}

export function resolvePostPaymentDecision(
  slots: RideSlotState,
  options?: {
    apiValid?: boolean;
    apiInvalidReason?: string;
    nowMs?: number;
    scheduledRides?: ScheduledRide[];
  },
): PostPaymentDecision {
  const { activeRide, nextRide } = slots;
  if (
    !activeRide ||
    activeRide.status !== RideStatus.COMPLETED ||
    activeRide.paymentStatus !== 'completed'
  ) {
    return { type: 'STAY_ON_PAYMENT' };
  }

  const nowMs = options?.nowMs ?? Date.now();
  if (nextRide) {
    const isExpired = Boolean(nextRide.expiresAt && nowMs > nextRide.expiresAt);
    const isInvalid =
      nextRide.queueStatus !== 'queued' || isExpired || options?.apiValid === false;
    if (isInvalid) {
      return {
        type: 'SKIP_CANCELLED_TO_HOME',
        reasonMessage:
          options?.apiInvalidReason ?? nextRide.cancelReason ?? 'Your next ride was cancelled.',
        destination: { root: 'Main', screen: 'HomeTab' },
      };
    }

    const { queueStatus: _qs, queuedAt: _qa, expiresAt: _ex, cancelReason: _cr, ...rideFields } =
      nextRide;
    const promotedRide: Ride = {
      ...rideFields,
      status: RideStatus.ACCEPTED,
      paymentStatus: 'pending',
    };
    return {
      type: 'PROMOTE_NEXT_RIDE',
      promotedRide,
      destination: { root: 'RideFlow', screen: 'NavigateToPickup' },
    };
  }

  if (options?.scheduledRides && options.scheduledRides.length > 0) {
    const dueScheduled = findDueScheduledRideForPostPayment(options.scheduledRides, nowMs);
    if (dueScheduled) {
      return {
        type: 'PROMPT_SCHEDULED_RIDE',
        scheduledRide: dueScheduled,
        destination: {
          root: 'Main',
          screen: 'ScheduledTab',
          params: {
            screen: 'ScheduledRideDetail',
            params: { rideId: dueScheduled.id, fromPostPayment: true },
          },
        },
      };
    }
  }

  return {
    type: 'GO_HOME',
    destination: { root: 'Main', screen: 'HomeTab' },
  };
}

export function promoteNextRideOnSettlement(
  slots: RideSlotState,
  promotedFromRideIds: string[],
  options?: {
    apiValid?: boolean;
    apiInvalidReason?: string;
    nowMs?: number;
    scheduledRides?: ScheduledRide[];
  },
): {
  changed: boolean;
  decision: PostPaymentDecision;
  nextSlots: RideSlotState;
  nextPromotedFromRideIds: string[];
} {
  const active = slots.activeRide;
  if (!active || promotedFromRideIds.includes(active.id)) {
    return {
      changed: false,
      decision: { type: 'STAY_ON_PAYMENT' },
      nextSlots: slots,
      nextPromotedFromRideIds: promotedFromRideIds,
    };
  }

  const decision = resolvePostPaymentDecision(slots, options);
  if (decision.type === 'STAY_ON_PAYMENT') {
    return {
      changed: false,
      decision,
      nextSlots: slots,
      nextPromotedFromRideIds: promotedFromRideIds,
    };
  }

  const nextIds = [...promotedFromRideIds, active.id];
  if (decision.type === 'PROMOTE_NEXT_RIDE') {
    return {
      changed: true,
      decision,
      nextSlots: { activeRide: decision.promotedRide, nextRide: null },
      nextPromotedFromRideIds: nextIds,
    };
  }

  return {
    changed: true,
    decision,
    nextSlots: { activeRide: null, nextRide: null },
    nextPromotedFromRideIds: nextIds,
  };
}

export function requiresGoOfflineCancelConfirm(slots: RideSlotState): boolean {
  return Boolean(slots.nextRide && slots.nextRide.queueStatus === 'queued');
}

// ============================================================================
// Shared Ride State Machine (Auto & Cab only)
// ============================================================================

export function getSharedSeatCapacity(vehicleType: VehicleType): 3 | 4 | 0 {
  if (!isVehicleEligibleForShared(vehicleType)) return 0;
  return SHARED_RIDE_POLICY.seatCapacityByVehicle[vehicleType];
}

export function getSharedOccupiedSeats(shared: SharedRide): number {
  return shared.passengers
    .filter((p) => p.status === 'WAITING' || p.status === 'PICKED')
    .reduce((sum, p) => sum + Math.max(1, p.seats), 0);
}

export function canAddSharedPassenger(
  shared: SharedRide,
  seatsNeeded: number,
  vehicleType?: VehicleType,
): boolean {
  const effectiveVehicle = vehicleType ?? shared.vehicleType;
  if (!isVehicleEligibleForShared(effectiveVehicle)) return false;
  if (seatsNeeded <= 0) return false;
  const cap = SHARED_RIDE_POLICY.seatCapacityByVehicle[effectiveVehicle];
  return getSharedOccupiedSeats(shared) + seatsNeeded <= cap;
}

export function unpaidSharedDrops(shared: SharedRide) {
  return shared.passengers.filter(p => p.status === 'DROPPED' && p.paymentStatus !== 'completed');
}

export function currentDropGroup(shared: SharedRide) {
  const next = getNextPendingSharedStop(shared);
  if (next?.type !== 'drop') return [];
  return shared.stops.filter(stop =>
    stop.type === 'drop' && !stop.completed && !stop.cancelled &&
    stop.latitude === next.latitude && stop.longitude === next.longitude &&
    shared.passengers.some(p => p.id === stop.passengerId && p.status === 'PICKED')
  );
}

export function getNextPendingSharedStop(shared: SharedRide): SharedStop | null {
  if (unpaidSharedDrops(shared).length) return null;
  for (const stop of shared.stops) {
    if (stop.completed || stop.cancelled) continue;
    const pax = shared.passengers.find((p) => p.id === stop.passengerId);
    if (!pax || pax.status === 'CANCELLED' || pax.status === 'NO_SHOW') continue;
    if (stop.type === 'drop' && pax.status === 'WAITING') {
      // Cannot drop a passenger who hasn't been picked up yet
      continue;
    }
    return stop;
  }
  return null;
}

export function getSharedPassengerById(
  shared: SharedRide,
  passengerId: string,
): SharedPassenger | undefined {
  return shared.passengers.find((p) => p.id === passengerId);
}

function recalculateSharedTotals(shared: SharedRide): SharedRide {
  const activeOrDropped = shared.passengers.filter(
    (p) => p.status !== 'CANCELLED' && p.status !== 'NO_SHOW',
  );
  const seatsFilled = shared.passengers
    .filter((p) => p.status === 'WAITING' || p.status === 'PICKED')
    .reduce((s, p) => s + p.seats, 0);
  const totalFarePaise = activeOrDropped.reduce((s, p) => s + p.fareSplitPaise, 0);
  const commissionPaise = activeOrDropped.reduce((s, p) => s + p.commissionPaise, 0);
  const baseNet = activeOrDropped.reduce((s, p) => s + p.netPaise, 0);
  const bonus =
    activeOrDropped.length > 1
      ? Math.min(
          shared.sharedBonusPaise,
          (activeOrDropped.length - 1) * SHARED_RIDE_POLICY.sharedDriverBonusPerExtraPassengerPaise,
        )
      : 0;

  return {
    ...shared,
    seatsFilled,
    perPassengerFarePaise: activeOrDropped.map((p) => p.fareSplitPaise),
    totalFarePaise,
    commissionPaise,
    sharedBonusPaise: bonus,
    driverNetPaise: baseNet + bonus,
  };
}

export function verifySharedPassengerOtp(
  shared: SharedRide,
  passengerId: string,
  otpInput: string,
  demoOtp?: string,
  nowIso: string = new Date().toISOString(),
): { ok: boolean; shared: SharedRide } {
  const pax = shared.passengers.find((p) => p.id === passengerId);
  const cleaned = otpInput.trim();
  if (!pax || pax.status !== 'WAITING') {
    return { ok: false, shared };
  }
  const matches = cleaned === pax.otp || (demoOtp !== undefined && cleaned === demoOtp);
  if (!matches) {
    return { ok: false, shared };
  }
  return { ok: true, shared: markSharedPassengerPicked(shared, passengerId, nowIso) };
}

export function markSharedPassengerPicked(
  shared: SharedRide,
  passengerId: string,
  nowIso: string = new Date().toISOString(),
): SharedRide {
  const pax = shared.passengers.find((p) => p.id === passengerId);
  if (!pax || pax.status !== 'WAITING') return shared;

  const passengers = shared.passengers.map((p) =>
    p.id === passengerId ? { ...p, status: 'PICKED' as const, pickedAt: p.pickedAt ?? nowIso } : p,
  );
  const stops = shared.stops.map((st) =>
    st.passengerId === passengerId && st.type === 'pickup' ? { ...st, completed: true } : st,
  );
  return recalculateSharedTotals({ ...shared, passengers, stops });
}

export function markSharedPassengerDropped(
  shared: SharedRide,
  passengerId: string,
  nowIso: string = new Date().toISOString(),
): SharedRide {
  const pax = shared.passengers.find((p) => p.id === passengerId);
  if (!pax || pax.status !== 'PICKED') return shared;

  const passengers = shared.passengers.map((p) =>
    p.id === passengerId ? { ...p, status: 'DROPPED' as const, droppedAt: p.droppedAt ?? nowIso } : p,
  );
  const stops = shared.stops.map((st) =>
    st.passengerId === passengerId && st.type === 'drop' ? { ...st, completed: true } : st,
  );
  return recalculateSharedTotals({ ...shared, passengers, stops });
}

export function cancelSharedPassenger(
  shared: SharedRide,
  passengerId: string,
  status: 'NO_SHOW' | 'CANCELLED',
  reason?: string,
  nowIso: string = new Date().toISOString(),
): SharedRide {
  const pax = shared.passengers.find((p) => p.id === passengerId);
  if (!pax || pax.status === 'DROPPED' || pax.status === 'CANCELLED' || pax.status === 'NO_SHOW') {
    return shared;
  }

  const passengers = shared.passengers.map((p) =>
    p.id === passengerId
      ? {
          ...p,
          status,
          cancelledAt: nowIso,
          cancellationReason: reason ?? (status === 'NO_SHOW' ? 'Passenger no-show' : 'Cancelled'),
        }
      : p,
  );
  const stops = shared.stops.map((st) =>
    st.passengerId === passengerId && !st.completed ? { ...st, cancelled: true } : st,
  );
  return recalculateSharedTotals({ ...shared, passengers, stops });
}

export function acceptSharedJoinOffer(
  shared: SharedRide,
  offer: SharedJoinOffer,
): { accepted: boolean; reason?: string; shared: SharedRide } {
  if (!canAddSharedPassenger(shared, offer.passenger.seats)) {
    return { accepted: false, reason: 'CAPACITY_FULL', shared };
  }
  if (shared.passengers.some((p) => p.id === offer.passenger.id)) {
    return { accepted: false, reason: 'ALREADY_JOINED', shared };
  }

  const newPassenger: SharedPassenger = {
    ...offer.passenger,
    status: 'WAITING',
    paymentStatus: 'pending',
  };

  const pickupStop: SharedStop = {
    id: `stop_p_${newPassenger.id}`,
    type: 'pickup',
    passengerId: newPassenger.id,
    passengerName: newPassenger.name,
    address: newPassenger.pickup.address,
    latitude: newPassenger.pickup.latitude,
    longitude: newPassenger.pickup.longitude,
    etaMinutes: Math.max(2, offer.detourMinutes),
    completed: false,
  };
  const dropStop: SharedStop = {
    id: `stop_d_${newPassenger.id}`,
    type: 'drop',
    passengerId: newPassenger.id,
    passengerName: newPassenger.name,
    address: newPassenger.drop.address,
    latitude: newPassenger.drop.latitude,
    longitude: newPassenger.drop.longitude,
    etaMinutes: Math.max(6, offer.detourMinutes + 8),
    completed: false,
  };

  // Insert new pickup before the first pending drop so pickups happen sensibly en-route.
  const firstPendingDropIdx = shared.stops.findIndex(
    (s) => !s.completed && !s.cancelled && s.type === 'drop',
  );
  const nextStops = [...shared.stops];
  if (firstPendingDropIdx >= 0) {
    nextStops.splice(firstPendingDropIdx, 0, pickupStop);
  } else {
    nextStops.push(pickupStop);
  }
  nextStops.push(dropStop);

  const updated = recalculateSharedTotals({
    ...shared,
    passengers: [...shared.passengers, newPassenger],
    stops: nextStops,
    sharedBonusPaise:
      shared.sharedBonusPaise + SHARED_RIDE_POLICY.sharedDriverBonusPerExtraPassengerPaise,
    pendingJoinOffer: null,
  });

  return { accepted: true, shared: updated };
}

export function declineSharedJoinOffer(shared: SharedRide): SharedRide {
  return { ...shared, pendingJoinOffer: null };
}

export function isSharedRideAllCompleted(shared: SharedRide): boolean {
  const nonCancelled = shared.passengers.filter(
    (p) => p.status !== 'CANCELLED' && p.status !== 'NO_SHOW',
  );
  if (nonCancelled.length === 0) return false;
  return nonCancelled.every((p) => p.status === 'DROPPED');
}

export function hasAnyActiveSharedPassenger(shared: SharedRide): boolean {
  return shared.passengers.some((p) => p.status === 'WAITING' || p.status === 'PICKED');
}

export function setSharedPassengerPayment(
  shared: SharedRide,
  passengerId: string,
  method: PaymentMethod,
  status: PaymentStatus = 'completed',
  nowIso: string = new Date().toISOString(),
): SharedRide {
  const passengers = shared.passengers.map((p) =>
    p.id === passengerId
      ? {
          ...p,
          paymentMethod: method,
          paymentStatus: status,
          paidAt: status === 'completed' ? p.paidAt ?? nowIso : undefined,
        }
      : p,
  );
  return { ...shared, passengers };
}

export function getSharedPaymentProgress(shared: SharedRide): {
  paidCount: number;
  totalCount: number;
} {
  const payable = shared.passengers.filter(
    (p) => p.status !== 'CANCELLED' && p.status !== 'NO_SHOW',
  );
  const paidCount = payable.filter((p) => p.paymentStatus === 'completed').length;
  return { paidCount, totalCount: payable.length };
}

export function areAllSharedPaymentsCompleted(shared: SharedRide): boolean {
  const payable = shared.passengers.filter(
    (p) => p.status !== 'CANCELLED' && p.status !== 'NO_SHOW',
  );
  return payable.length > 0 && payable.every((p) => p.paymentStatus === 'completed');
}

export function syncRideFromSharedRide(ride: Ride, shared: SharedRide): Ride {
  const payable = shared.passengers.filter(
    (p) => p.status !== 'CANCELLED' && p.status !== 'NO_SHOW',
  );
  const grossRupees = Number((shared.totalFarePaise / 100).toFixed(2));
  const commRupees = Number((shared.commissionPaise / 100).toFixed(2));
  const netRupees = Number((shared.driverNetPaise / 100).toFixed(2));

  return {
    ...ride,
    rideMode: 'shared',
    sharedRide: shared,
    fare: grossRupees,
    paymentStatus: ride.paymentStatus,
    rider: payable[0]
      ? {
          ...ride.rider,
          id: payable[0].id,
          name: payable[0].name,
          rating: payable[0].rating,
        }
      : ride.rider,
    fareBreakdown: {
      ...ride.fareBreakdown,
      platformCommission: commRupees,
      netEarnings: netRupees,
      grossTotal: grossRupees,
      grossPaise: shared.totalFarePaise,
      commissionPaise: shared.commissionPaise,
      netPaise: shared.driverNetPaise,
    },
  };
}

export function canStartSharedRide(shared: SharedRide): boolean {
  // At least the first non-cancelled pickup passenger must be verified/PICKED before starting trip
  const anyPicked = shared.passengers.some((p) => p.status === 'PICKED' || p.status === 'DROPPED');
  return anyPicked;
}

export function buildSharedTripStopsCountLabel(shared: SharedRide): string {
  const activeStops = shared.stops.filter((s) => !s.cancelled);
  const doneStops = activeStops.filter((s) => s.completed).length;
  return `${doneStops}/${activeStops.length}`;
}

export function isSharedVehicleType(v?: VehicleType): v is SharedVehicleType {
  return isVehicleEligibleForShared(v);
}
