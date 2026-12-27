import type { RideRequest, StopVisit } from '../types/ride';
import { vehicles, type Vehicle } from '../data/vehicles';
import { distanceKm, type Coord } from '../utils/distance';

export type FareOption = Vehicle & { fare: number; dropTime: string };

function formatTime(date: Date): string {
  let hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes < 10 ? '0' : ''}${minutes} ${suffix}`;
}

// Mock fare estimate. Later this will call the Java API (POST /fares/estimate).
export async function getFares(from: Coord, to: Coord, stops: Coord[] = []) {
  await new Promise((resolve) => setTimeout(resolve, 600));

  const km = routeKm(from, to, stops);
  const travelMin = Math.max(5, Math.round((km / 25) * 60));
  const now = Date.now();

  const options: FareOption[] = vehicles.map((v) => {
    const drop = new Date(now + (v.etaMin + travelMin) * 60000);
    return {
      ...v,
      fare: Math.round(v.base + v.perKm * km),
      dropTime: formatTime(drop),
    };
  });

  return { km: Math.round(km * 10) / 10, travelMin, options };
}

export function routeKm(from: Coord, to: Coord, stops: Coord[] = []) {
  const route = [from, ...stops, to];
  const distance = route.slice(1).reduce((total, point, index) =>
    total + distanceKm(route[index], point), 0);
  return Math.max(1, distance * 1.3);
}

export const FREE_STOP_MS = 5 * 60_000;
export const STOP_RATE = 1;

// Without a live clock, only settled visits contribute to a final fare.
export function stopCharge(visit: StopVisit, now?: number) {
  const end = visit.resumedAt ?? now;
  if (end === undefined) return 0;
  return Math.max(0, Math.ceil((end - visit.arrivedAt - FREE_STOP_MS) / 60_000)) * STOP_RATE;
}

export function rideFare(ride: RideRequest, tip = 0, now?: number) {
  const pickupWait = ride.waiting?.charge ?? 0;
  const stopCharges = (ride.stopTiming?.visits ?? []).map(visit => stopCharge(visit, now));
  const stopWait = stopCharges.reduce((sum, charge) => sum + charge, 0);
  return { pickupWait, stopWait, stopCharges, total: ride.vehicle.fare + pickupWait + stopWait + tip };
}
