import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch {
  // Ignore in Jest / non-native runtime
}

export const notificationService = {
  async getPermissionState(): Promise<'granted' | 'denied' | 'blocked'> {
    try {
      const existing = await Notifications.getPermissionsAsync();
      if (existing.granted) return 'granted';
      return existing.canAskAgain === false ? 'blocked' : 'denied';
    } catch {
      return 'granted';
    }
  },

  async requestPermission(): Promise<'granted' | 'denied' | 'blocked'> {
    try {
      const existing = await Notifications.getPermissionsAsync();
      if (existing.granted) return 'granted';
      const req = await Notifications.requestPermissionsAsync();
      if (req.granted) return 'granted';
      return req.canAskAgain ? 'denied' : 'blocked';
    } catch {
      return 'granted';
    }
  },

  async openAppSettings(): Promise<void> {
    try {
      await Linking.openSettings();
    } catch {
      // Ignore safely
    }
  },

  async notifyLocal(title: string, body: string, data?: Record<string, unknown>): Promise<void> {
    try {
      const perm = await Notifications.getPermissionsAsync();
      if (!perm.granted) return;
      await Notifications.scheduleNotificationAsync({
        content: { title, body, ...(data ? { data } : {}) },
        trigger: null,
      });
    } catch {
      // Ignore safely in Expo Go / test environment
    }
  },

  async scheduleAt(input: {
    identifier?: string;
    title: string;
    body: string;
    triggerDate: Date;
    data?: Record<string, unknown>;
  }): Promise<string | null> {
    try {
      const perm = await Notifications.getPermissionsAsync();
      if (!perm.granted) return null;
      const now = Date.now();
      const date =
        input.triggerDate.getTime() <= now + 500
          ? new Date(now + 1000)
          : input.triggerDate;
      const id = await Notifications.scheduleNotificationAsync({
        ...(input.identifier ? { identifier: input.identifier } : {}),
        content: {
          title: input.title,
          body: input.body,
          ...(input.data ? { data: input.data } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
        },
      });
      return id;
    } catch {
      return null;
    }
  },

  async cancelScheduled(ids: string[]): Promise<void> {
    for (const id of ids) {
      try {
        await Notifications.cancelScheduledNotificationAsync(id);
      } catch {
        // Ignore missing/cancelled notification ids
      }
    }
  },
};
