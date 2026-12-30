import { clearKycFiles } from '../services/storage/kycFiles';
import { clearVehicleImages } from '../services/storage/vehiclePhotos';
/* eslint-disable @typescript-eslint/no-require-imports */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { changeAppLanguage } from '../i18n';
import { isDemoMode } from '../config/policy';
import { initialDocuments } from '../mocks/defaults';
import { buildSeededExpenses } from '../mocks/expenseData';
import { apiService } from '../services/api';
import { secureStorage } from '../services/storage/secureStorage';
import { normalizeKycDocuments } from '../utils/kycDocuments';
import { createEmptySubscription } from '../utils/subscriptionHelpers';
import { maskDocumentNumber } from '../utils/validators';
import { AppSliceCreator, AuthSlice } from './types';
import { deletePersistedWallet, useWalletPrototypeStore } from './walletPrototypeStore';

export const createAuthSlice: AppSliceCreator<AuthSlice> = (set, get) => {
  let verifiedSignup: {
    mobile: string;
    expiresAt: number;
    response: Awaited<ReturnType<typeof apiService.auth.verifyOtp>>;
  } | null = null;
  let completingSignup = false;
  return {
    isAuthenticated: false,
    isHydrated: false,
    tokens: null,
    pendingMobile: '',
    pendingRegister: null,

    setPendingMobile: (mobile) => set({ pendingMobile: mobile }),
    setPendingRegister: (payload) => {
      if (!payload) verifiedSignup = null;
      set({ pendingRegister: payload });
    },

    async sendOtp(mobile) {
      await apiService.auth.sendOtp(mobile);
      set({ pendingMobile: mobile });
    },

    async register(payload) {
      verifiedSignup = null;
      await apiService.auth.register(payload);
      set({ pendingRegister: payload, pendingMobile: payload.mobile });
    },

    async verifyOtp(mobile, otp, deferAuthentication = false) {
      const cached =
        completingSignup &&
        verifiedSignup?.mobile === mobile &&
        verifiedSignup.expiresAt > Date.now()
          ? verifiedSignup.response
          : null;
      const res = cached ?? (await apiService.auth.verifyOtp(mobile, otp));
      if (deferAuthentication) {
        verifiedSignup = {
          mobile,
          response: res,
          expiresAt: Math.min(res.tokens.expiresAt, Date.now() + 30 * 60 * 1000),
        };
        return;
      }
      await secureStorage.setItem('yellaride_auth_tokens', JSON.stringify(res.tokens));
      const docs = await apiService.driver.getDocuments();
      const isAlreadyApproved = !res.isNewUser && res.driver.kycStatus === 'APPROVED';
      const safeDocuments =
        docs.length > 0
          ? normalizeKycDocuments(docs).map((document) => ({
              ...document,
              ...(isAlreadyApproved ? { status: 'verified' as const, otpVerified: true } : {}),
              documentNumber: document.documentNumber
                ? maskDocumentNumber(document.documentNumber)
                : undefined,
            }))
          : initialDocuments.map((document) => ({
              ...document,
              ...(isAlreadyApproved ? { status: 'verified' as const, otpVerified: true } : {}),
              documentNumber: document.documentNumber
                ? maskDocumentNumber(document.documentNumber)
                : undefined,
            }));
      const pendingReg = get().pendingRegister;
      let signup: Record<string, string> | null = null;
      if (pendingReg) {
        const raw = await secureStorage.getItem('yellaride_signup_' + mobile);
        if (raw) signup = JSON.parse(raw) as Record<string, string>;
      }
      const mergedDriver = pendingReg
        ? {
            ...res.driver,
            name: pendingReg.name,
            city: pendingReg.city,
            email: pendingReg.email,
            language: get().language,
            referralCodeUsed: pendingReg.referralCodeUsed,
            ...(signup
              ? {
                  bankAccount: {
                    mode: 'bank' as const,
                    accountHolder: signup.holder,
                    accountNumber: signup.account,
                    ifscCode: signup.ifsc,
                    upiId: signup.upi,
                    verified: false,
                  },
                }
              : {}),
          }
        : { ...res.driver, language: get().language };

      if (pendingReg) {
        await apiService.driver.updatePersonalDetails({
          name: mergedDriver.name,
          email: mergedDriver.email,
          city: mergedDriver.city,
          referralCodeUsed: mergedDriver.referralCodeUsed,
        });
        if (mergedDriver.bankAccount)
          mergedDriver.bankAccount = await apiService.driver.updateBankAccount(mergedDriver.bankAccount);
      }
      if (apiService.mode === 'mock')
        await secureStorage.setItem(
          'yellaride_demo_driver_' + mergedDriver.mobile,
          JSON.stringify(mergedDriver),
        );
      if (apiService.mode === 'mock' && mergedDriver.email) {
        const { emailKey } =
          require('../services/api/mockAdapter') as typeof import('../services/api/mockAdapter');
        const key = emailKey(mergedDriver.email);
        if (!(await secureStorage.getItem(key)))
          await secureStorage.setItem(key, mergedDriver.mobile);
      }
      verifiedSignup = null;
      await changeAppLanguage(mergedDriver.language);

      set({
        isAuthenticated: true,
        tokens: res.tokens,
        driver: mergedDriver,
        documents: safeDocuments,
        pendingRegister: null,
        language: mergedDriver.language,
        todayEarnings: 0,
        todayTripsCount: 0,
        lastTripRewardSummary: null,
        rideHistory: [],
        notifications: [],
        dismissedNotificationIds: [],
        emergencyContacts: [],
      });

      get().initKycForDriver(
        mergedDriver.id,
        !res.isNewUser && mergedDriver.kycStatus === 'APPROVED',
      );
      if (signup)
        get().saveKycDraft({
          signupAddress: {
            street: signup.street,
            area: signup.area,
            city: signup.city,
            state: signup.state,
            pin: signup.pin,
          },
        });
      await get().resetScheduledState();
      const isDemoSeedMobile =
        process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
        isDemoMode() &&
        !res.isNewUser &&
        mergedDriver.mobile ===
          (require('../mocks/driverData') as typeof import('../mocks/driverData')).DEMO_MOBILE;
      await useWalletPrototypeStore.getState().syncDriverSession(mergedDriver, isDemoSeedMobile);
      set({
        subscription: createEmptySubscription(),
        expenses: isDemoSeedMobile ? buildSeededExpenses(mergedDriver.vehicle?.type ?? 'cab') : [],
        expenseDemoForceEmpty: false,
        expenseDemoForceError: false,
        expensesError: null,
      });
      useWalletPrototypeStore.getState().setActiveSubscriptionDiscountPct(0);

      await Promise.allSettled([get().loadRideHistory(), get().refreshNotifications()]);
    },

    async completeRegistration() {
      const pending = get().pendingRegister;
      if (
        !pending ||
        !verifiedSignup ||
        verifiedSignup.mobile !== pending.mobile ||
        verifiedSignup.expiresAt <= Date.now()
      ) {
        throw Error('Verification expired. Go back to step 1 and verify your phone again.');
      }
      completingSignup = true;
      try {
        await get().verifyOtp(pending.mobile, '');
      } finally {
        completingSignup = false;
      }
    },

    async logout() {
      verifiedSignup = null;
      const driver = get().driver;
      if (driver && apiService.mode === 'mock') {
        try {
          await secureStorage.setItem(
            'yellaride_demo_driver_' + driver.mobile,
            JSON.stringify({ ...driver, isOnline: false }),
          );
        } catch {
          /* Continue signing out when storage is unavailable. */
        }
      }
      try {
        await apiService.auth.logout();
      } catch {
        // Proceed with local state cleanup even if remote revoke fails offline
      } finally {
        try {
          await secureStorage.deleteItem('yellaride_auth_tokens');
        } catch {
          // Ignore SecureStore unavailability during sign-out cleanup
        }
        set({
          isAuthenticated: false,
          tokens: null,
          driver: null,
          documents: initialDocuments.map((d) => ({ ...d })),
          notifications: [],
          dismissedNotificationIds: [],
          emergencyContacts: [],
          digitalIdCache: null,
          activeRide: null,
          nextRide: null,
          nextRideNotice: null,
          incomingRide: null,
          incomingRequests: [],
          lastOfferAtMs: null,
          lastAcceptedAtMs: null,
          lastDeclinedAtMs: null,
          queuedPreviewRide: null,
          chatMessages: [],
          unreadChatCount: 0,
          nextRideChatMessages: [],
          nextRideUnreadChatCount: 0,
          promotedFromRideIds: [],
          riderTyping: false,
          archivedChatsByRideId: {},
          queuedActions: [],
          pendingMobile: '',
          pendingRegister: null,
          systemBlock: 'none',
          faqFeedback: {},
          rideHistory: [],
          todayEarnings: 0,
          todayTripsCount: 0,
          lastTripRewardSummary: null,
          streakState: {
            currentStreak: 0,
            longestStreak: 0,
            lastQualifyingDate: null,
            nextMilestone: 10,
            reachedMilestones: [],
            todayQualified: false,
            optedIn: true,
            history: [],
          },
          streakMonthsCache: {},
          celebratedMilestonesByMonth: {},
          claimedMilestonesByMonth: {},
          coinState: {
            eligibleKm: 0,
            coinBalance: 0,
            ledger: [],
          },
          subscription: createEmptySubscription(),
          expenses: [],
          expenseDemoForceEmpty: false,
          expenseDemoForceError: false,
          expensesError: null,
        });
        get().resetKycState();
        if (driver && apiService.mode !== 'mock') await clearKycFiles(driver.id).catch(() => undefined);
        await get().resetScheduledState();
        useWalletPrototypeStore.getState().clearSessionData();
        useWalletPrototypeStore.getState().setActiveSubscriptionDiscountPct(0);
      }
    },

    async deleteAccount() {
      if (apiService.mode !== 'mock') throw new Error('ACCOUNT_DELETION_NOT_CONFIGURED');
      const driverId = get().driver?.id;
      const mobile = get().driver?.mobile;
      await get().logout();
      if (driverId) { await clearVehicleImages(driverId).catch(() => undefined); await clearKycFiles(driverId).catch(() => undefined); }
      if (mobile && apiService.mode === 'mock') {
        await secureStorage.deleteItem('yellaride_demo_driver_' + mobile);
        await secureStorage.deleteItem('yellaride_signup_' + mobile);
      }
      if (driverId) {
        await deletePersistedWallet(driverId);
      }
      try {
        await AsyncStorage.removeItem('yellaride-driver-session-v1');
      } catch {
        // Best-effort cleanup
      }
    },
  };
};
