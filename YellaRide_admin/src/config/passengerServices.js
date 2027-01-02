// YellaRide Passenger App — Canonical Services, Parcel Specs, Payments & Help Categories
// Mirrors the Passenger React Native mobile app configuration 1:1.

export const PASSENGER_SERVICES = [
  'Auto',
  'Parcel',
  'Shared Autos',
  'Bike',
  'Bike Lite',
  'Cab Premium',
  'Auto Priority'
];

export const PARCEL_TYPES = [
  'Documentation',
  'Food',
  'Clothes',
  'Electronics',
  'Others'
];

// Exact Passenger App Parcel Weight & Vehicle Rules:
// - Below 10 kg  -> Bike / Bike Lite
// - 10 to 30 kg  -> Auto / Auto Priority
export const PARCEL_WEIGHT_SLABS = [
  { label: 'Up to 2 kg', vehicleClass: 'Bike', rangeLabel: 'Below 10 kg (Bike)' },
  { label: '2 to 5 kg', vehicleClass: 'Bike', rangeLabel: 'Below 10 kg (Bike)' },
  { label: '5 to 10 kg', vehicleClass: 'Bike', rangeLabel: 'Below 10 kg (Bike)' },
  { label: '10 to 30 kg', vehicleClass: 'Auto', rangeLabel: '10 to 30 kg (Auto)' }
];

export function parcelVehicleRuleFor(weightSlab) {
  return weightSlab === '10 to 30 kg' ? 'Auto (10–30 kg)' : 'Bike (< 10 kg)';
}

export const PAYMENT_METHODS = ['Wallet', 'UPI', 'Cash'];

export const GENDER_OPTIONS = ['Female', 'Male', 'Other', 'Prefer not to say'];

export const HELP_CATEGORIES = [
  'Ride & Fare Issues',
  'Payment Issues',
  'Captain & Vehicle Issues',
  'Parcel Issues',
  'App Not Working',
  'Others'
];

export const HELP_CHANNELS = ['Raise a Ticket', 'Call Support'];

export const INITIAL_PARCEL_ORDERS = [
  {
    id: 'PCL-4001',
    passengerId: 'PAX-1001',
    passengerName: 'Priya Sharma',
    phone: '9876543210',
    pickup: 'MVP Colony Sector 4',
    drop: 'Dwaraka Nagar Bus Complex',
    parcelType: 'Documentation',
    weightSlab: 'Up to 2 kg',
    service: 'Bike Lite',
    paymentMethod: 'UPI',
    fare: 65,
    status: 'Delivered',
    date: '2026-12-18',
    receiver: 'Raghavendra Office Desk'
  },
  {
    id: 'PCL-4002',
    passengerId: 'PAX-1003',
    passengerName: 'Neha Reddy',
    phone: '9876543212',
    pickup: 'Siripuram Junction',
    drop: 'Rushikonda IT Park',
    parcelType: 'Food',
    weightSlab: 'Up to 2 kg',
    service: 'Bike',
    paymentMethod: 'Wallet',
    fare: 85,
    status: 'In Transit',
    date: '2026-12-19',
    receiver: 'Anitha K.'
  },
  {
    id: 'PCL-4003',
    passengerId: 'PAX-1005',
    passengerName: 'Ananya Das',
    phone: '9876543214',
    pickup: 'Madhurawada Kommadi',
    drop: 'Seethammadhara HB Colony',
    parcelType: 'Clothes',
    weightSlab: '2 to 5 kg',
    service: 'Bike',
    paymentMethod: 'UPI',
    fare: 120,
    status: 'Picked Up',
    date: '2026-12-19',
    receiver: 'Sravani Boutique'
  },
  {
    id: 'PCL-4004',
    passengerId: 'PAX-1002',
    passengerName: 'Arun Kumar',
    phone: '9876543211',
    pickup: 'Gajuwaka Main Road',
    drop: 'Jagadamba Centre',
    parcelType: 'Electronics',
    weightSlab: '5 to 10 kg',
    service: 'Bike',
    paymentMethod: 'Cash',
    fare: 155,
    status: 'Pending Pickup',
    date: '2026-12-19',
    receiver: 'Sai Tech Services'
  },
  {
    id: 'PCL-4005',
    passengerId: 'PAX-1009',
    passengerName: 'Deepa Nair',
    phone: '9876543218',
    pickup: 'Beach Road RK Beach',
    drop: 'NAD Kotha Road',
    parcelType: 'Documentation',
    weightSlab: 'Up to 2 kg',
    service: 'Bike Lite',
    paymentMethod: 'Wallet',
    fare: 75,
    status: 'Delivered',
    date: '2026-12-17',
    receiver: 'HDFC Regional Branch'
  },
  {
    id: 'PCL-4006',
    passengerId: 'PAX-1007',
    passengerName: 'Sneha Patel',
    phone: '9876543216',
    pickup: 'MVP Colony Double Road',
    drop: 'Gajuwaka Auto Nagar',
    parcelType: 'Others',
    weightSlab: '10 to 30 kg',
    service: 'Auto',
    paymentMethod: 'UPI',
    fare: 260,
    status: 'Delivered',
    date: '2026-12-16',
    receiver: 'Kiran Hardware Store'
  },
  {
    id: 'PCL-4007',
    passengerId: 'PAX-1010',
    passengerName: 'Manoj Reddy',
    phone: '9876543219',
    pickup: 'Madhurawada PM Palem',
    drop: 'Visakhapatnam Railway Station',
    parcelType: 'Electronics',
    weightSlab: '10 to 30 kg',
    service: 'Auto Priority',
    paymentMethod: 'Cash',
    fare: 295,
    status: 'In Transit',
    date: '2026-12-19',
    receiver: 'Suresh Travels Counter'
  },
  {
    id: 'PCL-4008',
    passengerId: 'PAX-1011',
    passengerName: 'Swathi Devi',
    phone: '9876543220',
    pickup: 'Dwaraka Nagar 3rd Lane',
    drop: 'Maddilapalem',
    parcelType: 'Food',
    weightSlab: '2 to 5 kg',
    service: 'Bike Lite',
    paymentMethod: 'Wallet',
    fare: 90,
    status: 'Cancelled',
    date: '2026-12-15',
    receiver: 'Lakshmi Home Kitchen'
  }
];
