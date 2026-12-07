import * as Haptics from 'expo-haptics';

import { COMMISSION_POLICY } from '../config/policy';
import { notificationService } from '../services/notifications/notificationService';
import { Ride } from '../types';
import { formatINR } from './format';

export interface RideRequestDisplaySummary {
  pickupDistanceKm: number;
  tripDistanceKm: number;
  grossFareRupees: number;
  estimatedNetRupees: number;
  commissionRupees: number;
  pickupAddress: string;
  destinationAddress: string;
}

export function computeRideRequestSummary(ride: Ride): RideRequestDisplaySummary {
  const pickupDistanceKm = Number(Math.max(0.3, ride.etaMinutes * 0.45).toFixed(1));
  const isShared = ride.rideMode === 'shared' && Boolean(ride.sharedRide);
  const grossFareRupees = isShared && ride.sharedRide
    ? Math.round(ride.sharedRide.totalFarePaise / 100)
    : Math.round(ride.fareBreakdown.grossTotal ?? ride.fare);
  const commissionRupees = isShared && ride.sharedRide
    ? Math.round(ride.sharedRide.commissionPaise / 100)
    : Math.round(
        ride.fareBreakdown.platformCommission ??
          grossFareRupees * COMMISSION_POLICY.commissionRate,
      );
  const estimatedNetRupees = isShared && ride.sharedRide
    ? Math.max(0, Math.round(ride.sharedRide.driverNetPaise / 100))
    : Math.max(
        0,
        Math.round(ride.fareBreakdown.netEarnings ?? grossFareRupees - commissionRupees),
      );

  return {
    pickupDistanceKm,
    tripDistanceKm: ride.distanceKm,
    grossFareRupees,
    estimatedNetRupees,
    commissionRupees,
    pickupAddress: ride.pickup.address,
    destinationAddress: ride.drop.address,
  };
}

export async function triggerRideAlertCue(options: {
  ride: Ride;
  notificationsEnabled: boolean;
  muted?: boolean;
}): Promise<void> {
  if (!options.muted) {
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Safe fallback when haptics are unavailable
    }
  }
  if (!options.notificationsEnabled || options.muted) {
    return;
  }
  const summary = computeRideRequestSummary(options.ride);
  // Uses local notification sound which automatically honors the OS ringer/silent switch.
  await notificationService.notifyLocal(
    'New Ride Request',
    `Est. ${formatINR(summary.estimatedNetRupees)} net • ${summary.pickupDistanceKm} km to pickup`,
  );
}
