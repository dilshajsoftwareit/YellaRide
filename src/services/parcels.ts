import { distanceKm, type Coord } from '../utils/distance';
import type { Place } from '../data/places';
import AsyncStorage from '@react-native-async-storage/async-storage';
 
export const PARCEL_TYPES = ['Documents', 'Food', 'Clothes', 'Electronics', 'Other'];
 
export const WEIGHTS = [
  { label: 'Up to 2 kg', extra: 0, ok: true },
  { label: '2 to 5 kg', extra: 15, ok: true },
  { label: '5 to 10 kg', extra: 35, ok: true },
  { label: 'Over 10 kg', extra: 0, ok: false },
];
 
export type Parcel = {
  id: string;
  createdAt: number;
  pickupType: 'now' | 'scheduled';
  status: ParcelStatus;
  pickup: Coord;
  pickupName?: string;
  pickupAddress?: string;
  pickupBuilding?: string;
  scheduledPickup?: { startAt: number; endAt: number; timeZone: string; localDate: string };
  deliveryBuilding?: string;
  notes?: string;
  senderName?: string;
  senderPhone?: string;
  drop: Place;
  type: string;
  weightLabel: string;
  receiverName: string;
  receiverPhone: string;
  fare: number;
  pickupOtp: string;
  deliveryOtp: string;
  rider: { name: string; phoneMasked: string; phone?: string; start: Coord };
};

export type ParcelStatus = 'scheduled' | 'finding' | 'picked-up' | 'in-transit' | 'delivered';
 
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type ParcelPickupSlot = { startAt: number; endAt: number };

// Parcel pickup rules. Any minute can be chosen inside these limits.
export const PARCEL_FIRST_MINUTE = 9 * 60; // earliest pickup: 9:00 am
export const PARCEL_LAST_MINUTE = 17 * 60 + 30; // latest pickup: 5:30 pm
export const PARCEL_LEAD_MINUTES = 15; // pickup must be at least this far ahead (set 0 to allow right now)
export const PARCEL_MAX_DAYS = 30; // how many days ahead can be booked
// The rider's pickup window starts at the chosen minute and lasts this long.
export const PARCEL_WINDOW_MS = 30 * 60 * 1000;

// Why a pickup minute cannot be booked, or an empty string when it can.
export function parcelPickupProblem(startAt: number): string {
  if (startAt < Date.now() + PARCEL_LEAD_MINUTES * 60 * 1000) {
    return 'Pickup must be at least ' + PARCEL_LEAD_MINUTES + ' minutes from now.';
  }
  const d = new Date(startAt);
  const minutes = d.getHours() * 60 + d.getMinutes();
  if (minutes < PARCEL_FIRST_MINUTE || minutes > PARCEL_LAST_MINUTE) {
    return 'Parcel pickup is available from 9:00 am to 5:30 pm.';
  }
  const lastDay = new Date();
  lastDay.setDate(lastDay.getDate() + PARCEL_MAX_DAYS);
  lastDay.setHours(23, 59, 59, 999);
  if (startAt > lastDay.getTime()) return 'Pickup can be scheduled up to ' + PARCEL_MAX_DAYS + ' days ahead.';
  return '';
}

// The earliest minute that can be booked, used as the starting point of the time wheels.
export function earliestParcelPickup(): number {
  const minute = 60 * 1000;
  const t = Math.ceil((Date.now() + PARCEL_LEAD_MINUTES * minute) / minute) * minute;
  const d = new Date(t);
  const minutes = d.getHours() * 60 + d.getMinutes();
  if (minutes > PARCEL_LAST_MINUTE) {
    d.setDate(d.getDate() + 1);
    d.setHours(0, PARCEL_FIRST_MINUTE, 0, 0);
    return d.getTime();
  }
  if (minutes < PARCEL_FIRST_MINUTE) {
    d.setHours(0, PARCEL_FIRST_MINUTE, 0, 0);
    return d.getTime();
  }
  return t;
}

// Shows the day and the pickup time the customer chose.
export function formatParcelPickup(
  schedule: NonNullable<Parcel['scheduledPickup']>,
  locale: string
): string {
  const timeZone = schedule.timeZone === 'local' ? undefined : schedule.timeZone;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).format(schedule.startAt);
  const start = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(schedule.startAt);
  return `${date} · ${start}`;
}

// Local availability placeholder until the parcel availability endpoint is connected.
// Every minute inside the pickup hours is available.
export async function getParcelPickupSlots(dateAtMidnight: number): Promise<ParcelPickupSlot[]> {
  await delay(180);
  const date = new Date(dateAtMidnight);
  const slots: ParcelPickupSlot[] = [];
  for (let m = PARCEL_FIRST_MINUTE; m <= PARCEL_LAST_MINUTE; m += 1) {
    const startAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, m, 0, 0).getTime();
    if (!parcelPickupProblem(startAt)) slots.push({ startAt, endAt: startAt + PARCEL_WINDOW_MS });
  }
  return slots;
}
 
function randomDigits(n: number) {
  let s = '';
  for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10);
  return s;
}
 
// Mock fare. Later: POST /fares/estimate.
export function parcelFare(pickup: Coord, drop: Place, weightIndex: number) {
  const km = Math.round(Math.max(1, distanceKm(pickup, drop) * 1.3) * 10) / 10;
  const fare = Math.round(25 + 8 * km + WEIGHTS[weightIndex].extra);
  return { km, fare };
}
 
// Mock. Later: POST /parcels (Java API).
export async function createParcel(
  input: Omit<Parcel, 'id' | 'createdAt' | 'pickupType' | 'status' | 'pickupOtp' | 'deliveryOtp' | 'rider'>
): Promise<Parcel> {
  await delay(800);
  const now = Date.now();
  const parcel: Parcel = {
    ...input,
    id: String(Date.now()),
    createdAt: now,
    pickupType: input.scheduledPickup ? 'scheduled' : 'now',
    status: input.scheduledPickup && input.scheduledPickup.startAt > now ? 'scheduled' : 'finding',
    pickupOtp: randomDigits(4),
    deliveryOtp: randomDigits(4),
    rider: {
      name: 'Ravi Kumar',
      phoneMasked: '+91 98XXX XX123',
      phone: '9800000123',
      start: {
        latitude: input.pickup.latitude + 0.01,
        longitude: input.pickup.longitude + 0.008,
      },
    },
  };
  const key = await parcelStorageKey();
  const raw = await AsyncStorage.getItem(key);
  const saved = raw ? JSON.parse(raw) as Parcel[] : [];
  await AsyncStorage.setItem(key, JSON.stringify([parcel, ...saved]));
  return parcel;
}

async function parcelStorageKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return 'parcels:' + phone;
}

export async function updateParcelStatus(id: string, status: ParcelStatus): Promise<void> {
  const key = await parcelStorageKey();
  const raw = await AsyncStorage.getItem(key);
  const parcels = raw ? JSON.parse(raw) as Parcel[] : [];
  if (!parcels.some((parcel) => parcel.id === id)) throw new Error('Parcel not found');
  await AsyncStorage.setItem(key, JSON.stringify(parcels.map((parcel) => parcel.id === id ? { ...parcel, status } : parcel)));
}