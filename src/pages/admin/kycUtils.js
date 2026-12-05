// src/pages/admin/kycUtils.js
// KYC status rules in one place, so Driver KYC, Drivers and Overview always agree.

export const documents = [
  { key: 'aadhaar', statusKey: 'aadhaarStatus', reasonKey: 'aadhaarReason', name: 'Aadhaar Card',    number: 'XXXX XXXX 1234',  icon: '🪪', type: 'GOVERNMENT IDENTITY' },
  { key: 'pan',     statusKey: 'panStatus',     reasonKey: 'panReason',     name: 'PAN Card',        number: 'ABCDE XXXX F',    icon: '📄', type: 'INCOME TAX DEPARTMENT' },
  { key: 'license', statusKey: 'licenseStatus', reasonKey: 'licenseReason', name: 'Driving Licence', number: 'DL-XX-2026-XXXX', icon: '🚗', type: 'DRIVING LICENCE' }
];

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
  if (!documents.every((doc) => record[doc.key] === 'Uploaded')) return 'Awaiting Driver Upload';

  const statuses = documents.map((doc) => getDocumentStatus(record, doc));

  if (statuses.includes('Rejected')) return 'Rejected';
  if (statuses.every((s) => s === 'Approved')) return 'Verified';
  if (statuses.includes('Resubmitted')) return 'Resubmitted';
  return 'Pending Review';
};