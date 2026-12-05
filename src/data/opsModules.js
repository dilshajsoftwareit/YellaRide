// src/data/opsModules.js
// Sample data for the new Operations modules. Every export is replaced by an API call later.
// Times are saved when the page is first opened, so the demo always looks "live".
// BACKEND NOTES are written above each export.

const MIN = 60 * 1000;
const ago = minutes => Date.now() - minutes * MIN;
const later = minutes => Date.now() + minutes * MIN;

// Operations staff.  BACKEND: GET /api/ops/staff
export const STAFF = [
  { id: 'OP-01', name: 'Operations Manager', role: 'Operations Manager', shift: 'Day', onDuty: true },
  { id: 'OP-02', name: 'Lakshmi Devi', role: 'Dispatcher', shift: 'Day', onDuty: true },
  { id: 'OP-03', name: 'Harish Babu', role: 'Dispatcher', shift: 'Night', onDuty: false },
  { id: 'OP-04', name: 'Swathi Rao', role: 'Safety Officer', shift: 'Day', onDuty: true },
  { id: 'OP-05', name: 'Prasad Varma', role: 'Field Supervisor', shift: 'Night', onDuty: false }
];

// SOS alerts.  BACKEND: GET /api/sos (live, ideally pushed over a WebSocket)
// status: Active -> Responding -> Resolved
export const SEED_SOS = [
  {
    id: 'SOS-5001', rideId: 'YR-2002', raisedBy: 'Passenger', passenger: 'Priya Sharma', driver: 'Kiran Rao',
    passengerPhone: '9876543212', driverPhone: '9876543213', location: 'Gajuwaka main road',
    position: [17.6868, 83.2185], severity: 'Critical', status: 'Active', raisedAt: ago(3), owner: '',
    timeline: [{ at: ago(3), by: 'System', text: 'SOS button pressed in the passenger app' }]
  },
  {
    id: 'SOS-5002', rideId: 'YR-2005', raisedBy: 'Driver', passenger: 'Rahul Verma', driver: 'Naveen Kumar',
    passengerPhone: '9876543218', driverPhone: '9876543219', location: 'Jagadamba junction',
    position: [17.7126, 83.3015], severity: 'High', status: 'Responding', raisedAt: ago(26), owner: 'Swathi Rao',
    timeline: [
      { at: ago(26), by: 'System', text: 'SOS raised from the driver app' },
      { at: ago(22), by: 'Swathi Rao', text: 'Called the driver. Passenger is arguing about the fare.' }
    ]
  },
  {
    id: 'SOS-5003', rideId: 'YR-2004', raisedBy: 'Passenger', passenger: 'Ananya Das', driver: 'Suresh Babu',
    passengerPhone: '9876543216', driverPhone: '9876543217', location: 'NAD Junction',
    position: [17.743, 83.232], severity: 'High', status: 'Resolved', raisedAt: ago(60 * 20), owner: 'Swathi Rao',
    resolution: 'Accidental press. Passenger confirmed she is safe.',
    timeline: [
      { at: ago(60 * 20), by: 'System', text: 'SOS button pressed in the passenger app' },
      { at: ago(60 * 20 - 4), by: 'Swathi Rao', text: 'Called passenger. Accidental press.' },
      { at: ago(60 * 20 - 5), by: 'Swathi Rao', text: 'Resolved: accidental press' }
    ]
  }
];

