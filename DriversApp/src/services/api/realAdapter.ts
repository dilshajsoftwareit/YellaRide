import {
  AppNotification,
  AuthTokens,
  BankAccount,
  ChatMessage,
  CoinState,
  Document,
  DocumentType,
  Driver,
  EmergencyContact,
  KycStatus,
  Offer,
  Payout,
  ReferralRecord,
  Reward,
  Ride,
  Streak,
  StreakState,
  Ticket,
  WalletTx,
} from '../../types';
import { HttpClient } from './httpClient';
import { AuthVerifyResult, BackendAdapter, BankUpdateResponse, TrainingCompletionResponse, VehicleAssignmentResponse } from './types';

export function createRealAdapter(apiUrl: string): BackendAdapter {
  const http = new HttpClient(apiUrl);

  return {
    mode: 'real',
    auth: {
      changeContact: (body) =>
        http.request('/api/v1/auth/contact/change', { method: 'POST', body }),
      sendOtp: (mobile) =>
        http.request('/api/v1/auth/otp/send', {
          method: 'POST',
          body: mobile.includes('@') ? { email: mobile } : { mobile },
          skipAuth: true,
        }),
      async verifyOtp(mobile, otp) {
        const res = await http.request<AuthVerifyResult>('/api/v1/auth/otp/verify', {
          method: 'POST',
          body: mobile.includes('@') ? { email: mobile, otp } : { mobile, otp },
          skipAuth: true,
        });
        await http.saveTokens(res.tokens);
        return res;
      },
      register: (payload) =>
        http.request('/api/v1/auth/register', { method: 'POST', body: payload, skipAuth: true }),
      refreshToken: (refreshToken) =>
        http.request<AuthTokens>('/api/v1/auth/refresh', {
          method: 'POST',
          body: { refreshToken },
          skipAuth: true,
        }),
      async logout() {
        try {
          await http.request('/api/v1/auth/logout', { method: 'POST' });
        } finally {
          await http.clearTokens();
        }
      },
    },
    driver: {
      getProfile: () => http.request<Driver>('/api/v1/driver/profile'),
      updatePersonalDetails: async (patch) => {
        if (patch.gender !== undefined && !['male', 'female', 'other', 'prefer_not_to_say'].includes(patch.gender)) {
          throw new Error('INVALID_PROFILE_GENDER');
        }
        return http.request<Driver>('/api/v1/driver/profile', { method: 'PATCH', body: patch });
      },
      async updateVehicle(vehicle) {
        if (!vehicle.id?.trim()) throw new Error('VEHICLE_ID_REQUIRED');
        const assigned = await http.request<VehicleAssignmentResponse>('/api/v1/driver/vehicle', {
          method: 'PUT', body: { vehicleId: vehicle.id },
        });
        if (assigned?.vehicleId !== vehicle.id) throw new Error('VEHICLE_ASSIGNMENT_NOT_CONFIRMED');
        return vehicle;
      },
      async updateBankAccount(bank) {
        const { mode, accountHolder, accountNumber, ifscCode, bankName, branchName, upiId } = bank;
        const saved = await http.request<BankUpdateResponse>('/api/v1/driver/bank', {
          method: 'PUT', body: { mode, accountHolder, accountNumber, ifscCode, bankName, branchName, upiId },
        });
        const result: BankAccount = {
          mode, accountHolder, ifscCode, bankName, branchName,
          maskedAccountNumber: saved.maskedAccountNumber ?? undefined,
          maskedUpiId: saved.maskedUpiId ?? undefined,
          verified: saved.verified === true,
        };
        return result;
      },
      getDocuments: () => http.request<Document[]>('/api/v1/driver/documents'),
      sendDocumentOtp: (type: DocumentType) =>
        http.request<{ maskedMobile?: string }>(`/api/v1/driver/documents/${type}/otp/send`, {
          method: 'POST',
        }),
      async verifyDocumentOtp(type: DocumentType, otp: string) {
        const result = await http.request<{ verified: boolean }>(
          `/api/v1/driver/documents/${type}/otp/verify`,
          { method: 'POST', body: { otp } },
        );
        return result.verified;
      },
      uploadDocument(
        type: DocumentType,
        fileUri: string,
        docNumber?: string,
        issuingState?: string,
      ) {
        const form = new FormData();
        form.append('type', type);
        if (docNumber) form.append('documentNumber', docNumber);
        if (issuingState) form.append('issuingState', issuingState);
        form.append('file', {
          uri: fileUri,
          name: `${type}.jpg`,
          type: 'image/jpeg',
        } as unknown as Blob);
        return http.request<Document>('/api/v1/driver/documents', {
          method: 'POST',
          body: form,
        });
      },
      uploadSelfie(fileUri: string) {
        const form = new FormData();
        form.append('selfie', {
          uri: fileUri,
          name: 'selfie.jpg',
          type: 'image/jpeg',
        } as unknown as Blob);
        return http.request<{ selfieUri: string }>('/api/v1/driver/selfie', {
          method: 'POST',
          body: form,
        });
      },
      submitKycForReview: () =>
        http.request<{ kycStatus: KycStatus }>('/api/v1/driver/kyc/submit', { method: 'POST' }),
      completeTraining: () =>
        http.request<TrainingCompletionResponse>('/api/v1/driver/training/complete', { method: 'POST' }),
      setOnlineStatus: (online) =>
        http.request<{ isOnline: boolean }>('/api/v1/driver/availability', {
          method: 'PATCH',
          body: { online },
        }),
    },
    rides: {
      getRideHistory: () => http.request<Ride[]>('/api/v1/driver/rides'),
      simulateIncomingRequest: () =>
        http.request<Ride>('/api/v1/driver/rides/next', { method: 'GET' }),
      acceptRide: (rideId) =>
        http.request<Ride>(`/api/v1/rides/${rideId}/accept`, { method: 'POST' }),
      declineRide: (rideId) =>
        http.request<void>(`/api/v1/rides/${rideId}/decline`, { method: 'POST' }),
      markArrived: (rideId) =>
        http.request<Ride>(`/api/v1/rides/${rideId}/arrive`, { method: 'POST' }),
      verifyAndStartRide: (rideId, codeOrOtp) =>
        http.request<Ride>(`/api/v1/rides/${rideId}/start`, {
          method: 'POST',
          body: { codeOrOtp },
        }),
      syncSharedRideState: (rideId, sharedRide) =>
        http.request<Ride>(`/api/v1/rides/${encodeURIComponent(rideId)}/shared/sync`, {
          method: 'POST',
          body: { sharedRide },
          retries: 0,
        }),
      completeRideStop: (rideId, stopId, routeRevision) =>
        http.request<Ride>(
          `/api/v1/rides/${encodeURIComponent(rideId)}/stops/${encodeURIComponent(stopId)}/complete`,
          {
            method: 'POST',
            body: { routeRevision },
          },
        ),
      completeRide: (rideId) =>
        http.request<Ride>(`/api/v1/rides/${rideId}/complete`, { method: 'POST' }),
      confirmPayment: (rideId, _simulateFailure, paymentMethodOverride) =>
        http.request<Ride>(`/api/v1/rides/${rideId}/payment/confirm`, {
          method: 'POST',
          body: paymentMethodOverride ? { paymentMethod: paymentMethodOverride } : undefined,
        }),
      finalizeRide: (rideId) =>
        http.request<Ride>(`/api/v1/rides/${rideId}/finalize`, { method: 'POST' }),
      validateQueuedRide: (rideId) =>
        http.request<{ valid: boolean; reason?: string }>(`/api/v1/rides/${rideId}/status`),
      registerScheduledActiveRide: async (ride) => ride,
      rateRider: (rideId, rating, tags, comment) =>
        http.request<Ride>(`/api/v1/rides/${rideId}/rate`, {
          method: 'POST',
          body: { rating, tags, comment },
        }),
      cancelRide: (rideId, reason, isNoShow) =>
        http.request<Ride>(`/api/v1/rides/${rideId}/cancel`, {
          method: 'POST',
          body: { reason, isNoShow },
        }),
    },
    wallet: {
      getWalletSummary: () =>
        http.request<{ balance: number; transactions: WalletTx[]; payouts: Payout[] }>(
          '/api/v1/driver/wallet',
        ),
      addFunds: (amount, methodLabel) =>
        http.request<{ balance: number; transaction: WalletTx }>('/api/v1/driver/wallet/topup', {
          method: 'POST',
          body: { amount, methodLabel },
        }),
      withdrawFunds: (amount, destination) =>
        http.request<{ payout: Payout; transaction: WalletTx }>('/api/v1/driver/wallet/withdraw', {
          method: 'POST',
          body: { amount, destination },
        }),
    },
    rewards: {
      getRewardsData: () =>
        http.request<{
          streak: Streak;
          offers: Offer[];
          rewards: Reward[];
          referrals: ReferralRecord[];
        }>('/api/v1/driver/rewards'),
      getStreakState: () => http.request<StreakState>('/api/v1/driver/streaks'),
      getCoinLedger: () => http.request<CoinState>('/api/v1/driver/coins'),
      setStreakOptIn: (optedIn) =>
        http.request<StreakState>('/api/v1/driver/streaks/opt-in', {
          method: 'PUT',
          body: { optedIn },
        }),
    },
    safety: {
      triggerSos: (rideId, coords) =>
        http.request<{ incidentId: string }>('/api/v1/safety/sos', {
          method: 'POST',
          body: { rideId, ...coords },
        }),
      shareLiveTrip: (rideId) =>
        http.request<{ shareUrl: string }>(`/api/v1/rides/${rideId}/share`, { method: 'POST' }),
      getEmergencyContacts: () =>
        http.request<EmergencyContact[]>('/api/v1/driver/emergency-contacts'),
      saveEmergencyContact: (contact) =>
        http.request<EmergencyContact[]>('/api/v1/driver/emergency-contacts', {
          method: 'PUT',
          body: contact,
        }),
      deleteEmergencyContact: (contactId) =>
        http.request<EmergencyContact[]>(`/api/v1/driver/emergency-contacts/${contactId}`, {
          method: 'DELETE',
        }),
      reportSafetyIssue: (subject, description) =>
        http.request<{ reportId: string }>('/api/v1/safety/report', {
          method: 'POST',
          body: { subject, description },
        }),
    },
    support: {
      getTickets: () => http.request<Ticket[]>('/api/v1/support/tickets'),
      createTicket: (subject, category, message) =>
        http.request<Ticket>('/api/v1/support/tickets', {
          method: 'POST',
          body: { subject, category, message },
        }),
      replyTicket: (ticketId, text) =>
        http.request<Ticket>(`/api/v1/support/tickets/${ticketId}/messages`, {
          method: 'POST',
          body: { text },
        }),
    },
    chat: {
      getMessages: (rideId) => http.request<ChatMessage[]>(`/api/v1/rides/${rideId}/chat`),
      sendMessage: (rideId, text) =>
        http.request<ChatMessage>(`/api/v1/rides/${rideId}/chat`, {
          method: 'POST',
          body: { text },
        }),
    },
    notifications: {
      getNotifications: () => http.request<AppNotification[]>('/api/v1/driver/notifications'),
      markAsRead: (id) =>
        http.request<void>(`/api/v1/driver/notifications/${id}/read`, { method: 'POST' }),
    },
  };
}
