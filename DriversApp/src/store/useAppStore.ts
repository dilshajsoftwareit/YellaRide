import { stagedUri } from '../services/storage/kycFiles';
/* eslint-disable @typescript-eslint/no-require-imports */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { secureStorage } from '../services/storage/secureStorage';
import { AuthTokens, normalizeKycGender } from '../types';
import { isDemoMode } from '../config/policy';
import { changeAppLanguage } from '../i18n';
import { createAuthSlice } from './authSlice';
import { createDriverSlice } from './driverSlice';
import { createExpenseSlice } from './expenseSlice';
import { createKycSlice } from './kycSlice';
import { createScheduledSlice } from './scheduledSlice';
import { createSettingsSlice } from './settingsSlice';
import { createSubscriptionSlice } from './subscriptionSlice';
import { createTripSlice } from './tripSlice';
import { AppStore } from './types';
import { useWalletPrototypeStore } from './walletPrototypeStore';
import { normalizeKycDocuments } from '../utils/kycDocuments';
import { createEmptySubscription } from '../utils/subscriptionHelpers';
import { maskAadhaarNumber, maskDocumentNumber } from '../utils/validators';

const DEPRECATED_KEY_PATTERN = /^co[-_]?p[i]lot/i;

/**
 * Strips deprecated assistant feature keys from persisted app snapshots on upgrade so
 * older installs rehydrate cleanly without dead state.
 */
