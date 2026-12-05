// src/pages/admin/vehicleData.js
// Dummy vehicle details for the demo. Replace with the backend API later.
// Expiry dates and document statuses come from kycData.js, so they are not repeated here.
import { getRequiredDocuments, getDocumentStatus, getExpiryState } from './kycData';

export const VEHICLE_TYPES = ['Bike', 'Auto', 'Car'];

// Keyed by driver name (same names as kycData.js and demoData.js)
const vehicles = {
  'Ravi Kumar':      { brand: 'Hero',    model: 'Splendor Plus', color: 'Black',        year: 2022, fuel: 'Petrol', seats: 1, number: 'AP39 AB 1000' },
  'Kiran Rao':       { brand: 'Bajaj',   model: 'RE Compact',    color: 'Yellow',       year: 2021, fuel: 'CNG',    seats: 3, number: 'AP39 TA 1037' },
  'Vamsi Krishna':   { brand: 'Honda',   model: 'Shine',         color: 'Red',          year: 2023, fuel: 'Petrol', seats: 1, number: 'AP39 AB 1074' },
  'Suresh Babu':     { brand: 'Maruti',  model: 'Swift Dzire',   color: 'White',        year: 2023, fuel: 'Diesel', seats: 4, number: 'AP39 CK 1111', category: 'Sedan' },
  'Naveen Kumar':    { brand: 'TVS',     model: 'Jupiter',       color: 'Blue',         year: 2022, fuel: 'Petrol', seats: 1, number: 'AP39 AB 1148' },
  'Arjun Reddy':     { brand: 'Piaggio', model: 'Ape City',      color: 'Green Yellow', year: 2020, fuel: 'CNG',    seats: 3, number: 'AP39 TA 1185' },
  'Mahesh Babu':     { brand: 'Bajaj',   model: 'Pulsar 150',    color: 'Blue',         year: 2022, fuel: 'Petrol', seats: 1, number: 'AP39 AB 1222' },
  'Srinivas Rao':    { brand: 'Bajaj',   model: 'RE',            color: 'Yellow',       year: 2021, fuel: 'CNG',    seats: 3, number: 'AP39 TA 1259' },
  'Ramesh Chandra':  { brand: 'Toyota',  model: 'Etios',         color: 'White',        year: 2022, fuel: 'Petrol', seats: 4, number: 'AP39 CK 1296', category: 'Sedan' },
  'Gopal Krishna':   { brand: 'TVS',     model: 'Apache RTR',    color: 'Red',          year: 2023, fuel: 'Petrol', seats: 1, number: 'AP39 AB 1333' },
  'Venkat Rao':      { brand: 'Piaggio', model: 'Ape City',      color: 'Green Yellow', year: 2019, fuel: 'CNG',    seats: 3, number: 'AP39 TA 1370' },
  'Chaitanya Varma': { brand: 'Hyundai', model: 'Xcent',         color: 'Silver',       year: 2021, fuel: 'Diesel', seats: 4, number: 'AP39 CK 1407', category: 'Sedan' },
  'Bhaskar Reddy':   { brand: 'Hero',    model: 'HF Deluxe',     color: 'Black',        year: 2021, fuel: 'Petrol', seats: 1, number: 'AP39 AB 1444' },
  'Satish Kumar':    { brand: 'Bajaj',   model: 'RE Compact',    color: 'Green Yellow', year: 2024, fuel: 'CNG',    seats: 3, number: 'AP39 TA 1481' },
  'Ashok Reddy':     { brand: 'Honda',   model: 'Activa',        color: 'Grey',         year: 2024, fuel: 'Petrol', seats: 1, number: 'AP39 AB 1518' }
};

export const getVehicle = (driverName) => vehicles[driverName] || null;

const VEHICLE_DOC_KEYS = ['rc', 'insurance', 'puc', 'permit', 'fitness'];

// Vehicle documents for one KYC record, with status and expiry
export const getVehicleDocuments = (record) => {
  if (!record) return [];
  return getRequiredDocuments(record)
    .filter((doc) => VEHICLE_DOC_KEYS.includes(doc.key))
    .map((doc) => {
      const expiry = record[`${doc.key}Expiry`] || '';
      return {
        key: doc.key,
        name: doc.name,
        expiry,
        expiryState: getExpiryState(expiry),
        status: getDocumentStatus(record, doc)
      };
    });
};

// 'Verified' | 'Pending' | 'Rejected' | 'Expired' | 'Not Submitted'
export const getVehicleStatus = (record) => {
  const docs = getVehicleDocuments(record);
  if (docs.length === 0) return 'Not Submitted';
  if (docs.some((d) => d.expiryState === 'Expired')) return 'Expired';
  if (docs.some((d) => d.status === 'Rejected')) return 'Rejected';
  return docs.every((d) => d.status === 'Approved') ? 'Verified' : 'Pending';
};

// How many drivers have a document that is expired or expiring within 30 days
export const countExpiryAlerts = (records) =>
  records.filter((record) =>
    getRequiredDocuments(record).some(
      (doc) => doc.hasExpiry && getExpiryState(record[`${doc.key}Expiry`])
    )
  ).length;