export const OPERATIONS_PAGES = [
  'Operations Overview',
  'Live Ride Monitoring',
  'Live Map & Location Tracking',
  'Driver Monitoring',
  'Route & ETA Monitoring',
  'DemandRadar',
  'Ride Management',
  'Driver Dispatch & Allocation',
  'AI Driver Matching Monitor',
  'Scheduling & Shared Rides',
  'Ride Delay Management',
  'Cancellation Management',
  'Passenger Management',
  'SOS & Emergency Management',
  'Incident Management',
  'Driver Performance Monitoring',
  'Operational Reports & Analytics',
  'Notifications & Alerts',
  'Operations Team & Task Management',
  // Existing pages that are not in the TL's 20 modules (kept so nothing is lost)
  'Fleet & Vehicle Operations',
  'Document Expiry'
];

const ADMIN_PAGES = [
  'Overview',
  'Passengers',
  'Drivers',
  'Driver KYC',
  'Wallet & Transactions',
  'Payments & Earnings',
  'Pricing & Configuration',
  'Settings',
  'Permissions',
  'Activity Log'
];

export const ROLE_PERMISSIONS = {
  ADMIN: ADMIN_PAGES,

  OPERATIONS_MANAGER: OPERATIONS_PAGES,

  SUPPORT_AGENT: [
    'Support & Complaints',
    'Support Overview', 'Support Tickets', 'Complaints Management',
    'Resolution Tracking', 'Call Center', 'Passenger Support',
    'Driver Support', 'Knowledge Base / FAQs', 'Support Reports',
    'Feedback Analytics', 'AI Support Chatbot'
  ]
};

export function hasPageAccess(role, page) {
  return ROLE_PERMISSIONS[role]?.includes(page) ?? false;
}