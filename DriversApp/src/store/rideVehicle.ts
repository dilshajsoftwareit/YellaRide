import type { AppStore } from './types';
import type { Ride, VehicleType } from '../types';
import { isVehicleEligibleForShared } from '../utils/fare';

type VehicleState = Pick<AppStore, 'driver' | 'kycVehicle' | 'kycDrafts' | 'kycProfile'>;

export function rideVehicleType(state: VehicleState): VehicleType | undefined {
  const { driver, kycVehicle, kycDrafts, kycProfile } = state;
  if (!driver) return undefined;
  const ownVehicle = kycVehicle?.driver_id === driver.id ? kycVehicle : undefined;
  // Manual onboarding can finish before the driver's cached profile refreshes.
  if (
    ownVehicle &&
    kycDrafts.manualKyc?.submittedAt &&
    kycProfile.overall_status === 'APPROVED' &&
    !kycProfile.vehicle_change_pending
  )
    return ownVehicle.type;
  return (
    driver.vehicle?.type ?? (!kycProfile.vehicle_change_pending ? ownVehicle?.type : undefined)
  );
}

export function sharedEligible(state: VehicleState) {
  return isVehicleEligibleForShared(rideVehicleType(state));
}

export function acceptsOffer(
  state: VehicleState & Pick<AppStore, 'acceptSharedRides'>,
  ride: Ride,
) {
  if (ride.rideMode !== 'shared') return true;
  const type = rideVehicleType(state);
  return (
    state.acceptSharedRides &&
    isVehicleEligibleForShared(type) &&
    ride.sharedRide?.vehicleType === type
  );
}
