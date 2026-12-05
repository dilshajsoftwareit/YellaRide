import * as Location from 'expo-location';
import { allPlaces, defaultRegion, type Place } from '../data/places';

// Search only inside India (minLon, minLat, maxLon, maxLat)
const INDIA_BBOX = '68,6,98,36';

// Show results near the user first
async function getBias() {
  try {
    const last = await Location.getLastKnownPositionAsync();
    if (last) return { lat: last.coords.latitude, lon: last.coords.longitude };
  } catch {
    // use the default below
  }
  return { lat: defaultRegion.latitude, lon: defaultRegion.longitude };
}

// Backup search on the small local list
function searchLocal(q: string): Place[] {
  const text = q.toLowerCase();
  return allPlaces.filter(
    (p) => p.name.toLowerCase().includes(text) || p.address.toLowerCase().includes(text)
  );
}

// India-bounded place search. Callers that need retry/offline UI can handle rejection.
export async function searchOnlinePlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const { lat, lon } = await getBias();
  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}` +
    `&limit=8&lat=${lat}&lon=${lon}&bbox=${INDIA_BBOX}`;

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Place search request failed');
  const json = await res.json();

  const places: Place[] = [];
  for (const f of json.features ?? []) {
    const p = f.properties ?? {};
    const coords = f.geometry?.coordinates;
    if (!coords || coords.length < 2) continue;
    const country = typeof p.country === 'string' ? p.country.trim().toLocaleLowerCase() : '';
    const countryCode = typeof p.countrycode === 'string' ? p.countrycode.trim().toLocaleUpperCase() : '';
    if (country !== 'india' && countryCode !== 'IN') continue;
    if (coords[0] < 68 || coords[0] > 98 || coords[1] < 6 || coords[1] > 36) continue;

    const name = p.name || p.street;
    if (!name) continue;

    const address = [
      p.street && p.street !== name ? p.street : null,
      p.district || p.locality,
      p.city,
      p.state,
    ]
      .filter(Boolean)
      .join(', ');

    places.push({
      id: `${p.osm_type}${p.osm_id}`,
      name,
      address: address || 'India',
      latitude: coords[1],
      longitude: coords[0],
    });
  }

  return places;
}

// Keep existing callers usable offline by falling back to the local place list.
export async function searchPlaces(query: string): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const places = await searchOnlinePlaces(q);
    if (places.length > 0) return places;
  } catch {
    // Keep existing callers usable with local results when the network is unavailable.
  }
  return searchLocal(q);
}