export function migratePersistedAppState(persistedState: unknown): Record<string, unknown> {
  if (!persistedState || typeof persistedState !== 'object' || Array.isArray(persistedState)) {
    return {};
  }
  const next: Record<string, unknown> = { ...(persistedState as Record<string, unknown>) };
  for (const key of Object.keys(next)) {
    if (DEPRECATED_KEY_PATTERN.test(key)) {
      delete next[key];
    }
  }
  for (const key of ["rcOcrResult", "vahanResult", "rcTallyResult"]) delete next[key];
  if (next.driver && typeof next.driver === 'object' && !Array.isArray(next.driver)) {
    const cleanDriver = { ...(next.driver as Record<string, unknown>) };
    for (const key of Object.keys(cleanDriver)) {
      if (DEPRECATED_KEY_PATTERN.test(key)) {
        delete cleanDriver[key];
      }
    }
    if (cleanDriver.gender === 'lgbtq') delete cleanDriver.gender;
    next.driver = cleanDriver;
  }
  if (next.kycDrafts && typeof next.kycDrafts === 'object' && !Array.isArray(next.kycDrafts)) {
    const drafts = { ...(next.kycDrafts as Record<string, unknown>) };
    delete drafts.aadhaarRequestId;
    delete drafts.aadhaarMaskedMobile;
    if (drafts.manualKyc && typeof drafts.manualKyc === 'object' && !Array.isArray(drafts.manualKyc)) {
      const manual = drafts.manualKyc as Record<string, unknown>;
      drafts.manualKyc = { ...manual, gender: normalizeKycGender(manual.gender) };
    }
    next.kycDrafts = drafts;
  }
  if (typeof next.acceptSharedRides !== 'boolean') {
    next.acceptSharedRides = true;
  }
  if (
    !next.subscription ||
    typeof next.subscription !== 'object' ||
    Array.isArray(next.subscription) ||
    typeof (next.subscription as Record<string, unknown>).tier !== 'string'
  ) {
    next.subscription = createEmptySubscription();
  }
  if (next.expenses !== undefined && !Array.isArray(next.expenses)) {
    next.expenses = [];
  }
  if (Array.isArray(next.rideHistory)) {
    next.rideHistory = next.rideHistory.map((item) =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? { rideMode: 'solo', ...(item as Record<string, unknown>) }
        : item,
    );
  }
  return next;
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get, api) => ({
      ...createAuthSlice(set, get, api),
      ...createDriverSlice(set, get, api),
      ...createTripSlice(set, get, api),
      ...createSettingsSlice(set, get, api),
      ...createKycSlice(set, get, api),
      ...createScheduledSlice(set, get, api),
      ...createSubscriptionSlice(set, get, api),
      ...createExpenseSlice(set, get, api),
    }),
    {
      name: 'yellaride-driver-session-v1',
      version: 7,
      migrate: (persistedState) => migratePersistedAppState(persistedState) as unknown as AppStore,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        driver: state.driver
          ? {
              ...state.driver,
              bankAccount: state.driver.bankAccount
                ? { ...state.driver.bankAccount, accountNumber: undefined }
                : undefined,
            }
          : null,
        documents: state.documents.map((document) => ({
          ...document,
          fileUri: undefined,
          documentNumber: document.documentNumber
            ? maskDocumentNumber(document.documentNumber)
            : undefined,
        })),
        activeRide: state.activeRide,
        nextRide: state.nextRide,
        nextRideNotice: state.nextRideNotice,
        queuedPreviewRide: state.queuedPreviewRide,
        nextRideChatMessages: state.nextRideChatMessages,
        nextRideUnreadChatCount: state.nextRideUnreadChatCount,
        promotedFromRideIds: state.promotedFromRideIds,
        rideHistory: state.rideHistory,
        todayEarnings: state.todayEarnings,
        todayTripsCount: state.todayTripsCount,
        streakState: state.streakState,
        celebratedMilestonesByMonth: state.celebratedMilestonesByMonth,
        claimedMilestonesByMonth: state.claimedMilestonesByMonth,
        coinState: state.coinState,
        language: state.language,
        themeMode: state.themeMode,
        navigationApp: state.navigationApp,
        notificationsEnabled: state.notificationsEnabled,
        dismissedNotificationIds: state.dismissedNotificationIds,
        acceptSharedRides: state.acceptSharedRides,
        subscription: state.subscription,
        expenses: state.expenses,
        queuedActions: state.queuedActions,
        kycProfile: state.kycProfile,
        kycDocuments: state.kycDocuments.map((doc) => ({
          ...doc,
          uploaded_files: doc.uploaded_files
            ? {
                uploaded_at: doc.uploaded_files.uploaded_at,
                front_uri: doc.driver_id === state.driver?.id ? stagedUri(doc.uploaded_files.front_uri, state.driver?.id) : undefined,
                back_uri: doc.driver_id === state.driver?.id ? stagedUri(doc.uploaded_files.back_uri, state.driver?.id) : undefined,
                extra_uri: doc.driver_id === state.driver?.id ? stagedUri(doc.uploaded_files.extra_uri, state.driver?.id) : undefined,
              }
            : undefined,
          masked_number:
            doc.type === 'AADHAAR' && doc.masked_number
              ? maskAadhaarNumber(doc.masked_number)
              : doc.masked_number,
        })),
        kycAttempts: state.kycAttempts,
        kycVehicle: state.kycVehicle,
        kycAuditLog: state.kycAuditLog,
        kycDrafts: {
          ...state.kycDrafts,
          manualSelfieUri: stagedUri(state.kycDrafts.manualSelfieUri, state.driver?.id),
          manualKyc: state.kycDrafts.manualKyc
            ? {
                ...state.kycDrafts.manualKyc,
                aadhaarFrontUri: stagedUri(state.kycDrafts.manualKyc?.aadhaarFrontUri, state.driver?.id),
                panFrontUri: stagedUri(state.kycDrafts.manualKyc?.panFrontUri, state.driver?.id), rcFrontUri: stagedUri(state.kycDrafts.manualKyc?.rcFrontUri, state.driver?.id), rcBackUri: stagedUri(state.kycDrafts.manualKyc?.rcBackUri, state.driver?.id),
                aadhaarBackUri: stagedUri(state.kycDrafts.manualKyc?.aadhaarBackUri, state.driver?.id),
                licenseFrontUri: stagedUri(state.kycDrafts.manualKyc?.licenseFrontUri, state.driver?.id),
                licenseBackUri: stagedUri(state.kycDrafts.manualKyc?.licenseBackUri, state.driver?.id),
                numberPlateUri: undefined,
                fullBikeUri: undefined,
                frontViewUri: stagedUri(state.kycDrafts.manualKyc?.frontViewUri, state.driver?.id),
                rearViewUri: stagedUri(state.kycDrafts.manualKyc?.rearViewUri, state.driver?.id),
                sideViewUri: stagedUri(state.kycDrafts.manualKyc?.sideViewUri, state.driver?.id), fitnessUri: stagedUri(state.kycDrafts.manualKyc?.fitnessUri, state.driver?.id), insuranceUri: stagedUri(state.kycDrafts.manualKyc?.insuranceUri, state.driver?.id), pucUri: stagedUri(state.kycDrafts.manualKyc?.pucUri, state.driver?.id), permitUri: stagedUri(state.kycDrafts.manualKyc?.permitUri, state.driver?.id),
                leftViewUri: undefined,
                rightViewUri: undefined,
              }
            : undefined,
          // Legacy picker URIs are temporary; only driver-scoped staged references above persist.
          manualAadhaarFrontUri: undefined,
          manualAadhaarBackUri: undefined,
          manualPanFrontUri: undefined,
          manualDlFrontUri: undefined,
          manualDlBackUri: undefined,
          aadhaarMaskedPreview: state.kycDrafts.aadhaarMaskedPreview
            ? maskAadhaarNumber(state.kycDrafts.aadhaarMaskedPreview)
            : undefined,
        },
        vehiclePhotos: state.vehiclePhotos,
        kycReminderLog: state.kycReminderLog,
        digitalIdCache: state.digitalIdCache,
        scheduledRides: state.scheduledRides,
        scheduledNotificationIdsByRide: state.scheduledNotificationIdsByRide,
        scheduledShownReminderKeys: state.scheduledShownReminderKeys,
        scheduledNotifPermissionDismissed: state.scheduledNotifPermissionDismissed,
      }),
      onRehydrateStorage: () => (state) => {
        void (async () => {
        try {
        if (state) {
          if (state.isAuthenticated && state.driver) {
            const raw = await secureStorage.getItem('yellaride_auth_tokens').catch(() => null);
            let restored: AuthTokens | null = null;
            try { restored = raw ? JSON.parse(raw) as AuthTokens : null; } catch { /* invalid stored session */ }
            if (!restored?.accessToken || !restored.refreshToken) {
              // Do not reopen privileged screens for an orphaned local session.
              await useAppStore.getState().logout();
            } else if (useAppStore.getState().driver?.id === state.driver.id) {
              useAppStore.setState({ tokens: restored });
            }
          }
          const current = useAppStore.getState();
          await changeAppLanguage(current.language);
          useAppStore.setState({ documents: normalizeKycDocuments(current.documents) });
          useAppStore.getState().syncSubscriptionExpiry();
          if (current.isAuthenticated && current.driver) {
            const isDemoSeed =
              process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
              isDemoMode() &&
              current.driver.mobile ===
                (require('../mocks/driverData') as typeof import('../mocks/driverData')).DEMO_MOBILE;
            await Promise.resolve(useWalletPrototypeStore.getState().syncDriverSession(current.driver, isDemoSeed)).catch(() => undefined);
            void useAppStore.getState().recalculateScheduledRemindersOnResume().catch(() => undefined);
            if (!current.isOffline) void useAppStore.getState().flushQueuedActions();
          }
        }
        } finally {
          useAppStore.setState({ isHydrated: true });
        }
        })().catch(() => undefined);
      },
    },
  ),
);
