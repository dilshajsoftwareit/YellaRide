import { rideFare, routeKm } from './fares';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import type { Coord } from '../utils/distance';
import type { Driver, RideRequest } from '../types/ride';
import type { Parcel } from './parcels';
import { queueCompletedRide } from './rewards';
import { notify } from './notifications';

export type HistoryStatus = 'scheduled' | 'finding' | 'picked-up' | 'in-transit' | 'delivered' | 'completed' | 'cancelled';

export type HistoryItem = {
  id: string;
  kind: 'ride' | 'parcel';
  status: HistoryStatus;
  title: string;
  icon: string;
  date: number;
  fare: number; // amount charged, including any waiting charge and tip
  estFare: number; // fare the ride was quoted
  base: number;
  paymentMethod: string;
  pickupName: string;
  pickupAddress: string;
  dropName: string;
  dropAddress: string;
  km: number;
  mins: number;
  driver?: { name: string; plate: string; model: string; rating: number };
  parcel?: { type: string; weight: string; receiver: string };
  createdAt?: number;
  pickupType?: 'now' | 'scheduled';
  scheduledPickup?: Parcel['scheduledPickup'];
  waitingCharge?: number; // pickup waiting only
  stopCharges?: number[]; // confirmed route order
  tip?: number; // tip included in fare
};

export const HISTORY_DAYS = 90;
const MAX_ITEMS = 200;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Example: 15 Nov 2026 • 09:09 PM
export function formatWhen(ts: number) {
  const d = new Date(ts);
  const ap = d.getHours() >= 12 ? 'PM' : 'AM';
  const h = d.getHours() % 12 || 12;
  const m = String(d.getMinutes()).padStart(2, '0');
  return (
    d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() +
    ' \u2022 ' + String(h).padStart(2, '0') + ':' + m + ' ' + ap
  );
}

// History is kept per phone number. Later: GET /rides?status=&page= (Java API).
async function storageKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return 'history:' + phone;
}

async function readAll(): Promise<HistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(await storageKey());
    return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

async function upsert(item: HistoryItem) {
  const list = await readAll();
  // A delayed tracking write must not replace a paid parcel receipt.
  if (item.kind === 'parcel' && !item.paymentMethod &&
      list.some(x => x.kind === 'parcel' && x.id === item.id && x.paymentMethod)) return;
  const rest = list.filter((x) => x.id !== item.id);
  const next = [item, ...rest].slice(0, MAX_ITEMS);
  await AsyncStorage.setItem(await storageKey(), JSON.stringify(next));
}

export async function getHistory(): Promise<HistoryItem[]> {
  const list = await readAll();
  return list.sort((a, b) => b.date - a.date);
}

export async function getHistoryItem(id: string): Promise<HistoryItem | null> {
  const list = await readAll();
  return list.find((x) => x.id === id) ?? null;
}

