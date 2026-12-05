/* eslint-disable @typescript-eslint/no-require-imports */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isDemoMode } from '../config/policy';
import { changeAppLanguage } from '../i18n';
import { createAuthSlice } from './authSlice';
import { createDriverSlice } from './driverSlice';
import { createKycSlice } from './kycSlice';
import { createScheduledSlice } from './scheduledSlice';
import { createSettingsSlice } from './settingsSlice';
import { createTripSlice } from './tripSlice';
import { AppStore } from './types';
import { useWalletPrototypeStore } from './walletPrototypeStore';
import { normalizeKycDocuments } from '../utils/kycDocuments';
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
  if (next.driver && typeof next.driver === 'object' && !Array.isArray(next.driver)) {
    const cleanDriver = { ...(next.driver as Record<string, unknown>) };
    for (const key of Object.keys(cleanDriver)) {
      if (DEPRECATED_KEY_PATTERN.test(key)) {
        delete cleanDriver[key];
      }
    }
    next.driver = cleanDriver;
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
    }),
    {
      name: 'yellaride-driver-session-v1',
      version: 2,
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
        queuedActions: state.queuedActions,
        kycProfile: state.kycProfile,
        kycDocuments: state.kycDocuments.map((doc) => ({
          ...doc,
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
          aadhaarMaskedPreview: state.kycDrafts.aadhaarMaskedPreview
            ? maskAadhaarNumber(state.kycDrafts.aadhaarMaskedPreview)
            : undefined,
        },
        rcOcrResult: state.rcOcrResult,
        vahanResult: state.vahanResult,
        rcTallyResult: state.rcTallyResult,
        vehiclePhotos: state.vehiclePhotos,
        kycReminderLog: state.kycReminderLog,
        digitalIdCache: state.digitalIdCache,
        scheduledRides: state.scheduledRides,
        scheduledNotificationIdsByRide: state.scheduledNotificationIdsByRide,
        scheduledShownReminderKeys: state.scheduledShownReminderKeys,
        scheduledNotifPermissionDismissed: state.scheduledNotifPermissionDismissed,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          void changeAppLanguage(state.language);
          useAppStore.setState({ documents: normalizeKycDocuments(state.documents) });
          if (state.isAuthenticated && state.driver) {
            const isDemoSeed =
              process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
              isDemoMode() &&
              state.driver.mobile ===
                (require('../mocks/driverData') as typeof import('../mocks/driverData')).DEMO_MOBILE;
            void useWalletPrototypeStore
              .getState()
              .syncDriverSession(state.driver, isDemoSeed);
            void useAppStore.getState().recalculateScheduledRemindersOnResume();
          }
        }
        useAppStore.setState({ isHydrated: true });
      },
    },
  ),
);
