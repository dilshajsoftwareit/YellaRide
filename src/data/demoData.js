// src/data/demoData.js
// Demo data shared by all dashboards. One source of truth: every ride, SOS, ticket and call
// points at the same passengers and drivers by name and ID.
// BACKEND: each export below is replaced by an API call (GET /api/passengers, /api/drivers, /api/rides).

const MIN = 60 * 1000;
const NOW = Date.now();

// Small seeded random generator so the demo looks the same on every load.
function seeded(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = seeded(2026);
const pick = list => list[Math.floor(rand() * list.length)];

const AREAS = {
  'MVP Colony': [17.7416, 83.3366], 'Visakhapatnam Airport': [17.7212, 83.2245], 'Gajuwaka': [17.6868, 83.2185],
  'RTC Complex': [17.723, 83.307], 'Beach Road': [17.714, 83.3237], 'Dwaraka Nagar': [17.7285, 83.305],
  'Madhurawada': [17.818, 83.353], 'NAD Junction': [17.743, 83.232], 'Jagadamba': [17.7126, 83.3015],
  'Seethammadhara': [17.744, 83.313]
};
const AREA_NAMES = Object.keys(AREAS);
const kmBetween = (a, b) => {
  const x = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * Math.PI / 180);
  return Math.hypot(x, b[0] - a[0]) * 111 * 1.3;
};
const RATE = { Bike: [25, 9], Auto: [30, 13], Car: [50, 18] };
const fareFor = (vehicle, pickup, drop) => {
  const [base, perKm] = RATE[vehicle];
  return Math.round((base + perKm * kmBetween(AREAS[pickup], AREAS[drop])) / 5) * 5;
};

const dateText = ms => new Date(ms).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const timeText = ms => new Date(ms).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

/* ---------------- Drivers ---------------- */

const DRIVER_ROWS = [
  // id, name, phone, vehicle, rating, status, area, lifetime rides
  ['YD-1001', 'Ravi Kumar', '9876543211', 'Bike', 4.8, 'Approved', 'MVP Colony', 245],
  ['YD-1002', 'Kiran Rao', '9876543213', 'Auto', 4.6, 'Approved', 'Gajuwaka', 180],
  ['YD-1003', 'Vamsi Krishna', '9876543215', 'Bike', 0, 'Pending', 'Beach Road', 0],
  ['YD-1004', 'Suresh Babu', '9876543217', 'Car', 4.9, 'Approved', 'Madhurawada', 320],
  ['YD-1005', 'Naveen Kumar', '9876543219', 'Bike', 4.5, 'Approved', 'Jagadamba', 120],
  ['YD-1006', 'Arjun Reddy', '9876543221', 'Auto', 4.7, 'Approved', 'MVP Colony', 95],
  ['YD-1007', 'Mahesh Babu', '9876544007', 'Bike', 4.7, 'Approved', 'Beach Road', 210],
  ['YD-1008', 'Srinivas Rao', '9876544008', 'Auto', 4.4, 'Approved', 'Dwaraka Nagar', 156],
  ['YD-1009', 'Ramesh Chandra', '9876544009', 'Car', 4.8, 'Approved', 'Beach Road', 288],
  ['YD-1010', 'Gopal Krishna', '9876544010', 'Bike', 4.3, 'Approved', 'RTC Complex', 134],
  ['YD-1011', 'Venkat Rao', '9876544011', 'Auto', 3.9, 'Blocked', 'Gajuwaka', 77],
  ['YD-1012', 'Chaitanya Varma', '9876544012', 'Car', 4.6, 'Approved', 'Seethammadhara', 192],
  ['YD-1013', 'Bhaskar Reddy', '9876544013', 'Bike', 4.5, 'Approved', 'NAD Junction', 101],
  ['YD-1014', 'Satish Kumar', '9876544014', 'Auto', 0, 'Pending', 'Madhurawada', 0],
  ['YD-1015', 'Ashok Reddy', '9876544015', 'Bike', 0, 'Pending', 'Gajuwaka', 0]
];

/* ---------------- Passengers ---------------- */