// Incidents.  BACKEND: GET/POST /api/incidents
export const INCIDENT_TYPES = ['Accident', 'Vehicle breakdown', 'Driver misconduct', 'Passenger misconduct', 'Route deviation', 'Ride delay', 'Payment dispute on ride', 'Lost item', 'Other'];
export const SEED_INCIDENTS = [
  {
    id: 'INC-3001', type: 'Vehicle breakdown', severity: 'Medium', status: 'In Progress', rideId: 'YR-2005',
    title: 'Bike broke down near Jagadamba', description: 'Driver reports a flat tyre. Passenger is waiting on the road.',
    owner: 'Prasad Varma', createdBy: 'Operations Manager', createdAt: ago(95), escalatedToSupport: false,
    timeline: [
      { at: ago(95), by: 'Operations Manager', text: 'Incident created' },
      { at: ago(80), by: 'Prasad Varma', text: 'Sending a replacement vehicle' }
    ]
  },
  {
    id: 'INC-3002', type: 'Driver misconduct', severity: 'High', status: 'Open', rideId: 'YR-2002',
    title: 'Passenger reports rude behaviour', description: 'Passenger says the driver refused to use the AC and shouted.',
    owner: '', createdBy: 'Lakshmi Devi', createdAt: ago(40), escalatedToSupport: true,
    timeline: [{ at: ago(40), by: 'Lakshmi Devi', text: 'Incident created and raised to Support' }]
  },
  {
    id: 'INC-3003', type: 'Route deviation', severity: 'Low', status: 'Resolved', rideId: 'YR-2004',
    title: 'Driver took a longer route', description: 'GPS shows the trip was 3 km longer than planned. Driver explained a road closure.',
    owner: 'Lakshmi Devi', createdBy: 'Lakshmi Devi', createdAt: ago(60 * 26), escalatedToSupport: false,
    timeline: [
      { at: ago(60 * 26), by: 'Lakshmi Devi', text: 'Incident created' },
      { at: ago(60 * 25), by: 'Lakshmi Devi', text: 'Road closure confirmed. No action needed.' }
    ]
  }
];

// Tasks for the operations team.  BACKEND: GET/POST /api/ops/tasks
export const SEED_TASKS = [
  { id: 'TSK-4001', title: 'Find a driver for the waiting Madhurawada request', assignee: 'Lakshmi Devi', priority: 'High', status: 'Open', due: later(15), linkType: 'Ride', linkId: 'YR-2007', createdBy: 'Operations Manager', createdAt: ago(20) },
  { id: 'TSK-4002', title: 'Follow up on the broken-down auto', assignee: 'Prasad Varma', priority: 'Medium', status: 'In Progress', due: later(40), linkType: 'Incident', linkId: 'INC-3001', createdBy: 'Operations Manager', createdAt: ago(75) },
  { id: 'TSK-4003', title: 'Review the SOS raised at Jagadamba', assignee: 'Swathi Rao', priority: 'Critical', status: 'In Progress', due: later(10), linkType: 'SOS', linkId: 'SOS-5002', createdBy: 'Operations Manager', createdAt: ago(25) },
  { id: 'TSK-4004', title: 'Call drivers with expired insurance', assignee: 'Operations Manager', priority: 'Medium', status: 'Open', due: later(60 * 5), linkType: 'General', linkId: '', createdBy: 'Operations Manager', createdAt: ago(300) }
];

// Zones used by DemandRadar and the map. Coordinates are [latitude, longitude].
// BACKEND: GET /api/zones (name, centre, radius)
export const ZONES = [
  { id: 'Z1', name: 'MVP Colony', pos: [17.7416, 83.3366], radiusM: 1800, places: ['MVP Colony', 'Seethammadhara'] },
  { id: 'Z2', name: 'Beach Road', pos: [17.714, 83.3237], radiusM: 1800, places: ['Beach Road', 'Jagadamba', 'Dwaraka Nagar', 'RTC Complex'] },
  { id: 'Z3', name: 'Gajuwaka', pos: [17.6868, 83.2185], radiusM: 2500, places: ['Gajuwaka'] },
  { id: 'Z4', name: 'Madhurawada', pos: [17.818, 83.353], radiusM: 2800, places: ['Madhurawada'] },
  { id: 'Z5', name: 'Airport & NAD', pos: [17.7212, 83.2245], radiusM: 2500, places: ['Visakhapatnam Airport', 'NAD Junction'] }
];
export const zoneOfPlace = place => ZONES.find(z => z.places.includes(place))?.id || null;

