import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Place } from '../data/places';
import { notify } from './notifications';
import { syncReminders, type ReminderPickup } from './reminders';

export type Repeat = 'once' | 'daily' | 'weekly';
export type Schedule = { at: number; repeat: Repeat };

export type ScheduledRide = Schedule & {
  id: string;
  serviceType: 'passenger' | 'shared-auto';
  bookingType: 'scheduled';
  status: 'scheduled' | 'cancelled';
  pickup: { latitude: number; longitude: number };
  pickupName: string;
  pickupAddress: string;
  stops?: Place[];
  destination: Place;
  vehicleName: string;
  vehicleId?: string;
  vehicleIcon: string;
  fare: number;
  paymentMethod: string;
  womenPriority?: boolean;
  extraLuggage?: boolean;
  returnAt?: number; // Intercity round trip: the return pickup time
  rider: { id: string; name: string; phone: string } | null;
};

export const MIN_AHEAD_MINUTES = 30;

export const REPEAT_LABEL: Record<Repeat, string> = { once: 'Once', daily: 'Daily', weekly: 'Weekly' };

export function isFarEnough(at: number): boolean {
  return at >= Date.now() + MIN_AHEAD_MINUTES * 60 * 1000;
}

// The next pickup time. Daily and weekly rides move forward once a time has passed.
export function nextPickup(r: Schedule): number {
  if (r.repeat === 'once') return r.at;
  const d = new Date(r.at);
  while (d.getTime() < Date.now()) d.setDate(d.getDate() + (r.repeat === 'daily' ? 1 : 7));
  return d.getTime();
}

// The coming pickups that need reminders. Daily rides: the next 7. Weekly rides: the next 4.
// They are set again every time the app opens, so the list keeps moving forward.
function upcomingPickups(r: Schedule): number[] {
  if (r.repeat === 'once') return r.at > Date.now() ? [r.at] : [];
  const count = r.repeat === 'daily' ? 7 : 4;
  const step = r.repeat === 'daily' ? 1 : 7;
  const out: number[] = [];
  let t = nextPickup(r);
  for (let i = 0; i < count; i++) {
    out.push(t);
    const d = new Date(t);
    d.setDate(d.getDate() + step);
    t = d.getTime();
  }
  return out;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDay(ms: number): string {
  const d = new Date(ms);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (d.toDateString() === new Date().toDateString()) return 'Today';
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
}

export function formatTime(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours() % 12 || 12;
  const m = d.getMinutes();
  return h + ':' + (m < 10 ? '0' : '') + m + (d.getHours() >= 12 ? ' pm' : ' am');
}

export function formatPickup(ms: number): string {
  return formatDay(ms) + ', ' + formatTime(ms);
}

// Short name used in notifications: Parcel pickup, Intercity ride, Shared Auto ride, and so on.
function rideLabel(ride: Pick<ScheduledRide, 'vehicleName'>): string {
  if (ride.vehicleName.startsWith('Parcel')) return 'Parcel pickup';
  if (ride.vehicleName.startsWith('Intercity')) return 'Intercity ride';
  return ride.vehicleName + ' ride';
}

// Saved on this phone, per phone number. Later: the Java API.
async function storageKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return 'scheduledRides:' + phone;
}

async function readAll(): Promise<ScheduledRide[]> {
  const raw = await AsyncStorage.getItem(await storageKey());
  if (!raw) return [];
  // Normalize records written by earlier app versions that had no explicit lifecycle status.
  return (JSON.parse(raw) as Array<Partial<ScheduledRide> & Pick<ScheduledRide, 'id' | 'at' | 'repeat' | 'pickup' | 'pickupName' | 'destination' | 'vehicleName' | 'vehicleIcon' | 'fare' | 'paymentMethod' | 'rider'>>).map((ride) => ({
    ...ride,
    pickupAddress: ride.pickupAddress ?? ride.pickupName,
    serviceType: ride.serviceType ?? 'passenger',
    bookingType: ride.bookingType ?? 'scheduled',
    status: ride.status ?? 'scheduled',
  } as ScheduledRide));
}

