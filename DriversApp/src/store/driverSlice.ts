import { apiService } from '../services/api';
import { identityApi } from '../services/identity';
import { kycService } from '../services/kyc';
import { livenessApi } from '../services/kyc/livenessProvider';
import { profileApi } from '../services/profile';
import { secureStorage } from '../services/storage/secureStorage';
import { initialDocuments } from '../mocks/defaults';
import { KycStatus } from '../types';
import { checkPhoneChangeEligibility } from '../utils/profileHelpers';
import { cleanupTempPhotoUri, prepareLivePhotoForUpload } from '../utils/profilePhoto';
import { requiresGoOfflineCancelConfirm } from '../utils/rideStateMachine';
import { findImminentOnlineBlockingScheduledRide } from '../utils/scheduledRideStateMachine';
import { maskDocumentNumber } from '../utils/validators';
import { AppSliceCreator, DriverSlice } from './types';
import { useWalletPrototypeStore } from './walletPrototypeStore';

export const createDriverSlice: AppSliceCreator<DriverSlice> = (set, get) => ({
  driver: null,
  documents: initialDocuments.map((document) => ({
    ...document,
    documentNumber: document.documentNumber
      ? maskDocumentNumber(document.documentNumber)
      : undefined,
  })),
  permissions: {
    locationForeground: 'undetermined',
    locationBackground: 'undetermined',
    camera: 'undetermined',
    notifications: 'undetermined',
  },
  coords: { latitude: 17.789, longitude: 83.379, heading: 0 },
  notifications: [],
  dismissedNotificationIds: [],
  emergencyContacts: [],
  digitalIdCache: null,

  updatePermissions: (patch) =>
    set((state) => ({
      permissions: { ...state.permissions, ...patch },
    })),

  setCoords: (coords) => set({ coords }),

  async updatePersonalDetails(patch) {
    const updated = await apiService.driver.updatePersonalDetails(patch);
    set((state) => ({
      driver: state.driver ? { ...state.driver, ...updated, ...patch, language: state.language } : { ...updated, language: state.language },
    }));
  },

  async updateDriverProfile(patch) {
    const driver = get().driver;
    if (!driver) throw new Error('DRIVER_SESSION_MISSING');
    const saved = await profileApi.updateProfile({
      driverId: driver.id,
      name: patch.name,
      email: patch.email,
      emergencyContactPhone: patch.emergencyContactPhone,
      language: patch.language,
    });
    if (patch.language && patch.language !== get().language) {
      await get().setLanguage(patch.language);
    }
    set((state) => ({
      driver: state.driver
        ? {
            ...state.driver,
            name: saved.name,
            email: saved.email,
            emergencyContactPhone: saved.emergencyContactPhone,
            language: state.language,
          }
        : null,
    }));
    const wallet = useWalletPrototypeStore.getState();
    if (wallet.driver.id === driver.id) {
      useWalletPrototypeStore.setState({
        driver: { ...wallet.driver, name: saved.name },
      });
    }
  },

  async requestPhoneChange(input) {
    const driver = get().driver;
    if (!driver) {
      return { ok: false, errorReason: 'Session expired. Sign in again.' };
    }
    const wallet = useWalletPrototypeStore.getState();
    const eligible = checkPhoneChangeEligibility({
      withdrawals: wallet.withdrawals,
      paymentOrders: wallet.paymentOrders,
    });
    if (!eligible.allowed) {
      return { ok: false, errorReason: eligible.reason };
    }
    const res = await profileApi.requestPhoneChange({
      driverId: driver.id,
      currentMobile: driver.mobile,
      newMobile: input.newMobile,
      reauthMode: input.reauthMode,
      pin: input.pin,
      oldChallengeId: input.oldChallengeId,
      oldOtp: input.oldOtp,
      nowMs: input.nowMs,
    });
    if (!res.ok || !res.newPhoneChallenge) {
      return {
        ok: false,
        errorReason: res.errorReason ?? 'Could not initiate phone number change.',
      };
    }
    return {
      ok: true,
      challengeId: res.newPhoneChallenge.challengeId,
      cooldownSeconds: res.newPhoneChallenge.cooldownSeconds,
      devOtpPreview: res.newPhoneChallenge.devOtpPreview,
    };
  },

  async confirmPhoneChange(input) {
    const driver = get().driver;
    if (!driver) {
      return { ok: false, errorReason: 'Session expired. Sign in again.' };
    }
    const wallet = useWalletPrototypeStore.getState();
    const eligible = checkPhoneChangeEligibility({
      withdrawals: wallet.withdrawals,
      paymentOrders: wallet.paymentOrders,
    });
    if (!eligible.allowed) {
      return { ok: false, errorReason: eligible.reason };
    }
    const res = await profileApi.confirmPhoneChange({
      driverId: driver.id,
      currentMobile: driver.mobile,
      newMobile: input.newMobile,
      newChallengeId: input.newChallengeId,
      newOtp: input.newOtp,
      nowMs: input.nowMs,
    });
    if (!res.ok || !res.updatedMobile) {
      return {
        ok: false,
        attemptsRemaining: res.attemptsRemaining,
        lockedUntilMs: res.lockedUntilMs,
        errorReason: res.errorReason ?? 'Could not verify new phone OTP.',
      };
    }
    if (res.refreshedTokens) {
      await secureStorage.setItem('yellaride_auth_tokens', JSON.stringify(res.refreshedTokens));
      set({ tokens: res.refreshedTokens });
    }
    set((state) => ({
      driver: state.driver ? { ...state.driver, mobile: res.updatedMobile! } : null,
    }));
    const latestWallet = useWalletPrototypeStore.getState();
    if (latestWallet.driver.id === driver.id) {
      useWalletPrototypeStore.setState({
        driver: { ...latestWallet.driver, mobile: res.updatedMobile },
      });
    }
    return {
      ok: true,
      updatedMobile: res.updatedMobile,
    };
  },

  async updateVehicle(vehicle) {
    const saved = await apiService.driver.updateVehicle(vehicle);
    set((state) => ({
      driver: state.driver ? { ...state.driver, vehicle: saved } : null,
    }));
  },

  async updateBankAccount(bank) {
    const saved = await apiService.driver.updateBankAccount(bank);
    set((state) => ({
      driver: state.driver ? { ...state.driver, bankAccount: saved } : null,
    }));
  },

  async uploadDocument(type, fileUri, docNumber, issuingState) {
    const updated = await apiService.driver.uploadDocument(type, fileUri, docNumber, issuingState);
    const returnedNumber = docNumber ?? updated.documentNumber;
    set((state) => ({
      documents: state.documents.map((d) =>
        d.type === type
          ? {
              ...d,
              ...updated,
              documentNumber: returnedNumber ? maskDocumentNumber(returnedNumber) : undefined,
              otpVerified: false,
            }
          : d,
      ),
      driver: state.driver
        ? {
            ...state.driver,
            kycStatus:
              state.driver.kycStatus === 'NOT_STARTED' ? 'IN_PROGRESS' : state.driver.kycStatus,
          }
        : null,
    }));
  },

  async sendDocumentOtp(type) {
    if (type === 'rc') throw new Error('DOCUMENT_OTP_NOT_REQUIRED');
    const doc = get().documents.find((item) => item.type === type);
    if (!doc || (doc.status !== 'pending' && doc.status !== 'verified')) {
      throw new Error('DOCUMENT_NOT_READY_FOR_OTP');
    }
    return apiService.driver.sendDocumentOtp(type);
  },

  async verifyDocumentOtp(type, otp) {
    if (type === 'rc') return false;
    const doc = get().documents.find((item) => item.type === type);
    if (!doc || (doc.status !== 'pending' && doc.status !== 'verified')) return false;
    const verified = await apiService.driver.verifyDocumentOtp(type, otp);
    if (!verified) return false;
    set((state) => ({
      documents: state.documents.map((item) =>
        item.type === type ? { ...item, status: 'verified', otpVerified: true } : item,
      ),
    }));
    return true;
  },

  async uploadSelfie(fileUri) {
    const res = await apiService.driver.uploadSelfie(fileUri);
    set((state) => ({
      driver: state.driver ? { ...state.driver, avatarUri: res.selfieUri } : null,
    }));
  },

  async submitProfilePhoto(input) {
    const driver = get().driver;
    if (!driver) {
      return { ok: false, reason: 'Session expired. Sign in again.' };
    }
    const prepared = prepareLivePhotoForUpload(input);
    try {
      const liveness = await livenessApi.verifySelfieLiveness({
        driverId: driver.id,
        selfieUri: prepared.uri,
        challenge: 'blink_and_smile',
      });
      if (!liveness.verified) {
        return {
          ok: false,
          unavailable: liveness.unavailable,
          reason: liveness.unavailable
            ? 'Photo update unavailable'
            : (liveness.failureReason ?? 'Liveness check failed. Please retake clearly.'),
        };
      }
      const uploadRes = await profileApi.uploadProfilePhoto({
        driverId: driver.id,
        photoUri: prepared.uri,
        livenessSessionId: liveness.providerRef,
        width: prepared.width,
        height: prepared.height,
        locationStripped: prepared.locationStripped,
      });
      if (!uploadRes.ok) {
        return {
          ok: false,
          reason: uploadRes.errorReason ?? 'Could not upload profile photo. Retry.',
        };
      }
      // Keep the previously approved driver.avatarUri untouched on Digital ID until Ops approves.
      set((state) => ({
        driver: state.driver
          ? {
              ...state.driver,
              pendingAvatarUri: uploadRes.pendingUri,
              avatarStatus: 'PENDING_REVIEW',
              avatarRejectionReason: undefined,
            }
          : null,
      }));
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : 'Photo upload failed. Retry.',
      };
    } finally {
      await cleanupTempPhotoUri(prepared.uri);
    }
  },

  async submitKyc() {
    const res = await apiService.driver.submitKycForReview();
    set((state) => ({
      driver: state.driver ? { ...state.driver, kycStatus: res.kycStatus } : null,
    }));
  },

  async refreshDigitalId(nowMs = Date.now()) {
    const driver = get().driver;
    if (!driver) {
      return { ok: false, errorReason: 'Session expired. Sign in again.' };
    }
    if (driver.kycStatus !== 'APPROVED') {
      return { ok: false, errorReason: 'Complete KYC verification to get your Digital ID.' };
    }
    if (get().isOffline) {
      return { ok: false, errorReason: 'Offline — showing last cached Digital ID.' };
    }
    try {
      const token = await identityApi.issueVerificationToken({
        driverId: driver.id,
        kycStatus: driver.kycStatus,
        isSuspended: driver.isSuspended,
        nowMs,
      });
      set({
        digitalIdCache: {
          token,
          lastUpdatedAt: new Date(nowMs).toISOString(),
        },
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        errorReason: err instanceof Error ? err.message : 'Unable to refresh verification token.',
      };
    }
  },

  simulateKycDecision(status: KycStatus, reason?: string) {
    set((state) => {
      const nextDocs = state.documents.map((doc, idx) => {
        if (status === 'APPROVED') {
          return { ...doc, status: 'verified' as const, rejectionReason: undefined };
        }
        if (status === 'REJECTED' && idx === 0) {
          return {
            ...doc,
            status: 'rejected' as const,
            rejectionReason: reason ?? 'Driving licence photo is blurry. Re-upload clearly.',
          };
        }
        return doc;
      });
      return {
        documents: nextDocs,
        driver: state.driver
          ? {
              ...state.driver,
              kycStatus: status,
              kycRejectionReason: status === 'REJECTED' ? reason : undefined,
            }
          : null,
      };
    });
  },

  simulateDocumentExpired(docType) {
    set((state) => ({
      documents: state.documents.map((d) =>
        d.type === docType ? { ...d, status: 'expired' as const } : d,
      ),
      driver: state.driver ? { ...state.driver, isOnline: false } : null,
      systemBlock: 'document_expired',
    }));
  },

  async completeTraining() {
    const updated = await apiService.driver.completeTraining();
    if (!updated.trainingCompleted) throw new Error('TRAINING_NOT_CONFIRMED');
    set((state) => ({
      driver: state.driver
        ? {
            ...state.driver,
            trainingCompleted: updated.trainingCompleted,
            kycStatus: state.driver.kycStatus,
          }
        : updated,
    }));
    const completedDriver = get().driver;
    if (completedDriver?.kycStatus === 'APPROVED') {
      const panPresent = get().kycDocuments.some(d => d.type === 'PAN' && d.status === 'VERIFIED');
      useWalletPrototypeStore.getState().setDemoControls({ kycApproved: true, panPresent });
    }
    if (apiService.mode === 'mock' && completedDriver?.mobile) {
      await secureStorage.setItem('yellaride_demo_driver_' + completedDriver.mobile, JSON.stringify(completedDriver)).catch(() => undefined);
    }
  },

  async setOnline(online, options) {
    const state = get();
    const regNo = state.kycVehicle?.reg_no ?? state.driver?.vehicle?.registrationNumber;
    if (!online && requiresGoOfflineCancelConfirm({ activeRide: state.activeRide, nextRide: state.nextRide })) {
      if (!options?.confirmCancelQueued) {
        return { ok: false, reason: 'queued_ride_cancel_required' };
      }
      try {
        await state.cancelNextRide('Driver went offline');
      } catch {
        return { ok: false, reason: 'queued_ride_cancel_required' };
      }
    }
    if (online) {
      if (state.queuedActions.some((action) => action.type === 'GO_OFFLINE')) {
        await state.flushQueuedActions();
        if (get().queuedActions.some((action) => action.type === 'GO_OFFLINE')) return { ok: false, reason: 'no_internet' };
      }
      if (state.isOffline) {
        return { ok: false, reason: 'no_internet' };
      }
      if (!state.driver || state.driver.kycStatus !== 'APPROVED') {
        return { ok: false, reason: 'kyc_pending' };
      }
      if (!state.driver.trainingCompleted) {
        return { ok: false, reason: 'training_incomplete' };
      }
      const walletStore = useWalletPrototypeStore.getState();
      const walletSummary = walletStore.getSummary();
      const duesExceeded =
        walletStore.balances.duesPaise >= walletStore.config.duesHardLimitPaise;
      if (walletSummary.walletState.mode === 'OFFLINE_BLOCKED') {
        return { ok: false, reason: 'offline_blocked' };
      }
      if (duesExceeded) {
        return { ok: false, reason: 'dues_blocked' };
      }
      if (findImminentOnlineBlockingScheduledRide(state.scheduledRides)) {
        return { ok: false, reason: 'scheduled_ride_imminent' };
      }
      if (!state.gpsEnabled) {
        set({ systemBlock: 'gps_off' });
        return { ok: false, reason: 'gps_off' };
      }
      if (state.driver?.kycStatus === 'APPROVED') {
        const compliance = await state.runOngoingComplianceCheck();
        if (compliance.blocked) {
          return { ok: false, reason: compliance.blockReason ?? 'document_expired' };
        }
      }
      if (regNo && state.driver) {
        const lock = await kycService.acquireVehicleOnlineLock(
          regNo,
          state.driver.id,
          state.driver.name,
        );
        if (!lock.ok) {
          return { ok: false, reason: lock.reason ?? 'vehicle_in_use' };
        }
      }
    } else if (regNo && state.driver) {
      await kycService.releaseVehicleOnlineLock(regNo, state.driver.id);
    }

    if (state.isOffline && !online) {
      state.enqueueAction({ type: 'GO_OFFLINE', payload: { online: false } });
      set((s) => ({ driver: s.driver ? { ...s.driver, isOnline: false } : null, incomingRide: null, incomingRequests: [] }));
      return { ok: true };
    }

    await apiService.driver.setOnlineStatus(online);
    set((s) => ({
      driver: s.driver ? { ...s.driver, isOnline: online } : null,
      incomingRide: online ? s.incomingRide : null,
      incomingRequests: online ? s.incomingRequests : [],
    }));
    return { ok: true };
  },

  async refreshNotifications() {
    const driverId = get().driver?.id;
    const list = await apiService.notifications.getNotifications();
    if (get().driver?.id !== driverId) return;
    set((state) => ({ notifications: list.filter((n) => !state.dismissedNotificationIds.includes(n.id)) }));
  },

  dismissNotification(id) {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
      dismissedNotificationIds: state.dismissedNotificationIds.includes(id)
        ? state.dismissedNotificationIds : [...state.dismissedNotificationIds, id],
    }));
  },

  async markNotificationRead(id) {
    const state = get();
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    if (state.isOffline) {
      state.enqueueAction({ type: 'MARK_NOTIFICATION_READ', payload: { id } });
      return;
    }
    await apiService.notifications.markAsRead(id);
  },

  async loadEmergencyContacts() {
    const contacts = await apiService.safety.getEmergencyContacts();
    set({ emergencyContacts: contacts });
  },

  async saveEmergencyContact(contact) {
    const contacts = await apiService.safety.saveEmergencyContact(contact);
    set({ emergencyContacts: contacts });
  },

  async deleteEmergencyContact(id) {
    const contacts = await apiService.safety.deleteEmergencyContact(id);
    set({ emergencyContacts: contacts });
  },
});