// Typical requests per zone for each 3-hour slot (sample history for the heatmap).
// BACKEND: GET /api/demand/history?groupBy=zone,slot
export const SLOTS = ['6-9', '9-12', '12-15', '15-18', '18-21', '21-24'];
export const DEMAND_HISTORY = {
  Z1: [34, 52, 41, 58, 72, 30],
  Z2: [22, 48, 63, 55, 80, 44],
  Z3: [18, 25, 22, 31, 40, 16],
  Z4: [12, 20, 19, 28, 35, 14],
  Z5: [40, 36, 30, 38, 46, 28]
};

// Scheduled bookings.  BACKEND: GET /api/rides?type=SCHEDULED
export const SEED_SCHEDULED = [
  { id: 'SR-6001', passenger: 'Deepa N', phone: '9876543230', pickup: 'Seethammadhara', drop: 'Visakhapatnam Airport', vehicle: 'Car', fare: 520, at: later(35), driver: '', driverId: '', status: 'Scheduled' },
  { id: 'SR-6002', passenger: 'Karthik M', phone: '9876543231', pickup: 'MVP Colony', drop: 'Gajuwaka', vehicle: 'Auto', fare: 230, at: later(50), driver: 'Kiran Rao', driverId: 'YD-1002', status: 'Scheduled' },
  { id: 'SR-6003', passenger: 'Anitha K', phone: '9876543232', pickup: 'Madhurawada', drop: 'RTC Complex', vehicle: 'Bike', fare: 190, at: later(60 * 3), driver: '', driverId: '', status: 'Scheduled' },
  { id: 'SR-6004', passenger: 'Vijay P', phone: '9876543233', pickup: 'Beach Road', drop: 'Visakhapatnam Airport', vehicle: 'Car', fare: 480, at: later(60 * 18), driver: 'Suresh Babu', driverId: 'YD-1004', status: 'Scheduled' },
  { id: 'SR-6005', passenger: 'Mounika S', phone: '9876543234', pickup: 'Jagadamba', drop: 'NAD Junction', vehicle: 'Auto', fare: 210, at: later(60 * 26), driver: '', driverId: '', status: 'Scheduled' }
];

// Shared (pooled) rides.  BACKEND: GET /api/rides?type=SHARED
export const SEED_SHARED = [
  {
    id: 'SH-7001', vehicle: 'Car', seats: 4, route: 'MVP Colony → Visakhapatnam Airport', driver: 'Suresh Babu', status: 'On trip', overlap: 82,
    passengers: [
      { name: 'Arun Kumar', pickup: 'MVP Colony', drop: 'Visakhapatnam Airport', seats: 1 },
      { name: 'Sai Krishna', pickup: 'Seethammadhara', drop: 'NAD Junction', seats: 2 }
    ]
  },
  {
    id: 'SH-7002', vehicle: 'Auto', seats: 3, route: 'Gajuwaka → RTC Complex', driver: 'Kiran Rao', status: 'Filling seats', overlap: 64,
    passengers: [{ name: 'Priya Sharma', pickup: 'Gajuwaka', drop: 'RTC Complex', seats: 1 }]
  },
  {
    id: 'SH-7003', vehicle: 'Car', seats: 4, route: 'Beach Road → Madhurawada', driver: '', status: 'Needs driver', overlap: 71,
    passengers: [
      { name: 'Sneha Reddy', pickup: 'Beach Road', drop: 'Madhurawada', seats: 1 },
      { name: 'Meghana Rao', pickup: 'Dwaraka Nagar', drop: 'Madhurawada', seats: 1 },
      { name: 'Rohit Sharma', pickup: 'Jagadamba', drop: 'Madhurawada', seats: 1 }
    ]
  }
];