const PASSENGER_ROWS = [
  // id, name, phone, email, status, joined
  ['YP-1001', 'Arun Kumar', '9876543210', 'arun.kumar@gmail.com', 'Active', '12 Oct 2026'],
  ['YP-1002', 'Priya Sharma', '9876543212', 'priya.sharma@gmail.com', 'Active', '15 Oct 2026'],
  ['YP-1003', 'Sai Krishna', '9876543214', 'sai.krishna@gmail.com', 'Active', '18 Oct 2026'],
  ['YP-1004', 'Ananya Das', '9876543216', 'ananya.das@gmail.com', 'Active', '20 Oct 2026'],
  ['YP-1005', 'Rahul Verma', '9876543218', 'rahul.verma@gmail.com', 'Active', '22 Oct 2026'],
  ['YP-1006', 'Sneha Reddy', '9876543220', 'sneha.reddy@gmail.com', 'Active', '23 Oct 2026'],
  ['YP-1007', 'Meghana Rao', '9876543222', 'meghana.rao@gmail.com', 'Active', '25 Oct 2026'],
  ['YP-1008', 'Rohit Sharma', '9876543223', 'rohit.sharma@gmail.com', 'Active', '27 Oct 2026'],
  ['YP-1009', 'Deepa N', '9876543230', 'deepa.n@gmail.com', 'Active', '29 Oct 2026'],
  ['YP-1010', 'Karthik M', '9876543231', 'karthik.m@gmail.com', 'Active', '30 Oct 2026'],
  ['YP-1011', 'Anitha K', '9876543232', 'anitha.k@gmail.com', 'Active', '02 Nov 2026'],
  ['YP-1012', 'Vijay P', '9876543233', 'vijay.p@gmail.com', 'Active', '03 Nov 2026'],
  ['YP-1013', 'Mounika S', '9876543234', 'mounika.s@gmail.com', 'Active', '05 Nov 2026'],
  ['YP-1014', 'Harsha Vardhan', '9876543235', 'harsha.v@gmail.com', 'Suspended', '06 Nov 2026'],
  ['YP-1015', 'Lavanya T', '9876543236', 'lavanya.t@gmail.com', 'Active', '08 Nov 2026'],
  ['YP-1016', 'Manoj Kumar', '9876543237', 'manoj.kumar@gmail.com', 'Active', '10 Nov 2026'],
  ['YP-1017', 'Divya Prasad', '9876543238', 'divya.prasad@gmail.com', 'Active', '12 Nov 2026'],
  ['YP-1018', 'Pavan Kalyan', '9876543239', 'pavan.kalyan@gmail.com', 'Active', '15 Nov 2026'],
  ['YP-1019', 'Swetha B', '9876543240', 'swetha.b@gmail.com', 'Active', '18 Nov 2026'],
  ['YP-1020', 'Tarun Teja', '9876543241', 'tarun.teja@gmail.com', 'New', '03 Dec 2026']
];

const phoneOfPassenger = name => PASSENGER_ROWS.find(p => p[1] === name)?.[2] || '';
const driverRow = name => DRIVER_ROWS.find(d => d[1] === name);

/* ---------------- Rides ---------------- */

// Rides with a story (used by SOS, incidents, tasks, delays and support tickets).
const STORY = [
  ['YR-2001', 'Arun Kumar', 'Ravi Kumar', 'MVP Colony', 'Visakhapatnam Airport', 'Bike', 'UPI', 'Completed', 190],
  ['YR-2002', 'Priya Sharma', 'Kiran Rao', 'Gajuwaka', 'RTC Complex', 'Auto', 'Cash', 'Ongoing', 14],
  ['YR-2003', 'Sai Krishna', 'Vamsi Krishna', 'Beach Road', 'Dwaraka Nagar', 'Bike', 'UPI', 'Cancelled', 240],
  ['YR-2004', 'Ananya Das', 'Suresh Babu', 'Madhurawada', 'NAD Junction', 'Car', 'Card', 'Completed', 60 * 27],
  ['YR-2005', 'Rahul Verma', 'Naveen Kumar', 'Jagadamba', 'Seethammadhara', 'Bike', 'UPI', 'Ongoing', 31],
  ['YR-2006', 'Sneha Reddy', 'Arjun Reddy', 'MVP Colony', 'Gajuwaka', 'Auto', 'Cash', 'Completed', 300],
  ['YR-2007', 'Meghana Rao', '', 'Madhurawada', 'Beach Road', 'Auto', 'UPI', 'Pending', 7],
  ['YR-2008', 'Rohit Sharma', '', 'Gajuwaka', 'MVP Colony', 'Bike', 'Cash', 'Pending', 3],
  ['YR-2009', 'Deepa N', '', 'Seethammadhara', 'Visakhapatnam Airport', 'Car', 'Card', 'Pending', 1],
  ['YR-2101', 'Karthik M', 'Mahesh Babu', 'Beach Road', 'Seethammadhara', 'Bike', 'UPI', 'Ongoing', 9],
  ['YR-2102', 'Anitha K', 'Srinivas Rao', 'Dwaraka Nagar', 'Madhurawada', 'Auto', 'Cash', 'Ongoing', 18],
  ['YR-2103', 'Vijay P', 'Ramesh Chandra', 'Beach Road', 'Visakhapatnam Airport', 'Car', 'Card', 'Ongoing', 22],
  ['YR-2104', 'Mounika S', 'Gopal Krishna', 'RTC Complex', 'NAD Junction', 'Bike', 'UPI', 'Ongoing', 5]
];

