import { beforeEach, expect, it, vi } from 'vitest';
import { beginPermissions, finishPermission, resumePermissions } from './permissionOnboarding';

const fake = vi.hoisted(() => ({
  db: new Map<string, string>(),
  platform: { OS: 'android', Version: 35 },
  location: vi.fn(), notifications: vi.fn(), requestLocation: vi.fn(), requestNotifications: vi.fn(),
}));
vi.mock('react-native', () => ({ Platform: fake.platform }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {
  getItem: async (key: string) => fake.db.get(key) ?? null,
  setItem: async (key: string, value: string) => { fake.db.set(key, value); },
} }));
vi.mock('expo-location', () => ({
  getForegroundPermissionsAsync: fake.location, requestForegroundPermissionsAsync: fake.requestLocation,
}));
vi.mock('expo-notifications', () => ({ getPermissionsAsync: fake.notifications }));
vi.mock('./reminders', () => ({ askNotificationPermission: fake.requestNotifications }));

beforeEach(async () => {
  vi.resetAllMocks();
  fake.platform.Version = 35;
  fake.db.clear();
  fake.db.set('userPhone', 'new');
  fake.location.mockResolvedValue({ granted: false });
  fake.notifications.mockResolvedValue({ granted: false });
  await beginPermissions('new');
});

it.each(['allow', 'deny', 'skip'])('resumes the pending step and completes after %s', async choice => {
  const request = choice !== 'skip';
  fake.requestLocation.mockResolvedValue({ granted: choice === 'allow', canAskAgain: false });
  fake.requestNotifications.mockResolvedValue(choice === 'allow');
  expect(await resumePermissions('new')).toBe('Permissions');
  expect(await finishPermission('Permissions', request)).toBe('NotificationPermissions');
  expect(await resumePermissions('new')).toBe('NotificationPermissions');
  expect(await finishPermission('NotificationPermissions', request)).toBe('Main');
  expect(await resumePermissions('new')).toBe('Main');
  expect(fake.requestLocation).toHaveBeenCalledTimes(Number(request));
  expect(fake.requestNotifications).toHaveBeenCalledTimes(Number(request));
});

it('skips grants and keeps old profiles and separate accounts independent', async () => {
  expect(await resumePermissions('existing')).toBe('Main');
  fake.location.mockResolvedValue({ granted: true });
  expect(await resumePermissions('new')).toBe('NotificationPermissions');
  fake.notifications.mockResolvedValue({ granted: true });
  expect(await resumePermissions('new')).toBe('Main');
  await beginPermissions('another');
  expect(await resumePermissions('another')).toBe('Main');
  expect(fake.requestLocation).not.toHaveBeenCalled();
  expect(fake.requestNotifications).not.toHaveBeenCalled();
});

it('goes home after location when notifications are already enabled', async () => {
  fake.notifications.mockResolvedValue({ granted: true });
  expect(await finishPermission('Permissions', false)).toBe('Main');
  expect(await resumePermissions('new')).toBe('Main');
});

it('never prompts on Android 12 or earlier for notifications', async () => {
  fake.platform.Version = 32;
  expect(await finishPermission('Permissions', false)).toBe('Main');
  expect(await finishPermission('NotificationPermissions', true)).toBe('Main');
  expect(fake.notifications).not.toHaveBeenCalled();
  expect(fake.requestNotifications).not.toHaveBeenCalled();
});
