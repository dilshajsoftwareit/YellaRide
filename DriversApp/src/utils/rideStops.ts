import { getNextPendingSharedStop, unpaidSharedDrops } from './rideStateMachine';
import { Ride, RideStatus, RideStop } from '../types';

/** Backend sends the ordered intermediate stops in visit order. */
export function validRideStops(value: unknown): value is RideStop[] {
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  let pendingSeen = false;
  for (const stop of value) {
    if (!stop || typeof stop.id !== 'string' || !stop.id.trim() || seen.has(stop.id) ||
        typeof stop.address !== 'string' || !stop.address.trim() ||
        !Number.isFinite(stop.latitude) || Math.abs(stop.latitude) > 90 ||
        !Number.isFinite(stop.longitude) || Math.abs(stop.longitude) > 180 ||
        (stop.completedAt !== undefined && (typeof stop.completedAt !== 'string' || !Number.isFinite(Date.parse(stop.completedAt))))) return false;
    if (!stop.completedAt) pendingSeen = true;
    else if (pendingSeen) return false;
    seen.add(stop.id);
  }
  return true;
}

export const getRideStops = (ride?: Ride | null): RideStop[] =>
  ride?.rideMode !== 'shared' && validRideStops(ride?.stops) ? ride.stops : [];

export const getNextRideStop = (ride?: Ride | null) =>
  getRideStops(ride).find(stop => !stop.completedAt);

function navigationStop(ride: Ride) {
  if (ride.rideMode !== 'shared' || !ride.sharedRide) return getNextRideStop(ride);
  const shared = ride.sharedRide;
  const due = unpaidSharedDrops(shared)[0];
  return due
    ? shared.stops.find(stop => stop.type === 'drop' && stop.passengerId === due.id)
    : getNextPendingSharedStop(shared) ?? [...shared.stops].reverse().find(stop => stop.completed && !stop.cancelled);
}

export function rideNavigationDestination(ride?: Ride | null) {
  if (!ride) return undefined;
  if (ride.status === RideStatus.STARTED) return navigationStop(ride) ?? ride.drop;
  return ride.status === RideStatus.COMPLETED ? ride.drop : ride.pickup;
}

export function rideRouteLegKey(ride?: Ride | null) {
  if (!ride) return '';
  const stop = ride.status === RideStatus.STARTED ? navigationStop(ride) : undefined;
  return ride.id + ride.status + (stop ? ':' + stop.id + ':' + stop.latitude + ':' + stop.longitude : '');
}

/** Trust only newer complete route snapshots for the matching unfinished solo ride. */
export function applyRideStopUpdate(ride: Ride, update: Partial<Ride> & { id: string }): Ride {
  if (ride.id !== update.id || ride.rideMode === 'shared' ||
      ride.status === RideStatus.COMPLETED || ride.status === RideStatus.CANCELLED ||
      !Number.isSafeInteger(update.routeRevision) || update.routeRevision! < 0 || update.routeRevision! <= (ride.routeRevision ?? -1) ||
      !validRideStops(update.stops)) return ride;
  // A route amendment cannot erase or reorder already visited locations.
  const completed = getRideStops(ride).filter(stop => stop.completedAt);
  if (completed.some((stop, i) => update.stops![i]?.id !== stop.id ||
      update.stops![i]?.completedAt !== stop.completedAt)) return ride;
  return {
    ...ride,
    stops: update.stops,
    routeRevision: update.routeRevision,
    ...(typeof update.distanceKm === 'number' && Number.isFinite(update.distanceKm) && update.distanceKm >= 0 ? { distanceKm: update.distanceKm } : {}),
    ...(typeof update.etaMinutes === 'number' && Number.isFinite(update.etaMinutes) && update.etaMinutes >= 0 ? { etaMinutes: update.etaMinutes } : {}),
    ...(typeof update.fare === 'number' && Number.isFinite(update.fare) && update.fare >= 0 &&
        update.fareBreakdown && ['baseFare','distanceFare','timeFare','surgeAmount','tipAmount','platformCommission','netEarnings','grossTotal'].every(
          name => typeof update.fareBreakdown![name as keyof typeof update.fareBreakdown] === 'number' &&
            Number.isFinite(update.fareBreakdown![name as keyof typeof update.fareBreakdown])) ?
      { fare: update.fare, fareBreakdown: update.fareBreakdown } : {}),
    // Never change payment status or method when a route amendment arrives.
  };
}

/** A lagging lifecycle response must not discard a newer route snapshot. */
export function preserveRideStops(response: Ride, latest?: Ride | null): Ride {
  if (!latest || latest.id !== response.id || latest.rideMode === 'shared' || response.rideMode === 'shared') return response;
  if (validRideStops(latest.stops) &&
      (!validRideStops(response.stops) || (latest.routeRevision ?? 0) > (response.routeRevision ?? 0))) {
    return { ...response, stops: latest.stops, routeRevision: latest.routeRevision };
  }
  return response;
}
