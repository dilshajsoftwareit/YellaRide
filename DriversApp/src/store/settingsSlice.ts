import { changeAppLanguage } from '../i18n';
import { apiService } from '../services/api';
import { createUniqueId } from '../utils/id';
import { AppSliceCreator, SettingsSlice } from './types';

export const createSettingsSlice: AppSliceCreator<SettingsSlice> = (set, get) => {
  let flushing = false;
  return {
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
      if (flushing || get().isOffline || !get().isAuthenticated) return;
      const driverId = get().driver?.id;
      if (!driverId) return;
      const queue = get().queuedActions;
      flushing = true;
      try {
        for (const item of queue) {
          if (get().isOffline || !get().isAuthenticated || get().driver?.id !== driverId) break;
          if (!get().queuedActions.some((action) => action.id === item.id)) continue;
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
              const tags = typeof item.payload.tags === 'string' ? item.payload.tags.split('|').filter(Boolean) : [];
              const comment = typeof item.payload.comment === 'string' ? item.payload.comment : undefined;
              await apiService.rides.rateRider(item.payload.rideId, item.payload.rating, tags, comment, item.payload.keepForSettlement === true);
            }
            // Never clear the entire queue: another action may have arrived during the request.
            if (get().driver?.id === driverId) {
              set((state) => ({ queuedActions: state.queuedActions.filter((action) => action.id !== item.id) }));
            }
          } catch {
            // Keep failed actions for a later reconnect, preserving ordering.
            break;
          }
        }
      } finally {
        flushing = false;
      }
    },

    showToast: (text, variant = 'info') =>
      set({ toast: { id: createUniqueId('toast'), text, variant } }),

    clearToast: () => set({ toast: null }),
  };
};
