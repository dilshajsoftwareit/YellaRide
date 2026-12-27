import type { RootStackParamList } from '../navigation/types';
import type { StopTiming } from '../types/ride';
import { accountStorage } from './storageService';
import { FREE_STOP_MS, stopCharge } from './fares';
import { notify } from './notifications';
import { setStopReminder } from './reminders';

type Trip = RootStackParamList['LiveTracking'];
export type StopEvent = { rideId: string; index: number; kind: 'arrived' | 'resumed'; at: number };
const ACTIVE = 'activeStopTrip';
export const DEMO_TRAVEL_MS = 40_000;

// The animated car can reach a waypoint, but that never creates a billable event.
export function tripPosition(timing: StopTiming, count: number, now: number) {
  const { visits, startedAt } = timing;
  const last = visits[visits.length - 1];
  const waiting = last && last.resumedAt === undefined ? last : undefined;
  const index = visits.length - (waiting ? 1 : 0);
  const legMs = DEMO_TRAVEL_MS / (count + 1);
  const fraction = waiting ? 1 : Math.max(0, Math.min(1, (now - (last?.resumedAt ?? startedAt)) / legMs));
  return { index, waiting, fraction, progress: (index + fraction) / (count + 1) };
}

export function applyStopEvent(trip: Trip, event: StopEvent): Trip {
  const timing = trip.ride.stopTiming;
  const count = trip.ride.stops?.length ?? 0;
  if (!timing || trip.rideId !== event.rideId || !Number.isSafeInteger(event.at)) return trip;
  const { visits } = timing;
  const { index, waiting } = tripPosition(timing, count, event.at);
  if (index !== event.index || index >= count) return trip;
  const next = visits.slice();
  if (event.kind === 'arrived') {
    if (waiting || event.at < (visits[index - 1]?.resumedAt ?? timing.startedAt)) return trip;
    next.push({ arrivedAt: event.at });
  } else {
    if (!waiting || event.at < waiting.arrivedAt) return trip;
    next[index] = { ...waiting, resumedAt: event.at };
  }
  return { ...trip, ride: { ...trip.ride, stopTiming: { ...timing, visits: next } } };
}

// Serialize lifecycle writes so rapid taps and retried events see the latest visit.
let pending = Promise.resolve();
function enqueue<T>(job: () => Promise<T>) {
  const result = pending.then(job);
  pending = result.then(() => undefined, () => undefined);
  return result;
}

export async function activeStopTrip(): Promise<Trip | null> {
  const raw = await accountStorage.getItem(ACTIVE);
  if (!raw) return null;
  const trip = JSON.parse(raw) as Trip;
  const timing = trip?.ride?.stopTiming;
  const count = trip?.ride?.stops?.length;
  if (!trip?.rideId || !trip.driver || !count || !timing || !Array.isArray(timing.visits) ||
      timing.visits.length > count || !Number.isSafeInteger(timing.startedAt)) {
    throw new Error('Invalid stored stop trip');
  }
  // Never restore overlapping or incomplete past visits as a billable wait.
  let previousEnd: number | undefined = timing.startedAt;
  for (const visit of timing.visits) {
    if (previousEnd === undefined || !Number.isSafeInteger(visit.arrivedAt) || visit.arrivedAt < previousEnd ||
        (visit.resumedAt !== undefined && (!Number.isSafeInteger(visit.resumedAt) || visit.resumedAt < visit.arrivedAt))) {
      throw new Error('Invalid stored stop timestamps');
    }
    previousEnd = visit.resumedAt;
  }
  return trip;
}

async function persist(trip: Trip) {
  // The pickup code is no longer needed once the trip has started.
  await accountStorage.setItem(ACTIVE, JSON.stringify({ ...trip, driver: { ...trip.driver, otp: '' } }));
}

export function startStopTrip(trip: Trip) {
  return enqueue(async () => {
    if (!trip.ride.stops?.length) return trip;
    const current = await activeStopTrip();
    if (current) {
      if (current.rideId !== trip.rideId) throw new Error('Another trip is active');
      return current;
    }
    const started = { ...trip, ride: { ...trip.ride, stopTiming: { startedAt: Date.now(), visits: [] } } };
    await persist(started);
    return started;
  });
}

export function waitingNotice(rideId: string, index: number) {
  return {
    key: 'stop-wait:' + rideId + ':' + index,
    title: 'Free waiting ended at stop ' + (index + 1),
    body: 'Extra waiting costs \u20B91 per started minute until the ride resumes.',
    target: { type: 'none' as const },
  };
}

export function recordStopEvent(event: StopEvent) {
  return enqueue(async () => {
    const current = await activeStopTrip();
    if (!current || current.rideId !== event.rideId) throw new Error('Trip is no longer active');
    const next = applyStopEvent(current, event);
    if (next === current) return current;
    await persist(next);
    const notice = waitingNotice(event.rideId, event.index);
    const visit = next.ride.stopTiming!.visits[event.index];
    await setStopReminder(notice, event.kind === 'arrived' ? event.at + FREE_STOP_MS + 1 : undefined);
    if (stopCharge(visit) > 0) void notify(notice);
    return next;
  });
}

export function clearStopTrip(rideId: string) {
  return enqueue(async () => {
    const trip = await activeStopTrip();
    if (!trip || trip.rideId !== rideId) return;
    await accountStorage.removeItem(ACTIVE);
    const visits = trip.ride.stopTiming!.visits;
    if (visits.length && visits[visits.length - 1].resumedAt === undefined) {
      await setStopReminder(waitingNotice(rideId, visits.length - 1));
    }
  });
}
