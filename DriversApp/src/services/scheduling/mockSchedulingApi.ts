import { isDemoMode, SCHEDULED_RIDE_POLICY } from '../../config/policy';
import { ScheduledRide, VehicleType } from '../../types';
import {
  buildScheduledFareBreakdown,
  canMarkScheduledArrived,
  isOfferExpired,
  isOfferInBroadcastWindow,
  isPriorityOffer,
  isWithinStartHeadingWindow,
  transitionScheduledRideStatus,
} from '../../utils/scheduledRideStateMachine';
import {
  AcceptScheduledRideInput,
  ReleaseScheduledRideInput,
  SchedulingApi,
} from './types';

function createDefaultMockOffers(nowMs: number, vehicleType: VehicleType = 'cab'): ScheduledRide[] {
  const pickup1 = new Date(nowMs + 38 * 60_000).toISOString();
  const pickup2 = new Date(nowMs + 14 * 60_000).toISOString();
  const pickup3 = new Date(nowMs + 42 * 60_000).toISOString();

  return [
    {
      id: 'sched_offer_airport_1',
      referenceId: 'SCH-8421',
      status: 'OFFERED',
      pickupAt: pickup1,
      pickup: {
        address: 'Rushikonda IT Park Gate 2, Visakhapatnam',
        latitude: 17.789,
        longitude: 83.379,
        landmark: 'Near APIIC Bus Stop',
      },
      drop: {
        address: 'Visakhapatnam Airport Terminal, Visakhapatnam',
        latitude: 17.7212,
        longitude: 83.2245,
      },
      distanceKm: 17.6,
      durationMinutes: 38,
      fareEstimatePaise: 85_000,
      fareBreakdown: buildScheduledFareBreakdown({
        fareEstimatePaise: 85_000,
        distanceKm: 17.6,
        durationMinutes: 38,
        paymentMethod: 'upi',
      }),
      bonusPaise: 5_000,
      paymentMethod: 'upi',
      passengerFirstName: 'Ananya',
      passengerNotes: '2 cabin bags, waiting near Gate 2 security desk',
      passengerPhone: '+91 9876501111',
      vehicleType,
      offeredAt: new Date(nowMs - 7 * 60_000).toISOString(),
      offerExpiresAt: new Date(nowMs + 28 * 60_000).toISOString(),
      priority: false,
      source: 'server_broadcast',
      verificationOtp: '4821',
      qrPayload: 'YELLA:SCHED:sched_offer_airport_1',
    },
    {
      id: 'sched_offer_prio_2',
      referenceId: 'SCH-8422',
      status: 'OFFERED',
      pickupAt: pickup2,
      pickup: {
        address: 'Siripuram Junction, Visakhapatnam',
        latitude: 17.726,
        longitude: 83.313,
        landmark: 'Opposite Siripuram Bus Stop',
      },
      drop: {
        address: 'Visakhapatnam Railway Station, Visakhapatnam',
        latitude: 17.7217,
        longitude: 83.2897,
      },
      distanceKm: 6.8,
      durationMinutes: 22,
      fareEstimatePaise: 32_000,
      fareBreakdown: buildScheduledFareBreakdown({
        fareEstimatePaise: 32_000,
        distanceKm: 6.8,
        durationMinutes: 22,
        paymentMethod: 'cash',
      }),
      bonusPaise: 4_000,
      paymentMethod: 'cash',
      passengerFirstName: 'Vikram',
      passengerNotes: 'Early train departure, please arrive on time',
      passengerPhone: '+91 9876502222',
      vehicleType,
      offeredAt: new Date(nowMs - 15 * 60_000).toISOString(),
      offerExpiresAt: new Date(nowMs + 4 * 60_000).toISOString(),
      priority: true,
      source: 'priority_dispatch',
      verificationOtp: '4821',
      qrPayload: 'YELLA:SCHED:sched_offer_prio_2',
    },
    {
      id: 'sched_offer_gachibowli_3',
      referenceId: 'SCH-8423',
      status: 'OFFERED',
      pickupAt: pickup3,
      pickup: {
        address: 'Madhurawada Junction, Visakhapatnam',
        latitude: 17.803,
        longitude: 83.36,
        landmark: 'Near Madhurawada Bus Stop',
      },
      drop: {
        address: 'MVP Colony Double Road, Visakhapatnam',
        latitude: 17.7425,
        longitude: 83.3332,
      },
      distanceKm: 8.9,
      durationMinutes: 30,
      fareEstimatePaise: 36_000,
      fareBreakdown: buildScheduledFareBreakdown({
        fareEstimatePaise: 36_000,
        distanceKm: 8.9,
        durationMinutes: 30,
        paymentMethod: 'upi',
      }),
      paymentMethod: 'upi',
      passengerFirstName: 'Meera',
      passengerPhone: '+91 9876503333',
      vehicleType,
      offeredAt: new Date(nowMs - 3 * 60_000).toISOString(),
      offerExpiresAt: new Date(nowMs + 32 * 60_000).toISOString(),
      priority: false,
      source: 'server_broadcast',
      verificationOtp: '4821',
      qrPayload: 'YELLA:SCHED:sched_offer_gachibowli_3',
    },
  ];
}

