/* eslint-disable @typescript-eslint/no-require-imports */
import AsyncStorage from '@react-native-async-storage/async-storage';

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

export const createAuthSlice: AppSliceCreator<AuthSlice> = (set, get) => ({
  isAuthenticated: false,
  isHydrated: false,
  tokens: null,
  pendingMobile: '',
  pendingRegister: null,

  setPendingMobile: (mobile) => set({ pendingMobile: mobile }),
  setPendingRegister: (payload) => set({ pendingRegister: payload }),

  async sendOtp(mobile) {
    await apiService.auth.sendOtp(mobile);
    set({ pendingMobile: mobile });
  },

  async register(payload) {
    await apiService.auth.register(payload);
    set({ pendingRegister: payload, pendingMobile: payload.mobile });
  },

  async verifyOtp(mobile, otp) {
    const res = await apiService.auth.verifyOtp(mobile, otp);
    await secureStorage.setItem('yellaride_auth_tokens', JSON.stringify(res.tokens));
    const docs = await apiService.driver.getDocuments();
    const isAlreadyApproved = !res.isNewUser && (res.driver.kycStatus === 'APPROVED');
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
    const mergedDriver = pendingReg
      ? {
          ...res.driver,
          name: pendingReg.name,
          city: pendingReg.city,
          email: pendingReg.email,
          language: pendingReg.language,
          referralCodeUsed: pendingReg.referralCodeUsed,
        }
      : res.driver;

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
      emergencyContacts: [],
    });

    get().initKycForDriver(
      mergedDriver.id,
      !res.isNewUser && mergedDriver.kycStatus === 'APPROVED',
    );
    await get().resetScheduledState();
    const isDemoSeedMobile =
      process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
      isDemoMode() &&
      !res.isNewUser &&
      mobile === (require('../mocks/driverData') as typeof import('../mocks/driverData')).DEMO_MOBILE;
    await useWalletPrototypeStore
      .getState()
      .syncDriverSession(mergedDriver, isDemoSeedMobile);
    set({
      subscription: createEmptySubscription(),
      expenses: isDemoSeedMobile ? buildSeededExpenses(mergedDriver.vehicle?.type ?? 'cab') : [],
      expenseDemoForceEmpty: false,
      expenseDemoForceError: false,
      expensesError: null,
    });
    useWalletPrototypeStore.getState().setActiveSubscriptionDiscountPct(0);

    await Promise.all([
      get().loadRideHistory(),
      get().refreshNotifications(),
    ]);
  },

  async logout() {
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
      await get().resetScheduledState();
      useWalletPrototypeStore.getState().clearSessionData();
      useWalletPrototypeStore.getState().setActiveSubscriptionDiscountPct(0);
    }
  },

  async deleteAccount() {
    const driverId = get().driver?.id;
    await get().logout();
    if (driverId) {
      await deletePersistedWallet(driverId);
    }
    try {
      await AsyncStorage.removeItem('yellaride-driver-session-v1');
    } catch {
      // Best-effort cleanup
    }
  },
});
