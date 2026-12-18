import { allPlaces, type Place } from '../data/places';

// Backup search on the small local list
export function searchLocal(q: string): Place[] {
  const text = q.toLowerCase();
  return allPlaces.filter(
    (p) => p.name.toLowerCase().includes(text) || p.address.toLowerCase().includes(text)
  );
}


export async function searchOnlinePlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  return signal?.aborted || q.length < 2 ? [] : searchLocal(q);
}

export const searchPlaces = searchOnlinePlaces;
