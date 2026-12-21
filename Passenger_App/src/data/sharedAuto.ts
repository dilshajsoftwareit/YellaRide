// Shared Auto route. Sample data for now. Later: GET /shared-routes
export const SHARED_FARE = 15; // flat fare to any stop, in rupees

// Pickup slots run every 15 minutes between these hours.
export const FIRST_HOUR = 7; // 7 am
export const LAST_HOUR = 21; // 9 pm

export const SHARED_STOPS = [
  'RTC Bus Complex',
  'Rana Talkies',
  'Swarna Bharathi Indoor Stadium',
  'CMR Central Mall',
  'Maddilapalem Bus Complex',
  'Isukathota Junction',
  'Venkojipalem Junction',
  'Hanumanthvaka Junction',
  'Care Hospital',
  'Apollo Hospital',
  'Peddagadhili Junction',
  'Arilova Colony',
  'TIC Point',
  'Balaji Nagar',
  'Thotagaruva Junction',
  'Endada Junction',
  'Law College Road',
  'Cricket Stadium',
  'Car Shed',
  'Madhurawada Junction',
  'Kommadi Junction',
];

// Approximate stop positions, spaced evenly along the route. Prototype only.
// Later: real coordinates come with GET /shared-routes.
const ROUTE_START = { latitude: 17.7231, longitude: 83.3013 }; // first stop
const ROUTE_END = { latitude: 17.8333, longitude: 83.3844 }; // last stop

export function stopPoint(name: string): { latitude: number; longitude: number } {
  const index = Math.max(0, SHARED_STOPS.indexOf(name));
  const t = index / (SHARED_STOPS.length - 1);
  return {
    latitude: ROUTE_START.latitude + (ROUTE_END.latitude - ROUTE_START.latitude) * t,
    longitude: ROUTE_START.longitude + (ROUTE_END.longitude - ROUTE_START.longitude) * t,
  };
}