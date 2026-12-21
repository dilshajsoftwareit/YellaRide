import { useAppStore } from '../store/useAppStore';
import { apiService } from '../services/api';
import { AppNotification } from '../types';
import { shouldDismissSwipe, shouldStartHorizontalSwipe } from '../utils/notificationSwipe';

const mockAsyncStore = new Map<string, string>();
const mockSecureStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockAsyncStore.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mockAsyncStore.set(k, v);
    }),
    removeItem: jest.fn(async (k: string) => {
      mockAsyncStore.delete(k);
    }),
  },
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(async () => true),
  getItemAsync: jest.fn(async (k: string) => mockSecureStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    mockSecureStore.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    mockSecureStore.delete(k);
  }),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(async () => 'notif_1'),
}));

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Medium: 'medium', Heavy: 'heavy' },
}));

describe('notification swipe dismissal', () => {
  it('accepts horizontal swipes in either direction', () => {
    expect(shouldDismissSwipe(100, 10, 0.1)).toBe(true);
    expect(shouldDismissSwipe(-100, 10, -0.1)).toBe(true);
  });
  it('does not dismiss for taps, short drags or vertical scrolling', () => {
    expect(shouldStartHorizontalSwipe(5, 1)).toBe(false);
    expect(shouldDismissSwipe(40, 90, 2)).toBe(false);
    expect(shouldDismissSwipe(20, 1, 0.5)).toBe(false);
  });
  it('accepts intentional fast flicks but not a reversal', () => {
    expect(shouldDismissSwipe(40, 5, 1)).toBe(true);
    expect(shouldDismissSwipe(40, 5, -1)).toBe(false);
  });
});

describe('notification list dismissal', () => {
  it('removes a dismissed notification from unread counts and keeps it gone on refresh', async () => {
    const first: AppNotification = { id: 'dismiss-one', title: 'Ride alert', body: 'A ride is available', category: 'ride', read: false, createdAt: '2026-12-21T00:00:00Z' };
    const second = { ...first, id: 'keep-two' };
    const prev = useAppStore.getState();
    const spy = jest.spyOn(apiService.notifications, 'getNotifications').mockResolvedValue([first, second]);
    try {
      useAppStore.setState({ notifications: [first, second], dismissedNotificationIds: [] });
      useAppStore.getState().dismissNotification(first.id);
      useAppStore.getState().dismissNotification(first.id);
      expect(useAppStore.getState().notifications.map(n => n.id)).toEqual([second.id]);
      expect(useAppStore.getState().dismissedNotificationIds).toEqual([first.id]);
      await useAppStore.getState().refreshNotifications();
      expect(useAppStore.getState().notifications.map(n => n.id)).toEqual([second.id]);
    } finally {
      spy.mockRestore();
      useAppStore.setState({ notifications: prev.notifications, dismissedNotificationIds: prev.dismissedNotificationIds });
    }
  });
});
