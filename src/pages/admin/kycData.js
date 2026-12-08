// src/pages/admin/kycData.js
// KYC status rules in one place, so Driver KYC, Drivers and Overview always agree.

// vehicles: which vehicle types must provide it (leave out = everyone)
// hasExpiry: the document has a "valid till" date that is checked
export const documents = [
  { key: 'aadhaar', statusKey: 'aadhaarStatus', reasonKey: 'aadhaarReason', name: 'Aadhaar Card',     number: 'XXXX XXXX 1234',  icon: '🪪', type: 'GOVERNMENT IDENTITY' },
  { key: 'pan',     statusKey: 'panStatus',     reasonKey: 'panReason',     name: 'PAN Card',         number: 'ABCDE XXXX F',    icon: '📄', type: 'INCOME TAX DEPARTMENT' },
  { key: 'license', statusKey: 'licenseStatus', reasonKey: 'licenseReason', name: 'Driving Licence',  number: 'DL-XX-2026-XXXX', icon: '🚗', type: 'DRIVING LICENCE', hasExpiry: true },
  { key: 'rc',        statusKey: 'rcStatus',        reasonKey: 'rcReason',        name: 'Vehicle RC',        number: 'AP-31-XX-XXXX', icon: '📘', type: 'REGISTRATION CERTIFICATE', hasExpiry: true },
  { key: 'insurance', statusKey: 'insuranceStatus', reasonKey: 'insuranceReason', name: 'Vehicle Insurance', number: 'POL-XXXX-5678', icon: '🛡️', type: 'MOTOR INSURANCE', hasExpiry: true },
  { key: 'puc',       statusKey: 'pucStatus',       reasonKey: 'pucReason',       name: 'PUC Certificate',   number: 'PUC-XXXX-2026', icon: '🌿', type: 'POLLUTION UNDER CONTROL', hasExpiry: true },
  { key: 'selfie',    statusKey: 'selfieStatus',    reasonKey: 'selfieReason',    name: 'Profile Selfie',    number: 'Face photo',    icon: '🤳', type: 'MATCH WITH ID PHOTO' },
  { key: 'bank',      statusKey: 'bankStatus',      reasonKey: 'bankReason',      name: 'Bank Account',      number: 'A/C XXXXXX4321', icon: '🏦', type: 'PAYOUT DETAILS' },
  { key: 'permit',    statusKey: 'permitStatus',    reasonKey: 'permitReason',    name: 'Vehicle Permit',    number: 'PERMIT-XXXX',   icon: '📜', type: 'TRANSPORT PERMIT', hasExpiry: true, vehicles: ['Auto', 'Car'] },
  { key: 'fitness',   statusKey: 'fitnessStatus',   reasonKey: 'fitnessReason',   name: 'Fitness Certificate', number: 'FIT-XXXX',    icon: '🔧', type: 'VEHICLE FITNESS', hasExpiry: true, vehicles: ['Auto', 'Car'] }
];

// Reasons offered in the Reject dropdown
export const rejectionReasons = [
  'Image is blurry or unclear',
  'Name does not match other documents',
  'Document has expired',
  'Wrong document uploaded',
  'Document is incomplete or cropped',
  'Other (write a note)'
];

// Documents this driver must provide, based on vehicle type
export const MANDATORY_DOCUMENT_KEYS = ['aadhaar', 'pan', 'license', 'rc'];
export const getRequiredDocuments = () =>
  documents.filter(doc => MANDATORY_DOCUMENT_KEYS.includes(doc.key));
export const getOptionalDocuments = (record) =>
  documents.filter(doc => !MANDATORY_DOCUMENT_KEYS.includes(doc.key) &&
    (!doc.vehicles || doc.vehicles.includes(record.vehicle)));

// 'Expired' | 'Expiring soon' (within 30 days) | '' for a yyyy-mm-dd date
export const getExpiryState = (date) => {
  if (!date) return '';
  const days = (new Date(`${date}T23:59:59`) - new Date()) / 86400000;
  if (days < 0) return 'Expired';
  return days <= 30 ? 'Expiring soon' : '';
};

// Status of one document
export const getDocumentStatus = (record, doc) => {
  if (record[doc.key] !== 'Uploaded') return 'Not Uploaded';
  if (record[doc.statusKey]) return record[doc.statusKey];
  if (record.status === 'Verified') return 'Approved';
  if (record.status === 'Rejected' && doc.key === 'license') return 'Rejected';
  return 'Pending';
};

// Reason a document was rejected
export const getDocumentReason = (record, doc) =>
  record[doc.reasonKey] ||
  (record.status === 'Rejected' && doc.key === 'license' ? record.rejectionReason || '' : '');

// Overall KYC status: 'Awaiting Driver Upload' | 'Rejected' | 'Verified' | 'Resubmitted' | 'Pending Review'
export const getOverallStatus = (record) => {
  const required = getRequiredDocuments(record);
  if (!required.every((doc) => record[doc.key] === 'Uploaded')) return 'Awaiting Driver Upload';

  const statuses = required.map((doc) => getDocumentStatus(record, doc));

  if (statuses.includes('Rejected')) return 'Rejected';
  if (statuses.every((s) => s === 'Approved')) return 'Verified';
  if (statuses.includes('Resubmitted')) return 'Resubmitted';
  return 'Pending Review';
};

