import { distanceKm, type Coord } from '../utils/distance';
import type { Place } from '../data/places';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ParcelVehicleId } from '../types/parcelDraft';
 
export const PARCEL_TYPES = ['Documents', 'Food', 'Clothes', 'Electronics', 'Other'];
 
export const WEIGHTS = [
  { label: 'Up to 2 kg', maxKg: 2, extra: 0, ok: true },
  { label: '2 to 5 kg', maxKg: 5, extra: 15, ok: true },
  { label: '5 to 10 kg', maxKg: 10, extra: 35, ok: true },
  { label: '10 to 20 kg', maxKg: 20, extra: 60, ok: true },
  { label: '20 to 30 kg', maxKg: 30, extra: 90, ok: true },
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
  vehicleId?: ParcelVehicleId;
  vehicleName?: string;
  paymentMethod?: string;
  paidAt?: number;
  payAt?: 'pickup' | 'drop';
  cancelReason?: string;
  cancelFee?: number;
  cancelledAt?: number;
  pickupOtp: string;
  deliveryOtp: string;
  rider: {
    name: string; phoneMasked: string; phone?: string; start: Coord;
    vehicleType?: string; vehicleBrand?: string; plate?: string; rating?: number; trips?: number;
  };
};

export type ParcelStatus = 'scheduled' | 'finding' | 'picked-up' | 'in-transit' | 'delivered';
 
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type ParcelPickupSlot = { startAt: number; endAt: number };

// Parcel pickup rules. Any minute of the day can be chosen, as long as that time has not already passed.
export const PARCEL_FIRST_MINUTE = 0; // earliest pickup: 12:00 am
export const PARCEL_LAST_MINUTE = 23 * 60 + 59; // latest pickup: 11:59 pm
export const PARCEL_LEAD_MINUTES = 0; // pickup must be at least this far ahead (0 = any time that is not already over)
export const PARCEL_MAX_DAYS = 30; // how many days ahead can be booked
// The rider's pickup window starts at the chosen minute and lasts this long.
export const PARCEL_WINDOW_MS = 30 * 60 * 1000;

