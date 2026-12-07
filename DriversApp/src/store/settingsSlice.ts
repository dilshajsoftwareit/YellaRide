import { changeAppLanguage } from '../i18n';
import { apiService } from '../services/api';
import { createUniqueId } from '../utils/id';
import { AppSliceCreator, SettingsSlice } from './types';

export const createSettingsSlice: AppSliceCreator<SettingsSlice> = (set, get) => ({
  language: 'en',
  themeMode: 'light',
  navigationApp: 'google_maps',
  notificationsEnabled: true,
  acceptSharedRides: true,
  isOffline: false,
  gpsEnabled: true,
  systemBlock: 'none',
  queuedActions: [],
  faqFeedback: {},
  toast: null,

  async setLanguage(lang) {
    await changeAppLanguage(lang);
    set((state) => ({
      language: lang,
      driver: state.driver ? { ...state.driver, language: lang } : null,
    }));
  },

  setFaqFeedback: (faqId, vote) =>
    set((state) => ({
      faqFeedback: { ...state.faqFeedback, [faqId]: vote },
    })),

  setThemeMode: (themeMode) => set({ themeMode }),
  setNavigationApp: (navigationApp) => set({ navigationApp }),
  setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
  setAcceptSharedRides: (acceptSharedRides) => set({ acceptSharedRides }),

  setOffline: (isOffline) => {
    set({ isOffline });
    if (!isOffline) {
      void get().flushQueuedActions();
      void get().flushQueuedChatMessages();
    }
  },

  setGpsEnabled: (gpsEnabled) =>
    set((state) => ({
      gpsEnabled,
      systemBlock: !gpsEnabled
        ? 'gps_off'
        : state.systemBlock === 'gps_off'
          ? 'none'
          : state.systemBlock,
    })),

  setSystemBlock: (systemBlock) =>
    set((state) => ({
      systemBlock,
      driver:
        systemBlock === 'account_suspended' && state.driver
          ? { ...state.driver, isSuspended: true, isOnline: false }
          : systemBlock === 'none' && state.driver
            ? { ...state.driver, isSuspended: false }
            : state.driver,
    })),

  enqueueAction: (action) =>
    set((state) => ({
      queuedActions: [
        ...state.queuedActions,
        {
          ...action,
          id: createUniqueId('q'),
          createdAt: new Date().toISOString(),
        },
      ],
    })),

  async flushQueuedActions() {
    const queue = get().queuedActions;
    if (queue.length === 0 || get().isOffline) return;

    for (const item of queue) {
      try {
        if (item.type === 'GO_OFFLINE') {
          await apiService.driver.setOnlineStatus(false);
        } else if (item.type === 'MARK_NOTIFICATION_READ' && typeof item.payload.id === 'string') {
          await apiService.notifications.markAsRead(item.payload.id);
        } else if (
          item.type === 'RATE_RIDER' &&
          typeof item.payload.rideId === 'string' &&
          typeof item.payload.rating === 'number'
        ) {
          await apiService.rides.rateRider(item.payload.rideId, item.payload.rating, []);
        }
      } catch {
        // Ignore single queued item failure during flush
      }
    }
    set({ queuedActions: [] });
  },

  showToast: (text, variant = 'info') =>
    set({ toast: { id: createUniqueId('toast'), text, variant } }),

  clearToast: () => set({ toast: null }),
});