export interface MockSchedulingController extends SchedulingApi {
  seedRidesForTest: (rides: ScheduledRide[]) => void;
  markOfferTakenRemotely: (rideId: string) => void;
  setClockOffsetMs: (offsetMs: number) => void;
  advanceClockMinutes: (minutes: number) => void;
  resetMockState: () => void;
}

export function createMockSchedulingApi(options?: {
  nowProvider?: () => number;
  seedInitialDemoOffers?: boolean;
}): MockSchedulingController {
  let clockOffsetMs = 0;
  const nowProvider = options?.nowProvider ?? (() => Date.now() + clockOffsetMs);
  const ridesById = new Map<string, ScheduledRide>();
  const takenOfferIds = new Set<string>();
  const acceptByIdempotency = new Map<string, ScheduledRide>();
  const releaseByIdempotency = new Map<string, ScheduledRide>();
  let seededOnce = false;

  const ensureSeeded = (vehicleType: VehicleType = 'cab') => {
    if (seededOnce || !options?.seedInitialDemoOffers || !isDemoMode()) return;
    seededOnce = true;
    for (const r of createDefaultMockOffers(nowProvider(), vehicleType)) {
      ridesById.set(r.id, r);
    }
  };

  return {
    nowMs() {
      return nowProvider();
    },

    seedRidesForTest(rides: ScheduledRide[]) {
      seededOnce = true;
      ridesById.clear();
      takenOfferIds.clear();
      acceptByIdempotency.clear();
      releaseByIdempotency.clear();
      for (const r of rides) {
        ridesById.set(r.id, { ...r });
      }
    },

    markOfferTakenRemotely(rideId: string) {
      takenOfferIds.add(rideId);
    },

    setClockOffsetMs(offsetMs: number) {
      clockOffsetMs = offsetMs;
    },

    advanceClockMinutes(minutes: number) {
      clockOffsetMs += minutes * 60_000;
    },

    resetMockState() {
      clockOffsetMs = 0;
      seededOnce = false;
      ridesById.clear();
      takenOfferIds.clear();
      acceptByIdempotency.clear();
      releaseByIdempotency.clear();
    },

    async listOffers(input) {
      ensureSeeded(input?.vehicleType ?? 'cab');
      const now = nowProvider();
      const out: ScheduledRide[] = [];
      for (const [id, ride] of ridesById.entries()) {
        if (takenOfferIds.has(id)) continue;
        if (ride.status === 'OFFERED' && isOfferExpired(ride, now)) {
          const expired = transitionScheduledRideStatus(ride, 'EXPIRED', { nowMs: now });
          ridesById.set(id, expired);
          continue;
        }
        if (isOfferInBroadcastWindow(ride, now)) {
          out.push({
            ...ride,
            priority: isPriorityOffer(ride, now),
          });
        }
      }
      return out.sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt));
    },

    async getRide(rideId: string) {
      const ride = ridesById.get(rideId);
      if (!ride) return null;
      const now = nowProvider();
      if (ride.status === 'OFFERED' && isOfferExpired(ride, now)) {
        const expired = transitionScheduledRideStatus(ride, 'EXPIRED', { nowMs: now });
        ridesById.set(rideId, expired);
        return { ...expired };
      }
      return { ...ride, priority: isPriorityOffer(ride, now) };
    },

    async acceptRide(input: AcceptScheduledRideInput) {
      const existingIdem = acceptByIdempotency.get(input.idempotencyKey);
      if (existingIdem) {
        return { ...existingIdem };
      }
      if (takenOfferIds.has(input.rideId)) {
        throw new Error('OFFER_ALREADY_TAKEN');
      }
      const current = ridesById.get(input.rideId);
      if (!current) {
        throw new Error('RIDE_NOT_FOUND');
      }
      const now = nowProvider();
      if (current.status === 'CANCELLED_BY_RIDER') {
        throw new Error('OFFER_CANCELLED');
      }
      if (current.status === 'EXPIRED' || isOfferExpired(current, now)) {
        const expired =
          current.status === 'EXPIRED'
            ? current
            : transitionScheduledRideStatus(current, 'EXPIRED', { nowMs: now });
        ridesById.set(current.id, expired);
        throw new Error('OFFER_EXPIRED');
      }
      if (current.status !== 'OFFERED') {
        throw new Error('OFFER_ALREADY_TAKEN');
      }
      const accepted = transitionScheduledRideStatus(current, 'ACCEPTED', { nowMs: now });
      ridesById.set(current.id, accepted);
      acceptByIdempotency.set(input.idempotencyKey, accepted);
      return { ...accepted };
    },

    async releaseRide(input: ReleaseScheduledRideInput) {
      const existingIdem = releaseByIdempotency.get(input.idempotencyKey);
      if (existingIdem) {
        return { ...existingIdem };
      }
      const current = ridesById.get(input.rideId);
      if (!current) {
        throw new Error('RIDE_NOT_FOUND');
      }
      if (current.status === 'STARTED') {
        throw new Error('CANNOT_RELEASE_STARTED_RIDE');
      }
      if (current.status === 'RELEASED') {
        releaseByIdempotency.set(input.idempotencyKey, current);
        return { ...current };
      }
      const now = nowProvider();
      const released = transitionScheduledRideStatus(current, 'RELEASED', {
        nowMs: now,
        reason: input.note?.trim() ? `${input.reason}: ${input.note.trim()}` : input.reason,
      });
      ridesById.set(current.id, released);
      releaseByIdempotency.set(input.idempotencyKey, released);
      return { ...released };
    },

    async startHeading(input) {
      const current = ridesById.get(input.rideId);
      if (!current) {
        throw new Error('RIDE_NOT_FOUND');
      }
      const now = nowProvider();
      if (current.status === 'EN_ROUTE') {
        return { ...current };
      }
      if (!isWithinStartHeadingWindow(current, now)) {
        throw new Error(
          `START_HEADING_TOO_EARLY:${SCHEDULED_RIDE_POLICY.startHeadingWindowMinutes}`,
        );
      }
      const enRoute = transitionScheduledRideStatus(current, 'EN_ROUTE', { nowMs: now });
      ridesById.set(current.id, enRoute);
      return { ...enRoute };
    },

    async markArrived(input) {
      const current = ridesById.get(input.rideId);
      if (!current) {
        throw new Error('RIDE_NOT_FOUND');
      }
      const now = nowProvider();
      const check = canMarkScheduledArrived(current.pickupAt, now);
      if (!check.allowed) {
        throw new Error(`ARRIVED_TOO_EARLY:${check.minutesRemaining}`);
      }
      if (current.status === 'ARRIVED') {
        return { ...current };
      }
      const arrived = transitionScheduledRideStatus(current, 'ARRIVED', { nowMs: now });
      ridesById.set(current.id, arrived);
      return { ...arrived };
    },

    async completeRide(input) {
      const current = ridesById.get(input.rideId);
      if (!current) {
        throw new Error('RIDE_NOT_FOUND');
      }
      if (current.status === 'COMPLETED') {
        return { ...current };
      }
      const now = nowProvider();
      const completed = transitionScheduledRideStatus(current, 'COMPLETED', {
        nowMs: now,
        finalFarePaise: input.finalFarePaise ?? current.fareEstimatePaise,
      });
      ridesById.set(current.id, completed);
      return { ...completed };
    },
  };
}