// How the AI matcher scored drivers for recent requests.  BACKEND: GET /api/dispatch/matching-log
export const MATCH_LOG = [
  { id: 'M-1', ride: 'YR-2001', passenger: 'Arun Kumar', driver: 'Ravi Kumar', score: 94, distanceKm: 0.8, rating: 4.8, acceptance: 96, outcome: 'Accepted', mode: 'Auto', reason: 'Nearest bike driver with a high acceptance rate' },
  { id: 'M-2', ride: 'YR-2002', passenger: 'Priya Sharma', driver: 'Kiran Rao', score: 88, distanceKm: 1.4, rating: 4.6, acceptance: 90, outcome: 'Accepted', mode: 'Auto', reason: 'Nearest auto driver' },
  { id: 'M-3', ride: 'YR-2005', passenger: 'Rahul Verma', driver: 'Naveen Kumar', score: 71, distanceKm: 2.9, rating: 4.5, acceptance: 74, outcome: 'Rejected', mode: 'Auto', reason: 'Only bike driver within 3 km' },
  { id: 'M-4', ride: 'YR-2005', passenger: 'Rahul Verma', driver: 'Ravi Kumar', score: 66, distanceKm: 3.8, rating: 4.8, acceptance: 96, outcome: 'Timed out', mode: 'Auto', reason: 'Second best match after a rejection' },
  { id: 'M-5', ride: 'YR-2004', passenger: 'Ananya Das', driver: 'Suresh Babu', score: 91, distanceKm: 1.1, rating: 4.9, acceptance: 93, outcome: 'Accepted', mode: 'Auto', reason: 'Highest rated car driver nearby' },
  { id: 'M-6', ride: 'YR-2006', passenger: 'Sneha Reddy', driver: 'Arjun Reddy', score: 0, distanceKm: 0, rating: 4.7, acceptance: 0, outcome: 'Accepted', mode: 'Manual', reason: 'Operator assigned after 3 failed offers' }
];


// ---- Documents, dispatch queue (merged from operationsExtras.js) ----
const DAY = 24 * 60 * 60 * 1000;

// Ride requests waiting for a driver (used by Auto Dispatch)
export const dispatchQueue = [
  { id: 'YR-2007', passenger: 'Meghana Rao',  pickup: 'Madhurawada',    vehicle: 'Auto' },
  { id: 'YR-2008', passenger: 'Rohit Sharma', pickup: 'Gajuwaka',       vehicle: 'Bike' },
  { id: 'YR-2009', passenger: 'Deepa N',      pickup: 'Seethammadhara', vehicle: 'Car'  },
];

// Drivers that Auto Dispatch offers rides to
export const nearbyDrivers = [
  'Ravi Kumar', 'Kiran Rao', 'Mahesh Babu', 'Suresh Babu', 'Srinivas Rao', 'Gopal Krishna', 'Bhaskar Reddy', 'Arjun Reddy',
];

// expiresAt: a past date means the document has already expired
export const driverDocuments = [
  { id: 1, driver: 'Ravi Kumar',    type: 'Driving licence',       expiresAt: Date.now() + 3 * DAY },
  { id: 2, driver: 'Kiran Rao',     type: 'Vehicle insurance',     expiresAt: Date.now() - 2 * DAY },
  { id: 3, driver: 'Vamsi Krishna', type: 'Vehicle fitness (FC)',  expiresAt: Date.now() + 12 * DAY },
  { id: 4, driver: 'Suresh Babu',   type: 'Pollution certificate', expiresAt: Date.now() + 27 * DAY },
  { id: 5, driver: 'Naveen Kumar',  type: 'Driving licence',       expiresAt: Date.now() - 9 * DAY },
  { id: 6, driver: 'Arjun Reddy',   type: 'Vehicle permit',        expiresAt: Date.now() + 6 * DAY },
  { id: 7, driver: 'Ravi Kumar',    type: 'Vehicle insurance',     expiresAt: Date.now() + 45 * DAY },
  { id: 8, driver: 'Kiran Rao',     type: 'Police verification',   expiresAt: Date.now() + 19 * DAY },
  { id: 9, driver: 'Mahesh Babu',   type: 'Driving licence',       expiresAt: Date.now() + 9 * DAY },
  { id: 10, driver: 'Srinivas Rao', type: 'Vehicle insurance',     expiresAt: Date.now() + 2 * DAY },
  { id: 11, driver: 'Ramesh Chandra', type: 'Pollution certificate', expiresAt: Date.now() - 4 * DAY },
  { id: 12, driver: 'Gopal Krishna', type: 'Vehicle fitness (FC)',  expiresAt: Date.now() + 33 * DAY },
];