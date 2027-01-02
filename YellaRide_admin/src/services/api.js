// YellaRide Complete Frontend API Service Layer (Matches Java Spring Boot STS Backend Contract)
// Usage:
//   1. Add VITE_API_BASE_URL=http://localhost:8080 (or https://api.yellaride.com) in your root .env file.
//   2. Import { authApi, adminApi, opsApi, supportApi } from '../services/api';

import { apiRequest, buildQuery, isLiveApiEnabled, setAuthToken, clearAuthToken } from './apiClient';

export { isLiveApiEnabled, setAuthToken, clearAuthToken };

/* ==========================================================================
   1. AUTHENTICATION & 2-STEP OTP (Admin, Operations, Support)
   ========================================================================== */
export const authApi = {
  // Step 1: Verify role + username/email + password -> triggers SMS/Email OTP
  login: ({ role, identifier, password }) =>
    apiRequest('/api/auth/login', {
      method: 'POST',
      body: { role, identifier, password }
    }),

  // Step 2: Verify 6-digit OTP -> returns { token, user: { id, name, email, role } }
  verifyOtp: ({ challengeId, otp, keepSignedIn }) =>
    apiRequest('/api/auth/verify-otp', {
      method: 'POST',
      body: { challengeId, otp, keepSignedIn }
    }),

  resendOtp: ({ challengeId }) =>
    apiRequest('/api/auth/resend-otp', {
      method: 'POST',
      body: { challengeId }
    }),

  me: () => apiRequest('/api/auth/me'),

  logout: async () => {
    try {
      if (isLiveApiEnabled()) {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      }
    } finally {
      clearAuthToken();
    }
  }
};

/* ==========================================================================
   2. ADMIN WORKSPACE APIS (All 11 Admin Modules)
   ========================================================================== */
export const adminApi = {
  // Overview & Dashboard KPIs
  getOverview: (params = {}) => apiRequest(`/api/admin/overview${buildQuery(params)}`),

  // Passengers
  getPassengers: (params = {}) => apiRequest(`/api/admin/passengers${buildQuery(params)}`),
  createPassenger: data => apiRequest('/api/admin/passengers', { method: 'POST', body: data }),
  updatePassenger: (id, data) => apiRequest(`/api/admin/passengers/${id}`, { method: 'PUT', body: data }),
  updatePassengerStatus: (id, status) =>
    apiRequest(`/api/admin/passengers/${id}/status`, { method: 'PATCH', body: { status } }),

  // Drivers
  getDrivers: (params = {}) => apiRequest(`/api/admin/drivers${buildQuery(params)}`),
  updateDriver: (id, data) => apiRequest(`/api/admin/drivers/${id}`, { method: 'PUT', body: data }),
  updateDriverStatus: (id, status) =>
    apiRequest(`/api/admin/drivers/${id}/status`, { method: 'PATCH', body: { status } }),

  // Driver KYC Verification
  getKycApplications: (params = {}) => apiRequest(`/api/admin/kyc${buildQuery(params)}`),
  reviewKycDocument: (driverId, docKey, { status, reason }) =>
    apiRequest(`/api/admin/kyc/${driverId}/documents/${docKey}`, {
      method: 'PATCH',
      body: { status, reason }
    }),
  sendKycReminder: ({ driverIds, message }) =>
    apiRequest('/api/admin/kyc/reminders', { method: 'POST', body: { driverIds, message } }),

  // App Feedback & Reviews
  getFeedback: (params = {}) => apiRequest(`/api/admin/feedback${buildQuery(params)}`),
  replyFeedback: (reviewId, message) =>
    apiRequest(`/api/admin/feedback/${reviewId}/reply`, { method: 'POST', body: { message } }),
  resolveFeedback: reviewId =>
    apiRequest(`/api/admin/feedback/${reviewId}/resolve`, { method: 'PATCH' }),

  // Wallet & Transactions (Java Spring Boot + RazorpayX / Cashfree Payouts Contract)
  // Note: Only authorized ADMIN role manages financial transactions (no Super Admin role).
  // All outgoing mutations accept an idempotencyKey + OTP/MFA verification token and await
  // verified gateway webhook confirmation before mutating the confirmed ledger balance.
  getWalletOverview: (params = {}) => apiRequest(`/api/admin/wallet/overview${buildQuery(params)}`),
  getWalletTransactions: (params = {}) => apiRequest(`/api/admin/wallet/transactions${buildQuery(params)}`),
  requestWalletOtp: ({ actionType, amount, destinationId }) =>
    apiRequest('/api/admin/wallet/mfa/request-otp', {
      method: 'POST',
      body: { actionType, amount, destinationId }
    }),
  createWalletFunding: (data, idempotencyKey) =>
    apiRequest('/api/admin/wallet/funding', {
      method: 'POST',
      headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      body: data
    }),
  createWalletWithdrawal: (data, idempotencyKey) =>
    apiRequest('/api/admin/wallet/withdrawals', {
      method: 'POST',
      headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      body: data
    }),
  initiateDriverPayout: (data, idempotencyKey) =>
    apiRequest('/api/admin/wallet/driver-payouts', {
      method: 'POST',
      headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      body: data
    }),
  cancelWalletTransaction: (transactionId, reason) =>
    apiRequest(`/api/admin/wallet/transactions/${transactionId}/cancel`, {
      method: 'POST',
      body: { reason }
    }),
  reconcileWalletLedger: () =>
    apiRequest('/api/admin/wallet/reconcile', { method: 'POST' }),

  // Payments & Earnings
  getPayments: (params = {}) => apiRequest(`/api/admin/payments${buildQuery(params)}`),
  requestDriverSettlement: (driverId, { amount, note }) =>
    apiRequest(`/api/admin/payments/settlements/${driverId}`, {
      method: 'POST',
      body: { amount, note }
    }),

  // Pricing & Configuration
  getPricing: () => apiRequest('/api/admin/pricing'),
  savePricing: config => apiRequest('/api/admin/pricing', { method: 'PUT', body: config }),

  // Settings
  getSettings: () => apiRequest('/api/admin/settings'),
  saveSettings: settings => apiRequest('/api/admin/settings', { method: 'PUT', body: settings }),
  uploadProfilePhoto: file => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest('/api/admin/settings/photo', {
      method: 'POST',
      body: formData,
      isFormData: true
    });
  },

  // Permissions & Roles
  getPermissionUsers: (params = {}) => apiRequest(`/api/admin/permissions/users${buildQuery(params)}`),
  createPermissionUser: data => apiRequest('/api/admin/permissions/users', { method: 'POST', body: data }),
  updatePermissionUser: (id, data) =>
    apiRequest(`/api/admin/permissions/users/${id}`, { method: 'PUT', body: data }),

  // Activity Audit Log
  getActivityLog: (params = {}) => apiRequest(`/api/admin/activity-log${buildQuery(params)}`),

  // Notifications
  getNotifications: () => apiRequest('/api/notifications'),
  sendNotification: data => apiRequest('/api/notifications', { method: 'POST', body: data }),
  markNotificationRead: id => apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' })
};