// Address from coordinates. Gives up after 4 seconds so saving never hangs.
async function describePlace(c: Coord): Promise<{ name: string; address: string }> {
  try {
    const res = await Promise.race([
      Location.reverseGeocodeAsync(c),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    const a = res && res[0];
    if (a) {
      const name = a.name || a.street || a.district || 'Pickup location';
      const rest = [a.street !== name ? a.street : '', a.district, a.city, a.region, a.postalCode].filter(
        Boolean
      ) as string[];
      return { name, address: Array.from(new Set(rest)).join(', ') };
    }
  } catch {
    // fall through
  }
  return { name: 'Pickup location', address: '' };
}

function tripEstimate(a: Coord, b: Coord, stops?: Coord[]) {
  const km = Math.round(routeKm(a, b, stops) * 10) / 10;
  const mins = Math.max(1, Math.round(km * 2.5));
  return { km, mins };
}

export async function recordRide(
  ride: RideRequest,
  rideId: string,
  status: HistoryStatus,
  opts?: { driver?: Driver; fee?: number; tip?: number }
): Promise<void> {
  const completedAt = Date.now();
  if (status === 'completed') {
    await queueCompletedRide(rideId, completedAt).catch(error => console.warn('Could not queue ride for rewards', error));
  }
  const v = ride.vehicle;
  const from = await describePlace(ride.pickup);
  const { km, mins } = tripEstimate(ride.pickup, ride.destination, ride.stops);
  const d = opts?.driver;
  const tip = status === 'completed' ? Math.max(0, opts?.tip ?? 0) : 0;
  const fare = rideFare(ride, tip);
  await upsert({
    id: rideId,
    kind: 'ride',
    status,
    title: v.name + ' Ride',
    icon: v.icon as string,
    date: completedAt,
    fare: status === 'completed' ? fare.total : opts?.fee ?? 0,
    estFare: v.fare,
    base: v.base,
    paymentMethod: ride.paymentMethod,
    pickupName: from.name,
    pickupAddress: from.address,
    dropName: ride.destination.name,
    dropAddress: ride.destination.address,
    km,
    mins,
    waitingCharge: status === 'completed' && fare.pickupWait > 0 ? fare.pickupWait : undefined,
    stopCharges: status === 'completed' && fare.stopCharges.length ? fare.stopCharges : undefined,
    tip: tip > 0 ? tip : undefined,
    driver: d
      ? { name: d.name, plate: d.plate, model: d.vehicleModel, rating: d.rating }
      : undefined,
  });

  // In-app notifications. Each one is saved once per ride.
  if (status === 'completed') {
    void notify({
      key: 'ride-completed:' + rideId,
      title: '✅ Ride completed',
      body: v.name + ' ride to ' + ride.destination.name + '. Fare \u20B9' + fare.total + '.',
      target: { type: 'ride', id: rideId },
    });
  } else if (status === 'cancelled') {
    const fee = opts?.fee ?? 0;
    void notify({
      key: 'ride-cancelled:' + rideId,
      title: '❌ Ride cancelled',
      body: v.name + ' ride to ' + ride.destination.name + '. ' +
        (fee > 0 ? 'A fee of \u20B9' + fee + ' was charged.' : 'No fee was charged.'),
      target: { type: 'ride', id: rideId },
    });
  }
}

export async function recordParcel(parcel: Parcel, waitingCharge = 0): Promise<void> {
  const from = parcel.pickupAddress
    ? { name: parcel.pickupName || 'Pickup location', address: [parcel.pickupBuilding, parcel.pickupAddress].filter(Boolean).join(', ') }
    : await describePlace(parcel.pickup);
  const { km, mins } = tripEstimate(parcel.pickup, parcel.drop);
  await upsert({
    id: parcel.id,
    kind: 'parcel',
    status: parcel.status,
    title: 'Parcel Delivery',
    icon: 'package-variant-closed',
    date: parcel.createdAt,
    fare: parcel.fare + waitingCharge,
    estFare: parcel.fare,
    base: 25,
    paymentMethod: parcel.paidAt ? parcel.paymentMethod ?? '' : '',
    pickupName: from.name,
    pickupAddress: from.address,
    dropName: parcel.drop.name,
    dropAddress: parcel.drop.address,
    km,
    mins,
    waitingCharge: waitingCharge > 0 ? waitingCharge : undefined,
    parcel: { type: parcel.type, weight: parcel.weightLabel, receiver: parcel.receiverName },
    createdAt: parcel.createdAt,
    pickupType: parcel.pickupType,
    scheduledPickup: parcel.scheduledPickup,
  });

  // In-app notifications. This function runs many times while tracking, so each one is saved once per parcel.
  if (parcel.status === 'picked-up') {
    void notify({
      key: 'parcel-picked-up:' + parcel.id,
      title: '📦 Parcel picked up',
      body: 'Your parcel for ' + parcel.receiverName + ' is on its way.',
      target: { type: 'ride', id: parcel.id },
    });
  } else if (parcel.status === 'delivered') {
    void notify({
      key: 'parcel-delivered:' + parcel.id,
      title: '✅ Parcel delivered',
      body: 'Delivered to ' + parcel.receiverName + '.' +
        (waitingCharge > 0 ? ' Waiting charge \u20B9' + waitingCharge + ' included.' : ''),
      target: { type: 'ride', id: parcel.id },
    });
  }
}
