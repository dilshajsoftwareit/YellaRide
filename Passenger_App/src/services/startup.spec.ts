import { beforeEach, expect, it, vi } from 'vitest';
import { restoreStartup } from './startup';

const mocks = vi.hoisted(() => ({
  data: new Map<string, string>(),
  migrate: vi.fn(),
  trip: vi.fn(),
  permissions: vi.fn(),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async (key: string) => mocks.data.get(key) ?? null },
}));
vi.mock('./storageService', () => ({ migrateSessionData: mocks.migrate }));
vi.mock('./stopWaiting', () => ({ activeStopTrip: mocks.trip }));
vi.mock('./permissionOnboarding', () => ({ resumePermissions: mocks.permissions }));

beforeEach(() => {
  mocks.data.clear();
  vi.resetAllMocks();
  mocks.trip.mockResolvedValue(null);
  mocks.permissions.mockResolvedValue('Main');
});

it('opens Intro once, then Login when signed out', async () => {
  expect(await restoreStartup()).toEqual({ name: 'Intro' });
  mocks.data.set('onboardingDone', 'true');
  expect(await restoreStartup()).toEqual({ name: 'Login' });
});

it('preserves profile and permission recovery before Home', async () => {
  mocks.data.set('userPhone', '9876543210');
  expect(await restoreStartup()).toEqual({ name: 'ProfileSetup' });
  mocks.data.set('userName', 'Ravi');
  mocks.permissions.mockResolvedValueOnce('NotificationPermissions');
  expect(await restoreStartup()).toEqual({ name: 'NotificationPermissions' });
  expect(await restoreStartup()).toEqual({ name: 'Main' });
});

it('restores a tracked trip before permissions', async () => {
  mocks.data.set('userPhone', '9876543210');
  mocks.data.set('userName', 'Ravi');
  const trip = { rideId: 'active' };
  mocks.trip.mockResolvedValueOnce(trip);
  expect(await restoreStartup()).toEqual({ name: 'LiveTracking', trip });
  expect(mocks.permissions).not.toHaveBeenCalled();
});

it('allows retry after storage failure', async () => {
  mocks.migrate.mockRejectedValueOnce(new Error('Storage unavailable'));
  await expect(restoreStartup()).rejects.toThrow('Storage unavailable');
  expect(await restoreStartup()).toEqual({ name: 'Intro' });
});
