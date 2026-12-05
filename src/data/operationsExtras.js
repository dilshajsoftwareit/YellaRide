// src/data/operationsExtras.js
// Sample data. Replace each export with an API call later.

const DAY = 24 * 60 * 60 * 1000;
const now = () => Date.now();

// Rides in progress. Coordinates are [latitude, longitude].
export const etaRides = [
  { id: 'YR-2101', passenger: 'Arun Kumar',   driver: 'Ravi Kumar',    vehicle: 'Bike', pickup: 'MVP Colony',  drop: 'Visakhapatnam Airport', pickupPos: [17.7428, 83.3350], dropPos: [17.7212, 83.2245], plannedMin: 30, startedAgoMin: 12, distanceKm: 12.4 },
  { id: 'YR-2102', passenger: 'Priya Sharma', driver: 'Kiran Rao',     vehicle: 'Auto', pickup: 'Gajuwaka',    drop: 'RTC Complex',           pickupPos: [17.6868, 83.2093], dropPos: [17.7231, 83.3012], plannedMin: 28, startedAgoMin: 26, distanceKm: 11.8 },
  { id: 'YR-2103', passenger: 'Rahul Verma',  driver: 'Naveen Kumar',  vehicle: 'Bike', pickup: 'Jagadamba',   drop: 'Seethammadhara',        pickupPos: [17.7118, 83.3009], dropPos: [17.7436, 83.3150], plannedMin: 15, startedAgoMin: 22, distanceKm: 4.6 },
  { id: 'YR-2104', passenger: 'Ananya Das',   driver: 'Suresh Babu',   vehicle: 'Car',  pickup: 'Madhurawada', drop: 'NAD Junction',          pickupPos: [17.8108, 83.3560], dropPos: [17.7461, 83.2332], plannedMin: 35, startedAgoMin: 9,  distanceKm: 16.2 },
  { id: 'YR-2105', passenger: 'Sneha Reddy',  driver: 'Arjun Reddy',   vehicle: 'Auto', pickup: 'MVP Colony',  drop: 'Gajuwaka',              pickupPos: [17.7428, 83.3350], dropPos: [17.6868, 83.2093], plannedMin: 25, startedAgoMin: 21, distanceKm: 14.1 },
];

// Ride requests waiting for a driver (used by Auto Dispatch)
export const dispatchQueue = [
  { id: 'YR-2007', passenger: 'Meghana Rao',  pickup: 'Madhurawada',    vehicle: 'Auto' },
  { id: 'YR-2008', passenger: 'Rohit Sharma', pickup: 'Gajuwaka',       vehicle: 'Bike' },
  { id: 'YR-2009', passenger: 'Deepa N',      pickup: 'Seethammadhara', vehicle: 'Car'  },
];

// Drivers that Auto Dispatch offers rides to
export const nearbyDrivers = [
  'Ravi Kumar', 'Kiran Rao', 'Vamsi Krishna', 'Suresh Babu', 'Naveen Kumar', 'Arjun Reddy',
];

// expiresAt: a past date means the document has already expired
export const driverDocuments = [
  { id: 1, driver: 'Ravi Kumar',    type: 'Driving licence',       expiresAt: now() + 3 * DAY },
  { id: 2, driver: 'Kiran Rao',     type: 'Vehicle insurance',     expiresAt: now() - 2 * DAY },
  { id: 3, driver: 'Vamsi Krishna', type: 'Vehicle fitness (FC)',  expiresAt: now() + 12 * DAY },
  { id: 4, driver: 'Suresh Babu',   type: 'Pollution certificate', expiresAt: now() + 27 * DAY },
  { id: 5, driver: 'Naveen Kumar',  type: 'Driving licence',       expiresAt: now() - 9 * DAY },
  { id: 6, driver: 'Arjun Reddy',   type: 'Vehicle permit',        expiresAt: now() + 6 * DAY },
  { id: 7, driver: 'Ravi Kumar',    type: 'Vehicle insurance',     expiresAt: now() + 45 * DAY },
  { id: 8, driver: 'Kiran Rao',     type: 'Police verification',   expiresAt: now() + 19 * DAY },
];