// Why a pickup minute cannot be booked, or an empty string when it can.
export function parcelPickupProblem(startAt: number): string {
  if (startAt < Date.now() + PARCEL_LEAD_MINUTES * 60 * 1000) {
    return PARCEL_LEAD_MINUTES > 0
      ? 'Pickup must be at least ' + PARCEL_LEAD_MINUTES + ' minutes from now.'
      : 'This time has already passed. Choose a later time.';
  }
  const d = new Date(startAt);
  const minutes = d.getHours() * 60 + d.getMinutes();
  if (minutes < PARCEL_FIRST_MINUTE || minutes > PARCEL_LAST_MINUTE) {
    return 'Parcel pickup is not available at this time.';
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
 
// Vehicles for parcels. Mock prices. Later: from the API.
export const PARCEL_VEHICLES: {
  id: ParcelVehicleId; name: string; subtitle: string; base: number; perKm: number; etaMin: number; speedKmh: number; maxKg: number;
}[] = [
  { id: 'bike', name: 'Parcel on Bike', subtitle: 'Send up to 10 kg', base: 25, perKm: 8, etaMin: 2, speedKmh: 25, maxKg: 10 },
  { id: 'scooty', name: 'Parcel on Scooty', subtitle: 'Send up to 10 kg', base: 32, perKm: 10, etaMin: 3, speedKmh: 25, maxKg: 10 },
  { id: 'threeWheeler', name: 'Parcel on 3-wheeler', subtitle: 'Send up to 30 kg', base: 60, perKm: 18, etaMin: 2, speedKmh: 22, maxKg: 30 },
];

export function parcelVehicle(id: ParcelVehicleId | undefined) {
  return PARCEL_VEHICLES.find((v) => v.id === id) ?? PARCEL_VEHICLES[0];
}

// Can this vehicle carry the chosen weight? An unchosen weight (-1) does not block any vehicle.
export function canCarry(id: ParcelVehicleId | undefined, weightIndex: number) {
  return (WEIGHTS[weightIndex]?.maxKg ?? 0) <= parcelVehicle(id).maxKg;
}

// Mock rider vehicles. Later: the backend sends the real vehicle with the rider.
const RIDER_VEHICLES: Record<string, { vehicleType: string; vehicleBrand: string; plate: string }> = {
  bike: { vehicleType: 'Bike', vehicleBrand: 'Honda Shine', plate: 'AP 31 AB 1234' },
  scooty: { vehicleType: 'Scooty', vehicleBrand: 'TVS Jupiter', plate: 'AP 31 CD 5678' },
  threeWheeler: { vehicleType: 'Auto', vehicleBrand: 'Bajaj Maxima', plate: 'AP 31 TA 9012' },
};

// The rider's details with every field filled. Parcels saved before these fields existed still work.
export function riderDetails(parcel: Parcel) {
  const fallback = RIDER_VEHICLES[parcel.vehicleId ?? 'bike'] ?? RIDER_VEHICLES.bike;
  const r = parcel.rider;
  return {
    name: r.name,
    phone: r.phone,
    vehicleType: r.vehicleType ?? fallback.vehicleType,
    vehicleBrand: r.vehicleBrand ?? fallback.vehicleBrand,
    plate: r.plate ?? fallback.plate,
    rating: r.rating ?? 4.8,
    trips: r.trips ?? 1240,
  };
}

// The rider in the shape the Chat screen uses for ride drivers.
export function chatDriver(parcel: Parcel) {
  const r = riderDetails(parcel);
  return {
    id: parcel.id,
    name: r.name,
    phone: r.phone ?? '',
    rating: r.rating,
    trips: r.trips,
    plate: r.plate,
    vehicleModel: r.vehicleType + ' ' + r.vehicleBrand,
    otp: parcel.pickupOtp,
    etaMin: 0,
    start: parcel.rider.start,
  };
}

// Mock fare. Later: POST /fares/estimate.
// weightIndex -1 means the weight is not chosen yet (no weight charge).
export function parcelFare(pickup: Coord, drop: Place, weightIndex: number, vehicleId: ParcelVehicleId = 'bike') {
  const vehicle = parcelVehicle(vehicleId);
  const km = Math.round(Math.max(1, distanceKm(pickup, drop) * 1.3) * 10) / 10;
  const extra = WEIGHTS[weightIndex]?.extra ?? 0;
  const fare = Math.round(vehicle.base + vehicle.perKm * km + extra);
  const travelMin = Math.max(5, Math.round((km / vehicle.speedKmh) * 60));
  return { km, fare, travelMin, etaMin: vehicle.etaMin };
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
      ...(RIDER_VEHICLES[input.vehicleId ?? 'bike'] ?? RIDER_VEHICLES.bike),
      rating: 4.8,
      trips: 1240,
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

// Saves why the parcel was cancelled. Later: POST /parcels/{id}/cancel with the reason.
export async function cancelParcel(id: string, reason: string, fee: number): Promise<void> {
  await delay(400);
  const key = await parcelStorageKey();
  const raw = await AsyncStorage.getItem(key);
  const parcels = raw ? JSON.parse(raw) as Parcel[] : [];
  await AsyncStorage.setItem(key, JSON.stringify(parcels.map((parcel) => (
    parcel.id === id ? { ...parcel, cancelReason: reason, cancelFee: fee, cancelledAt: Date.now() } : parcel
  ))));
}

export async function saveParcelPayment(id: string, paymentMethod: string): Promise<Parcel> {
  const key = await parcelStorageKey();
  const parcels: Parcel[] = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
  const parcel = parcels.find(item => item.id === id);
  if (!parcel) throw new Error('Parcel not found');
  // Delivery updates the stored status independently of the navigation params.
  if (!parcel.paidAt) {
    parcel.paymentMethod = paymentMethod;
    parcel.paidAt = Date.now();
    await AsyncStorage.setItem(key, JSON.stringify(parcels));
  }
  return parcel;
}

export async function updateParcelStatus(id: string, status: ParcelStatus): Promise<void> {
  const key = await parcelStorageKey();
  const raw = await AsyncStorage.getItem(key);
  const parcels = raw ? JSON.parse(raw) as Parcel[] : [];
  if (!parcels.some((parcel) => parcel.id === id)) throw new Error('Parcel not found');
  await AsyncStorage.setItem(key, JSON.stringify(parcels.map((parcel) => parcel.id === id ? { ...parcel, status } : parcel)));
}
