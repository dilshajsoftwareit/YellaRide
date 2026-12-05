import type { Driver, RideRequest } from '../types/ride';

// Set to true to always see the "No driver found" screen (S17).
const FORCE_NO_DRIVER = false;
const NO_DRIVER_CHANCE = 0.25;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const NAMES = ['Ravi Kumar', 'Srinivas Rao', 'Naresh Babu', 'Venkatesh', 'Suresh Reddy', 'Mahesh'];
const MODELS: Record<string, string> = {
  bike: 'Hero Splendor',
  'auto-lite': 'Bajaj RE Auto',
  auto: 'Bajaj RE Auto',
  cab: 'Maruti Dzire',
};

function randomDigits(n: number) {
  let s = '';
  for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10);
  return s;
}

// Mock. Later: POST /rides (Java API).
export async function createRide(_ride: RideRequest): Promise<{ rideId: string }> {
  await delay(800);
  return { rideId: String(Date.now()) };
}

// Mock. Later: poll GET /rides/{id} or listen on a WebSocket.
export async function findDriver(ride: RideRequest): Promise<Driver | null> {
  await delay(7000);
  if (FORCE_NO_DRIVER || Math.random() < NO_DRIVER_CHANCE) return null;

  return {
    id: randomDigits(5),
    name: NAMES[Math.floor(Math.random() * NAMES.length)],
    rating: 4.5 + Math.round(Math.random() * 4) / 10,
    trips: 300 + Math.floor(Math.random() * 3000),
    vehicleModel: MODELS[ride.vehicle.id] ?? 'Vehicle',
    plate: `AP 31 TX ${randomDigits(4)}`,
    otp: randomDigits(4),
    etaMin: ride.vehicle.etaMin,
    start: {
      latitude: ride.pickup.latitude + 0.012,
      longitude: ride.pickup.longitude + 0.009,
    },
    phoneMasked: '+91 98XXX XX123',
    phone: '9800000123',
  };
}

// Mock. Later: POST /rides/{id}/cancel.
export async function cancelRide(_rideId: string): Promise<void> {
  await delay(300);
}
// Mock. Later: POST /rides/{id}/share (S20).
export async function createShareLink(rideId: string): Promise<string> {
  await delay(400);
return `https://yellaride.app/track/${rideId}`;}

export async function stopSharing(_rideId: string): Promise<void> {
  await delay(200);
}

// Mock. Later: POST /rides/{id}/rating (S23).
export async function submitRating(
  _rideId: string,
  _data: { stars: number; tags: string[]; tip: number; comment: string }
): Promise<void> {
  await delay(600);
}