const buildRide = ([id, passenger, driver, pickup, drop, vehicle, payment, status, agoMin]) => {
  const at = NOW - agoMin * MIN;
  const d = driver ? driverRow(driver) : null;
  return {
    id, passenger, passengerPhone: phoneOfPassenger(passenger),
    driver: driver || 'Not Assigned', driverPhone: d ? d[2] : 'N/A',
    pickup, drop, vehicle, fare: fareFor(vehicle, pickup, drop), payment,
    date: dateText(at), time: timeText(at), status, requestedAt: at
  };
};

// Older rides, spread over the last 7 days, so reports and earnings have real history.
const PAST_PASSENGERS = PASSENGER_ROWS.filter(p => p[4] !== 'New').map(p => p[1]);
const ACTIVE_DRIVERS = DRIVER_ROWS.filter(d => d[5] === 'Approved');
const PAST_RIDES = [];
for (let i = 0; i < 52; i += 1) {
  const driver = pick(ACTIVE_DRIVERS);
  const pickup = pick(AREA_NAMES);
  let drop = pick(AREA_NAMES);
  if (drop === pickup) drop = AREA_NAMES[(AREA_NAMES.indexOf(pickup) + 3) % AREA_NAMES.length];
  const status = rand() < 0.86 ? 'Completed' : 'Cancelled';
  const payment = pick(['UPI', 'UPI', 'Cash', 'Card']);
  const agoMin = 400 + Math.floor(rand() * 60 * 24 * 6.5);
  PAST_RIDES.push([`YR-${2010 + i}`, pick(PAST_PASSENGERS), driver[1], pickup, drop, driver[3], payment, status, agoMin]);
}
PAST_RIDES.sort((a, b) => b[8] - a[8]);

export const initialRideRecords = [...STORY, ...PAST_RIDES].map(buildRide);

/* ---------------- Exports that depend on the rides ---------------- */

export const initialPassengers = PASSENGER_ROWS.map(([id, name, phone, email, status, joined]) => {
  const own = initialRideRecords.filter(r => r.passenger === name);
  const done = own.filter(r => r.status === 'Completed');
  // Rides taken before the 7 days of records kept here
  const earlier = status === 'New' ? 0 : 6 + Math.floor(rand() * 20);
  return {
    id, name, phone, email, status, joined,
    rides: own.length + earlier,
    completedRides: done.length + earlier, cancelledRides: own.filter(r => r.status === 'Cancelled').length,
    totalSpent: done.reduce((sum, r) => sum + r.fare, 0) + earlier * 85,
    rideHistory: own.slice(0, 5).map(r => ({ id: r.id, date: r.date, amount: r.fare, status: r.status === 'Cancelled' ? 'Cancelled' : r.status === 'Completed' ? 'Completed' : r.status }))
  };
});

export const initialDrivers = DRIVER_ROWS.map(([id, name, phone, vehicle, rating, status, area, rides], index) => ({
  id, name, phone, vehicle, rating, status, area, rides,
  vehicleNumber: `AP39 ${vehicle === 'Car' ? 'CK' : vehicle === 'Auto' ? 'TA' : 'AB'} ${String(1000 + index * 37).slice(-4)}`
}));
