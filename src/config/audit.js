// src/config/audit.js
// One activity log for the whole dashboard: who did what, and when.
// BACKEND: POST /api/audit to write, GET /api/audit to read. The server should write it, not the browser.

const KEY = 'yellaride_audit';
const MAX_ENTRIES = 300;

// Sample entries shown until the log is cleared. They match the demo data.
const HOUR = 60 * 60 * 1000;
const sample = (id, hoursAgo, area, text, by = 'Admin User', role = 'ADMIN') => ({
  id: `sample-${id}`, at: Date.now() - hoursAgo * HOUR, by, role, area, text
});
const OPS = ['Operations Manager', 'OPERATIONS_MANAGER'];
const SUPPORT = ['Support Agent', 'SUPPORT_AGENT'];
const SAMPLE_ENTRIES = [
  sample(1, 2, 'KYC', 'Driving Licence marked Approved for Chaitanya Varma (KYC-1012)'),
  sample(7, 3, 'Rides', 'YR-2003: Ride cancelled (Passenger): Booked by mistake', ...OPS),
  sample(8, 4, 'Support', 'TKT-1004 marked Resolved — Complaint reviewed with the driver', ...SUPPORT),
  sample(2, 5, 'Privacy', 'Viewed phone number of Ravi Kumar (YD-1001)'),
  sample(3, 22, 'Drivers', 'Driver blocked: Venkat Rao (YD-1011) — Repeated passenger complaints'),
  sample(4, 27, 'Passengers', 'Passenger suspended: Harsha Vardhan (YP-1014) — Repeated late cancellations'),
  sample(5, 49, 'Pricing', 'Visakhapatnam plan: 15% commission → ₹29/day pass'),
  sample(6, 73, 'Staff', 'Disabled Former Employee')
];

export function readAudit() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list : SAMPLE_ENTRIES;
  } catch {
    return SAMPLE_ENTRIES;
  }
}

export function logAction(user, text, area = 'Admin') {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    by: user?.name || 'Unknown',
    role: user?.role || '',
    area,
    text
  };

  try {
    localStorage.setItem(KEY, JSON.stringify([entry, ...readAudit()].slice(0, MAX_ENTRIES)));
  } catch {
    // the log is a convenience in the demo
  }
}

export function clearAudit() {
  localStorage.setItem(KEY, '[]');
}
