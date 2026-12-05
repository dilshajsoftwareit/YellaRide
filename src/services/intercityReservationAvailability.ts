import type { IntercityLocation } from '../data/intercityLocations';

export type SupportedReservationCity = {
  name: string;
  latitude: number;
  longitude: number;
  radiusKm: number;
  aliases?: string[];
};

export const SUPPORTED_RESERVATION_CITIES: SupportedReservationCity[] = [
  { name: 'Visakhapatnam', latitude: 17.6868, longitude: 83.2185, radiusKm: 50, aliases: ['Vizag'] },
  { name: 'Anakapalli', latitude: 17.6913, longitude: 83.0037, radiusKm: 50, aliases: ['Anakapalle'] },
  { name: 'Vizianagaram', latitude: 18.1067, longitude: 83.3956, radiusKm: 50 },
  { name: 'Srikakulam', latitude: 18.2949, longitude: 83.8938, radiusKm: 50 },
  { name: 'Rajahmundry', latitude: 17.0005, longitude: 81.804, radiusKm: 50 },
  { name: 'Kakinada', latitude: 16.9891, longitude: 82.2475, radiusKm: 50 },
  { name: 'Vijayawada', latitude: 16.5062, longitude: 80.648, radiusKm: 50 },
  { name: 'Guntur', latitude: 16.3067, longitude: 80.4365, radiusKm: 50 },
  { name: 'Tirupati', latitude: 13.6288, longitude: 79.4192, radiusKm: 50 },
  { name: 'Nellore', latitude: 14.4426, longitude: 79.9865, radiusKm: 50 },
  { name: 'Hyderabad', latitude: 17.385, longitude: 78.4867, radiusKm: 50 },
];

export type ReservationAvailability = {
  available: boolean;
  reason: string;
};

export function normalizeCityName(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/\b(urban|rural|district|mandal)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function validCoordinates(location: IntercityLocation | null | undefined): location is IntercityLocation {
  return !!location &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    location.latitude >= -90 && location.latitude <= 90 &&
    location.longitude >= -180 && location.longitude <= 180;
}

function distanceKm(latitude: number, longitude: number, city: SupportedReservationCity): number {
  const radians = (value: number) => value * Math.PI / 180;
  const lat1 = radians(latitude);
  const lat2 = radians(city.latitude);
  const latDelta = radians(city.latitude - latitude);
  const lonDelta = radians(city.longitude - longitude);
  const a = Math.sin(latDelta / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(lonDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function namedSupportedCity(location: IntercityLocation): SupportedReservationCity | null {
  const searchable = [location.name, location.address].map(normalizeCityName).filter(Boolean);
  for (const city of SUPPORTED_RESERVATION_CITIES) {
    const aliases = [city.name, ...(city.aliases ?? [])].map(normalizeCityName);
    if (searchable.some((text) => aliases.some((alias) => text === alias || text.includes(` ${alias} `) || text.startsWith(`${alias} `) || text.endsWith(` ${alias}`)))) {
      return city;
    }
  }
  return null;
}

function nearestSupportedCity(location: IntercityLocation): { city: SupportedReservationCity; distance: number } {
  let nearest = SUPPORTED_RESERVATION_CITIES[0];
  let nearestDistance = distanceKm(location.latitude, location.longitude, nearest);
  for (const city of SUPPORTED_RESERVATION_CITIES.slice(1)) {
    const distance = distanceKm(location.latitude, location.longitude, city);
    if (distance < nearestDistance) {
      nearest = city;
      nearestDistance = distance;
    }
  }
  return { city: nearest, distance: nearestDistance };
}

export function getReservationCityLabel(location: IntercityLocation | null | undefined): string | null {
  if (!location) return null;
  const city = namedSupportedCity(location);
  return city ? city.name : location.name.trim() || null;
}

export function areIntercityLocationsInSameCity(
  pickup: IntercityLocation | null | undefined,
  destination: IntercityLocation | null | undefined
): boolean {
  if (!validCoordinates(pickup) || !validCoordinates(destination)) return false;
  const pickupCity = namedSupportedCity(pickup);
  const destinationCity = namedSupportedCity(destination);
  if (pickupCity && destinationCity && pickupCity.name === destinationCity.name) return true;

  const pickupName = normalizeCityName(pickup.name);
  const destinationName = normalizeCityName(destination.name);
  if (pickupName && pickupName === destinationName) return true;

  const nearestPickup = nearestSupportedCity(pickup);
  const nearestDestination = nearestSupportedCity(destination);
  return nearestPickup.city.name === nearestDestination.city.name &&
    nearestPickup.distance <= nearestPickup.city.radiusKm &&
    nearestDestination.distance <= nearestDestination.city.radiusKm;
}

export function isReservationAvailable(
  pickup: IntercityLocation | null | undefined,
  destination: IntercityLocation | null | undefined
): ReservationAvailability {
  if (!pickup) return { available: false, reason: 'Set a pickup location first' };
  if (!destination) return { available: false, reason: 'Set a destination first' };
  if (!validCoordinates(pickup) || !validCoordinates(destination)) {
    return { available: false, reason: "Couldn't check availability. Retry" };
  }
  if (areIntercityLocationsInSameCity(pickup, destination)) {
    return { available: false, reason: 'Pickup and destination must be different cities' };
  }

  const namedPickupCity = namedSupportedCity(pickup);
  const nearestPickupCity = nearestSupportedCity(pickup);
  const pickupIsSupported = !!namedPickupCity || nearestPickupCity.distance <= nearestPickupCity.city.radiusKm;
  if (!pickupIsSupported) {
    return { available: false, reason: 'Not available for this pickup location' };
  }
  return { available: true, reason: 'Pick a date and time' };
}