// Reasons a driver cannot go online. Empty list = allowed.
export const getOnlineBlockers = (record) => {
  const blockers = [];
  getRequiredDocuments(record).forEach((doc) => {
    if (record[doc.key] !== 'Uploaded') {
      blockers.push(`${doc.name} not uploaded`);
      return;
    }
    if (doc.hasExpiry && getExpiryState(record[`${doc.key}Expiry`]) === 'Expired') {
      blockers.push(`${doc.name} expired`);
      return;
    }
    const status = getDocumentStatus(record, doc);
    if (status !== 'Approved') blockers.push(`${doc.name} ${status.toLowerCase()}`);
  });
  return blockers;
};

// Names, phones and vehicles match initialDrivers in data/demoData.js
const record = (id, driver, phone, vehicle, date, statuses, extra = {}) => {
  const [aadhaarStatus, panStatus, licenseStatus] = statuses;
  const base = aadhaarStatus === 'Approved' && licenseStatus === 'Approved' ? 'Approved' : 'Pending';
  return {
    id, driver, phone, vehicle, date,
    aadhaar: aadhaarStatus ? 'Uploaded' : 'Not Uploaded',
    pan: panStatus ? 'Uploaded' : 'Not Uploaded',
    license: licenseStatus ? 'Uploaded' : 'Not Uploaded',
    aadhaarStatus, panStatus, licenseStatus,
    aadhaarHistory: [], panHistory: [], licenseHistory: [],

    rc: 'Uploaded', insurance: 'Uploaded', puc: 'Uploaded',
    selfie: 'Uploaded', bank: 'Uploaded', permit: 'Uploaded', fitness: 'Uploaded',
    rcStatus: base, insuranceStatus: base, pucStatus: base,
    selfieStatus: base, bankStatus: base, permitStatus: base, fitnessStatus: base,
    rcHistory: [], insuranceHistory: [], pucHistory: [],
    selfieHistory: [], bankHistory: [], permitHistory: [], fitnessHistory: [],

    licenseExpiry: '2031-06-30',
    rcExpiry: '2034-03-31',
    insuranceExpiry: '2027-08-15',
    pucExpiry: '2027-02-28',
    permitExpiry: '2030-03-31',
    fitnessExpiry: '2028-03-31',
    ...extra
  };
};

const ALL_APPROVED = ['Approved', 'Approved', 'Approved'];

export const initialKYC = [
  record('KYC-1001', 'Ravi Kumar', '+91 98765 43211', 'Bike', '28 Nov 2026', ALL_APPROVED),
  record('KYC-1002', 'Kiran Rao', '+91 98765 43213', 'Auto', '28 Nov 2026', ALL_APPROVED, { pucExpiry: '2026-11-20' }),
  record('KYC-1003', 'Vamsi Krishna', '+91 98765 43215', 'Bike', '30 Nov 2026', ['', 'Pending', 'Pending']),
  record('KYC-1004', 'Suresh Babu', '+91 98765 43217', 'Car', '29 Nov 2026', ALL_APPROVED, { insuranceExpiry: '2026-12-20' }),
  record('KYC-1005', 'Naveen Kumar', '+91 98765 43219', 'Bike', '29 Nov 2026', ALL_APPROVED),
  record('KYC-1006', 'Arjun Reddy', '+91 98765 43221', 'Auto', '30 Nov 2026', ALL_APPROVED),
  record('KYC-1007', 'Mahesh Babu', '+91 98765 44007', 'Bike', '01 Dec 2026', ALL_APPROVED),
  record('KYC-1008', 'Srinivas Rao', '+91 98765 44008', 'Auto', '01 Dec 2026', ALL_APPROVED),
  record('KYC-1009', 'Ramesh Chandra', '+91 98765 44009', 'Car', '01 Dec 2026', ALL_APPROVED),
  record('KYC-1010', 'Gopal Krishna', '+91 98765 44010', 'Bike', '02 Dec 2026', ALL_APPROVED),
  record('KYC-1011', 'Venkat Rao', '+91 98765 44011', 'Auto', '02 Dec 2026', ALL_APPROVED),
  record('KYC-1012', 'Chaitanya Varma', '+91 98765 44012', 'Car', '02 Dec 2026', ALL_APPROVED),
  record('KYC-1013', 'Bhaskar Reddy', '+91 98765 44013', 'Bike', '03 Dec 2026', ALL_APPROVED),
  record('KYC-1014', 'Satish Kumar', '+91 98765 44014', 'Auto', '04 Dec 2026', ['Pending', 'Pending', 'Pending']),
  record('KYC-1015', 'Ashok Reddy', '+91 98765 44015', 'Bike', '04 Dec 2026', ['Pending', 'Pending', 'Pending'])
];
