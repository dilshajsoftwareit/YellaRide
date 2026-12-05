import { QUEUE_POLICY } from '../config/policy';
import { QueuedRide, Ride, RideStatus, ScheduledRide } from '../types';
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
  return slots.nextRide === null;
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
