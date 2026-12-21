import { useAppStore } from '../store/useAppStore';
import { createMockAdapter } from '../services/api/mockAdapter';
import { RideStatus, RideStop } from '../types';
import { applyRideStopUpdate, getNextRideStop, preserveRideStops, rideNavigationDestination, rideRouteLegKey, validRideStops } from '../utils/rideStops';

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

describe('ordered passenger stops', () => {
  it('shows stops in request order, visits each before the final destination and blocks early completion', async () => {
    const api = createMockAdapter().rides;
    const request = await api.simulateIncomingRequest('cab', { withStops: true });
    expect(request.stops).toHaveLength(2);
    const [first, second] = request.stops!;
    expect(rideNavigationDestination(request)).toEqual(request.pickup);
    await api.acceptRide(request.id);
    await api.markArrived(request.id);
    let ride = await api.verifyAndStartRide(request.id, request.verificationOtp);
    expect(rideNavigationDestination(ride)).toEqual(first);
    await expect(api.completeRide(request.id)).rejects.toThrow('STOPS_INCOMPLETE');
    await expect(api.completeRideStop!(ride.id, second.id, ride.routeRevision!)).rejects.toThrow('STOP_ORDER_CHANGED');
    const firstLeg = rideRouteLegKey(ride);
    ride = await api.completeRideStop!(ride.id, first.id, ride.routeRevision!);
    expect(rideNavigationDestination(ride)).toEqual(second);
    expect(rideRouteLegKey(ride)).not.toBe(firstLeg);
    ride = await api.completeRideStop!(ride.id, second.id, ride.routeRevision!);
    expect(getNextRideStop(ride)).toBeUndefined();
    expect(rideNavigationDestination(ride)).toEqual(ride.drop);
    expect((await api.completeRide(ride.id)).status).toBe(RideStatus.COMPLETED);
  });

  it('applies a passenger-added stop during an active trip and ignores stale updates', async () => {
    const api = createMockAdapter().rides;
    const request = await api.simulateIncomingRequest('cab');
    await api.acceptRide(request.id);
    await api.markArrived(request.id);
    const ride = await api.verifyAndStartRide(request.id, request.verificationOtp);
    const update = await api.simulatePassengerStop!(ride.id);
    const merged = applyRideStopUpdate(ride, update);
    expect(merged.stops).toHaveLength(1);
    expect(rideNavigationDestination(merged)).toEqual(update.stops![0]);
    expect(applyRideStopUpdate(merged, update)).toBe(merged);
    expect(applyRideStopUpdate(merged, { ...update, id: 'wrong-ride', routeRevision: update.routeRevision! + 1 })).toBe(merged);
    expect(preserveRideStops(ride, merged).stops).toEqual(merged.stops);
  });

  it('preserves passenger order, rejects invalid snapshots, and protects visited stops', async () => {
    const api = createMockAdapter().rides;
    const request = await api.simulateIncomingRequest('cab', { withStops: true });
    const [first, second] = request.stops!;
    const next = applyRideStopUpdate(request, { id: request.id, routeRevision: 2, stops: [second, first] });
    expect(getNextRideStop(next)?.id).toBe(second.id);
    expect(applyRideStopUpdate(next, {id: request.id, routeRevision: 3, stops: [first, first]})).toBe(next);
    expect(validRideStops([{ ...first, latitude: 200 }])).toBe(false);
    const visited: RideStop = { ...second, completedAt: '2026-12-21T10:00:00.000Z' };
    const progressed = applyRideStopUpdate(next, { id: request.id, routeRevision: 3, stops: [visited, first] });
    expect(getNextRideStop(progressed)?.id).toBe(first.id);
    expect(applyRideStopUpdate(progressed, { id: request.id, routeRevision: 4, stops: [first] })).toBe(progressed);
  });

  it('updates a pending driver request without resetting its expiry or changing payment', async () => {
    const api = createMockAdapter().rides;
    const request = await api.simulateIncomingRequest('cab', { withStops: true });
    const previous = useAppStore.getState();
    const expiry = Date.now() + 5000;
    try {
      useAppStore.setState({ incomingRide: request, incomingRequests: [{ ride: request, expiresAt: expiry }] });
      const update = { id: request.id, routeRevision: 2, stops: [...request.stops!].reverse(), paymentMethod: 'wallet' as const };
      useAppStore.getState().receiveRideStopUpdate(update);
      const state = useAppStore.getState();
      expect(state.incomingRide?.stops).toEqual(update.stops);
      expect(state.incomingRide?.paymentMethod).toBe(request.paymentMethod);
      expect(state.incomingRequests[0].expiresAt).toBe(expiry);
      expect(state.incomingRequests[0].ride.stops).toEqual(update.stops);
    } finally {
      useAppStore.setState({ incomingRide: previous.incomingRide, incomingRequests: previous.incomingRequests });
    }
  });

  it('does not interfere with a normal no-stop ride or shared route', async () => {
    const api = createMockAdapter().rides;
    const request = await api.simulateIncomingRequest('cab');
    const update = { id: request.id, routeRevision: 1, stops: [] };
    const shared = { ...request, rideMode: 'shared' as const };
    expect(applyRideStopUpdate(shared, update)).toBe(shared);
    expect(getNextRideStop(request)).toBeUndefined();
  });
});
