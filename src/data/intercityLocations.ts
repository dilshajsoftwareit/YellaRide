import type { Coord } from '../utils/distance';

export type IntercityLocation = Coord & {
  id: string;
  name: string;
  address: string;
  source: 'mock-city' | 'device' | 'map' | 'search';
  reservationAvailable: boolean;
};

export const MOCK_INTERCITY_LOCATIONS: IntercityLocation[] = [
  { id: 'visakhapatnam', name: 'Visakhapatnam', address: 'Visakhapatnam, Andhra Pradesh', latitude: 17.6868, longitude: 83.2185, source: 'mock-city', reservationAvailable: false },
  { id: 'narsipatnam', name: 'Narsipatnam', address: 'Narsipatnam, Andhra Pradesh', latitude: 17.6669, longitude: 82.6125, source: 'mock-city', reservationAvailable: false },
  { id: 'anakapalle', name: 'Anakapalle', address: 'Anakapalle, Andhra Pradesh', latitude: 17.6913, longitude: 83.0037, source: 'mock-city', reservationAvailable: false },
  { id: 'vizianagaram', name: 'Vizianagaram', address: 'Vizianagaram, Andhra Pradesh', latitude: 18.1067, longitude: 83.3956, source: 'mock-city', reservationAvailable: false },
  { id: 'srikakulam', name: 'Srikakulam', address: 'Srikakulam, Andhra Pradesh', latitude: 18.2949, longitude: 83.8938, source: 'mock-city', reservationAvailable: false },
  { id: 'araku-valley', name: 'Araku Valley', address: 'Araku Valley, Andhra Pradesh', latitude: 18.3273, longitude: 82.8759, source: 'mock-city', reservationAvailable: false },
  { id: 'tuni', name: 'Tuni', address: 'Tuni, Andhra Pradesh', latitude: 17.3586, longitude: 82.5469, source: 'mock-city', reservationAvailable: false },
  { id: 'kakinada', name: 'Kakinada', address: 'Kakinada, Andhra Pradesh', latitude: 16.9891, longitude: 82.2475, source: 'mock-city', reservationAvailable: false },
  { id: 'rajahmundry', name: 'Rajahmundry', address: 'Rajahmundry, Andhra Pradesh', latitude: 17.0005, longitude: 81.804, source: 'mock-city', reservationAvailable: false },
  { id: 'vijayawada', name: 'Vijayawada', address: 'Vijayawada, Andhra Pradesh', latitude: 16.5062, longitude: 80.648, source: 'mock-city', reservationAvailable: false },
];

export const INTERCITY_MAP_REGION = {
  latitude: 17.65,
  longitude: 82.75,
  latitudeDelta: 2.4,
  longitudeDelta: 2.4,
};

export function searchIntercityLocations(query: string): IntercityLocation[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return [];
  return MOCK_INTERCITY_LOCATIONS.filter((location) =>
    location.name.toLocaleLowerCase().includes(normalized) ||
    location.address.toLocaleLowerCase().includes(normalized)
  );
}

export function coordinateLocation(
  latitude: number,
  longitude: number,
  name: string,
  address = name,
  source: 'device' | 'map' | 'search' = 'map'
): IntercityLocation {
  return {
    id: `${source}-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
    name,
    address,
    latitude,
    longitude,
    source,
    reservationAvailable: false,
  };
}
