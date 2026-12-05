import {
  ScheduledReleaseReason,
  ScheduledRide,
  VehicleType,
} from '../../types';

export type ScheduledPushEventType =
  | 'offer_created'
  | 'offer_expired'
  | 'ride_assigned'
  | 'ride_reassigned'
  | 'ride_cancelled'
  | 'ride_time_changed'
  | 'priority_escalated'
  | 'incentive_changed';

export type ScheduledServerEvent =
  | { type: 'offer_created'; ride: ScheduledRide }
  | { type: 'offer_expired'; rideId: string }
  | { type: 'ride_assigned'; rideId: string; driverId: string }
  | { type: 'ride_reassigned'; rideId: string; reason: string }
  | { type: 'ride_cancelled'; rideId: string; reason: string }
  | { type: 'ride_time_changed'; rideId: string; newPickupAt: string }
  | { type: 'priority_escalated'; rideId: string; priority: boolean }
  | { type: 'incentive_changed'; rideId: string; bonusPaise: number };

export interface AcceptScheduledRideInput {
  rideId: string;
  driverId: string;
  idempotencyKey: string;
}

export interface ReleaseScheduledRideInput {
  rideId: string;
  driverId: string;
  reason: ScheduledReleaseReason;
  note?: string;
  idempotencyKey: string;
}

export interface SchedulingApi {
  listOffers: (input?: { driverId?: string; vehicleType?: VehicleType }) => Promise<ScheduledRide[]>;
  getRide: (rideId: string) => Promise<ScheduledRide | null>;
  acceptRide: (input: AcceptScheduledRideInput) => Promise<ScheduledRide>;
  releaseRide: (input: ReleaseScheduledRideInput) => Promise<ScheduledRide>;
  startHeading: (input: { rideId: string; driverId: string }) => Promise<ScheduledRide>;
  markArrived: (input: { rideId: string; driverId: string }) => Promise<ScheduledRide>;
  completeRide: (input: {
    rideId: string;
    driverId: string;
    finalFarePaise?: number;
  }) => Promise<ScheduledRide>;
  nowMs: () => number;
}