/* ==========================================================================
   3. OPERATIONS WORKSPACE APIS (Live Rides, Dispatch, SOS, Fleet)
   ========================================================================== */
export const opsApi = {
  getOverview: () => apiRequest('/api/operations/overview'),
  getLiveRides: (params = {}) => apiRequest(`/api/operations/rides${buildQuery(params)}`),
  assignDriver: (rideId, driverId) =>
    apiRequest(`/api/operations/rides/${rideId}/assign`, { method: 'POST', body: { driverId } }),
  updateRideStatus: (rideId, { status, reason }) =>
    apiRequest(`/api/operations/rides/${rideId}/status`, { method: 'PATCH', body: { status, reason } }),
  getLiveDriverLocations: (params = {}) =>
    apiRequest(`/api/operations/live-map/drivers${buildQuery(params)}`),
  getSosAlerts: (params = {}) => apiRequest(`/api/operations/sos${buildQuery(params)}`),
  updateSosAlert: (sosId, data) => apiRequest(`/api/operations/sos/${sosId}`, { method: 'PATCH', body: data }),
  getIncidents: (params = {}) => apiRequest(`/api/operations/incidents${buildQuery(params)}`),
  createIncident: data => apiRequest('/api/operations/incidents', { method: 'POST', body: data }),
  getDocumentExpiry: (params = {}) => apiRequest(`/api/operations/document-expiry${buildQuery(params)}`),
  getReports: (params = {}) => apiRequest(`/api/operations/reports${buildQuery(params)}`)
};

/* ==========================================================================
   4. SUPPORT WORKSPACE APIS (Tickets, Complaints, Refunds, Lookup)
   ========================================================================== */
export const supportApi = {
  getOverview: () => apiRequest('/api/support/overview'),
  getTickets: (params = {}) => apiRequest(`/api/support/tickets${buildQuery(params)}`),
  createTicket: data => apiRequest('/api/support/tickets', { method: 'POST', body: data }),
  replyTicket: (ticketId, message) =>
    apiRequest(`/api/support/tickets/${ticketId}/replies`, { method: 'POST', body: { message } }),
  updateTicketStatus: (ticketId, data) =>
    apiRequest(`/api/support/tickets/${ticketId}`, { method: 'PATCH', body: data }),
  getComplaints: (params = {}) => apiRequest(`/api/support/complaints${buildQuery(params)}`),
  escalateComplaint: (complaintId, data) =>
    apiRequest(`/api/support/complaints/${complaintId}/escalate`, { method: 'POST', body: data }),
  getRefunds: (params = {}) => apiRequest(`/api/support/refunds${buildQuery(params)}`),
  createRefundRequest: data => apiRequest('/api/support/refunds', { method: 'POST', body: data }),
  decideRefund: (refundId, { decision, note }) =>
    apiRequest(`/api/support/refunds/${refundId}/decision`, {
      method: 'PATCH',
      body: { decision, note }
    }),
  lookupAccount: (params = {}) => apiRequest(`/api/support/lookup${buildQuery(params)}`),
  getKnowledgeBase: () => apiRequest('/api/support/knowledge-base'),
  getAuditLog: (params = {}) => apiRequest(`/api/support/audit-log${buildQuery(params)}`)
};
