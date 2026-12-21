import { vehicles, type Vehicle } from '../data/vehicles';
import { distanceKm, type Coord } from '../utils/distance';

export type FareOption = Vehicle & { fare: number; dropTime: string };

function formatTime(date: Date): string {
  let hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes < 10 ? '0' : ''}${minutes} ${suffix}`;
}

// Mock fare estimate. Later this will call the Java API (POST /fares/estimate).
export async function getFares(from: Coord, to: Coord, stops: Coord[] = []) {
  await new Promise((resolve) => setTimeout(resolve, 600));

  const route = [from, ...stops, to];
  const routeKm = route.slice(1).reduce((total, point, index) => (
    total + distanceKm(route[index], point)
  ), 0);
  const km = Math.max(1, routeKm * 1.3);
  const travelMin = Math.max(5, Math.round((km / 25) * 60));
  const now = Date.now();

  const options: FareOption[] = vehicles.map((v) => {
    const drop = new Date(now + (v.etaMin + travelMin) * 60000);
    return {
      ...v,
      fare: Math.round(v.base + v.perKm * km),
      dropTime: formatTime(drop),
    };
  });

  return { km: Math.round(km * 10) / 10, travelMin, options };
}