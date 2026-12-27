import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { vehicles } from '../data/vehicles';
import { allPlaces } from '../data/places';
import { FREE_STOP_MS, rideFare, stopCharge } from './fares';
import { activeStopTrip, clearStopTrip, recordStopEvent, startStopTrip, tripPosition } from './stopWaiting';
import { getHistoryItem, recordRide } from './history';
import { getBalance, payFromWallet } from './wallet';
import { cancelRide } from './rides';
import { setStopReminder } from './reminders';

const db = vi.hoisted(() => new Map<string, string>());
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {
  getItem: async (key: string) => db.get(key) ?? null,
  setItem: async (key: string, value: string) => { db.set(key, value); },
  removeItem: async (key: string) => { db.delete(key); },
} }));
vi.mock('expo-location', () => ({ reverseGeocodeAsync: async () => [] }));
vi.mock('./reminders', () => ({ setStopReminder: vi.fn() }));
vi.mock('./notifications', () => ({ notify: vi.fn() }));
vi.mock('./rewards', () => ({
  queueCompletedRide: async () => {},
  rewardWallet: async () => ({ balance: 0, transactions: [] }),
}));

const trip = {
  rideId: 'ride-1',
  ride: {
    pickup: allPlaces[0], destination: allPlaces[3], stops: [allPlaces[1], allPlaces[2], allPlaces[1]],
    vehicle: { ...vehicles[2], fare: 200, dropTime: '12:15 pm' },
    womenPriority: false, extraLuggage: false, paymentMethod: 'Wallet',
    waiting: { charge: 2, seconds: 300 },
  },
  driver: {
    id: 'd1', name: 'Driver', plate: 'demo', rating: 5, vehicleModel: 'Auto', phoneMasked: '',
    start: allPlaces[0], etaMin: 1, trips: 1, otp: '1234',
  },
};

beforeEach(() => {
  db.clear();
  db.set('userPhone', 'first');
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(1000000);
});
afterEach(() => { vi.useRealTimers(); });

it.each([[0, 0], [5, 0], [6, 1], [10, 5], [15, 10], [20, 15]])(
  'charges %i minutes independently', (minutes, expected) => {
    expect(stopCharge({ arrivedAt: 100, resumedAt: 100 + minutes * 60000 })).toBe(expected);
  });

const event = (index: number, kind: 'arrived' | 'resumed', at: number) =>
  recordStopEvent({ rideId: trip.rideId, index, kind, at });

it('does not infer an arrival from animation, elapsed time or a pickup wait', async () => {
  const started = await startStopTrip(trip);
  const position = tripPosition(started.ride.stopTiming!, 3, 9000000);
  expect(position.waiting).toBeUndefined();
  expect(position.progress).toBe(0.25);
  expect(rideFare(started.ride, 0, 9000000)).toMatchObject({ stopWait: 0, total: 202 });
  expect(tripPosition({ startedAt: 0, visits: [] }, 0, 40000).progress).toBe(1);
});

it('restores an open wait, rounds partial minutes up and freezes charges on resume', async () => {
  await startStopTrip(trip);
  await Promise.all([event(0, 'arrived', 1010000), event(0, 'arrived', 1050000)]);
  vi.setSystemTime(1310001);
  const restored = await activeStopTrip();
  expect(restored?.driver.otp).toBe('');
  expect(await startStopTrip(trip)).toEqual(restored);
  const ride = restored!.ride;
  expect(rideFare(ride, 0, 1310000).stopWait).toBe(0);
  expect(rideFare(ride, 0, Date.now()).stopWait).toBe(1);
  expect(rideFare(ride, 0, 1370001).stopWait).toBe(2);
  expect(setStopReminder).toHaveBeenCalledTimes(1);
  expect(setStopReminder).toHaveBeenCalledWith(expect.anything(), 1010000 + FREE_STOP_MS + 1);
  await event(0, 'resumed', 1310001);
  const duplicate = await event(0, 'resumed', 2010000);
  expect(rideFare(duplicate.ride, 0, 3000000).stopCharges).toEqual([1]);
  expect(setStopReminder).toHaveBeenCalledTimes(2);
  db.set('userPhone', 'second');
  expect(await activeStopTrip()).toBeNull();
});

it('ignores out-of-order and stale events, with separate allowances even at repeated places', async () => {
  await startStopTrip(trip);
  await event(1, 'arrived', 1000001);
  await event(0, 'resumed', 1000002);
  await event(0, 'arrived', 1010000);
  await event(0, 'resumed', 1009999);
  await event(0, 'resumed', 1610000);
  await event(0, 'arrived', 1615000);
  await event(1, 'arrived', 1620000);
  await event(1, 'resumed', 1680000);
  await event(2, 'arrived', 1690000);
  const done = await event(2, 'resumed', 1990001);
  const fare = rideFare(done.ride, 10);
  expect(fare).toEqual({ pickupWait: 2, stopWait: 6, stopCharges: [5, 0, 1], total: 218 });
  expect(tripPosition(done.ride.stopTiming!, 3, 2000001).progress).toBe(1);
  await recordRide(done.ride, done.rideId, 'completed', { tip: 10 });
  expect(await getHistoryItem(done.rideId)).toMatchObject({
    fare: 218, estFare: 200, waitingCharge: 2, tip: 10, stopCharges: [5, 0, 1],
  });
  db.set('walletBalance:first', '500');
  await payFromWallet(fare.total, done.rideId, 'Home');
  await payFromWallet(fare.total, done.rideId, 'Home');
  expect(await getBalance()).toBe(282);
  await clearStopTrip(done.rideId);
  expect(await activeStopTrip()).toBeNull();
});

it('cancellation removes the active wait, cancels the reminder and retains only the cancellation fee', async () => {
  await startStopTrip(trip);
  await event(0, 'arrived', 1010000);
  await event(0, 'resumed', 1610000);
  const active = await event(1, 'arrived', 1620000);
  await clearStopTrip('unrelated');
  expect(await activeStopTrip()).not.toBeNull();
  const cancelled = cancelRide(trip.rideId);
  await vi.advanceTimersByTimeAsync(300);
  await cancelled;
  expect(setStopReminder).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'stop-wait:ride-1:1' }));
  expect(await activeStopTrip()).toBeNull();
  await expect(event(1, 'resumed', 2000000)).rejects.toThrow();
  await recordRide(active.ride, trip.rideId, 'cancelled', { fee: 20, tip: 10 });
  const item = await getHistoryItem(trip.rideId);
  expect(item?.fare).toBe(20);
  expect(item?.waitingCharge).toBeUndefined();
  expect(item?.stopCharges).toBeUndefined();
});

it('does not persist direct trips or start a timer from inconsistent stored times', async () => {
  await startStopTrip({ ...trip, ride: { ...trip.ride, stops: [] } });
  expect(await activeStopTrip()).toBeNull();
  const started = await startStopTrip(trip);
  started.ride.stopTiming!.visits = [{ arrivedAt: 1010000 }, { arrivedAt: 1020000 }];
  db.set('activeStopTrip:first', JSON.stringify(started));
  await expect(activeStopTrip()).rejects.toThrow('Invalid stored stop timestamps');
});