// Sets the phone reminders (1 hour and 15 minutes before) for every active booking.
// Call it after any change, and when the app opens. It never throws.
export async function resyncReminders(askPermission = false): Promise<void> {
  try {
    const list = (await readAll()).filter((ride) => ride.status === 'scheduled');
    const pickups: ReminderPickup[] = [];
    for (const ride of list) {
      const label = rideLabel(ride);
      for (const at of upcomingPickups(ride)) {
        pickups.push({
          key: ride.id + ':' + at,
          label,
          body: ride.pickupName + ' to ' + ride.destination.name + ' \u00B7 ' + formatPickup(at),
          at,
        });
      }
      if (ride.returnAt && ride.returnAt > Date.now()) {
        pickups.push({
          key: ride.id + ':return:' + ride.returnAt,
          label: label.replace(' ride', '') + ' return pickup',
          body: ride.destination.name + ' to ' + ride.pickupName + ' \u00B7 ' + formatPickup(ride.returnAt),
          at: ride.returnAt,
        });
      }
    }
    await syncReminders(pickups, askPermission);
  } catch (e) {
    console.log('Setting reminders failed:', e);
  }
}

// Later: GET /rides?status=upcoming
export async function getScheduledRides(): Promise<ScheduledRide[]> {
  try {
    const list = await readAll();
    return list.filter((ride) => ride.status === 'scheduled').sort((a, b) => nextPickup(a) - nextPickup(b));
  } catch (e) {
    console.log('Loading scheduled rides failed:', e);
    return [];
  }
}

// Later: POST /rides/scheduled
export async function addScheduledRide(ride: Omit<ScheduledRide, 'id' | 'status'>): Promise<ScheduledRide> {
  const list = await readAll();
  const saved = { ...ride, id: 'S' + Date.now(), status: 'scheduled' as const };
  list.push(saved);
  await AsyncStorage.setItem(await storageKey(), JSON.stringify(list));
  void notify({
    key: 'scheduled:' + saved.id,
    title: '📅 ' + rideLabel(saved) + ' scheduled',
    body: saved.pickupName + ' to ' + saved.destination.name + ' · ' + formatPickup(saved.at),
    target: { type: 'upcoming' },
  });
  void resyncReminders(true); // asks for notification permission the first time
  return saved;
}

export async function getScheduledRide(id: string): Promise<ScheduledRide | null> {
  return (await readAll()).find((ride) => ride.id === id) ?? null;
}

// Later: POST /rides/{id}/cancel
export async function cancelScheduledRide(id: string): Promise<void> {
  const list = await readAll();
  const ride = list.find((r) => r.id === id);
  if (!ride) throw new Error('Ride not found');
  await AsyncStorage.setItem(await storageKey(), JSON.stringify(list.map((r) => r.id === id ? { ...r, status: 'cancelled' as const } : r)));
  void notify({
    key: 'scheduled-cancelled:' + id,
    title: '❌ ' + rideLabel(ride) + ' cancelled',
    body: ride.pickupName + ' to ' + ride.destination.name + ' · ' + formatPickup(ride.at),
    target: { type: 'upcoming' },
  });
  void resyncReminders();
}

// Changes the date, time and repeat of a scheduled ride. Later: PUT /rides/scheduled/{id}
export async function updateScheduledRide(id: string, schedule: Schedule): Promise<void> {
  const list = await readAll();
  const ride = list.find((r) => r.id === id);
  if (!ride) throw new Error('Ride not found');
  const next = list.map((r) => (r.id === id ? { ...r, ...schedule, status: 'scheduled' as const } : r));
  await AsyncStorage.setItem(await storageKey(), JSON.stringify(next));
  void notify({
    key: 'scheduled-updated:' + id + ':' + schedule.at,
    title: '🔄 ' + rideLabel(ride) + ' rescheduled',
    body: ride.pickupName + ' to ' + ride.destination.name + ' · ' + formatPickup(schedule.at),
    target: { type: 'upcoming' },
  });
  void resyncReminders();
}