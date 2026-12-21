import { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { DISPATCH_THROTTLE_POLICY, QUEUE_POLICY } from '../config/policy';
import { DEMO_MOBILE, DEMO_OTP, buildDemoSharedIncomingRide } from '../mocks/driverData';
import { navigateAfterPayment, resetPostPaymentNavigationGuard } from '../navigation/rideNavigation';
import { RootStackParamList } from '../navigation/types';
import { apiService } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { Ride, RideStatus } from '../types';
import { isChatReadOnly } from '../utils/chatHelpers';
import {
  acceptRequestIntoSlots,
  canAcceptNewIncomingRequest,
  evaluateOfferThrottle,
  promoteNextRideOnSettlement,
  resolvePostPaymentDecision,
  shouldAutoDeclineIncomingRequest,
} from '../utils/rideStateMachine';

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

let mockNowMs = 1_780_000_000_000;

async function startActiveRideA(): Promise<Ride> {
  const rideA = await useAppStore.getState().triggerSimulatedRequest();
  expect(rideA).not.toBeNull();
  const acceptedA = await useAppStore.getState().acceptIncomingRide(rideA!.id);
  expect(acceptedA?.id).toBe(rideA!.id);
  await useAppStore.getState().markArrived();
  const started = await useAppStore.getState().verifyAndStartRide('1234');
  expect(started).toBe(true);
  return useAppStore.getState().activeRide!;
}

async function queueRideB(): Promise<Ride> {
  mockNowMs += DISPATCH_THROTTLE_POLICY.OFFER_COOLDOWN_AFTER_ACCEPT_MS + 1000;
  const rideB = await useAppStore.getState().triggerSimulatedRequest();
  expect(rideB).not.toBeNull();
  const acceptedB = await useAppStore.getState().acceptIncomingRide(rideB!.id);
  expect(acceptedB?.id).toBe(rideB!.id);
  return useAppStore.getState().nextRide!;
}

function createMockNavRef(ready = true) {
  const reset = jest.fn();
  const navigate = jest.fn();
  const navRef = {
    isReady: jest.fn(() => ready),
    reset,
    navigate,
  } as unknown as NavigationContainerRefWithCurrent<RootStackParamList>;
  return { navRef, reset, navigate };
}

describe('Bug Fix 1 — Queued ride promotion after payment', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    mockNowMs = 1_780_000_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => mockNowMs);
    resetPostPaymentNavigationGuard();
    mockAsyncStore.clear();
    mockSecureStore.clear();
    useWalletPrototypeStore.getState().clearSessionData();
    await useAppStore.getState().logout();
    await useAppStore.getState().verifyOtp(DEMO_MOBILE, DEMO_OTP);
    useAppStore.setState((s) => ({
      driver: s.driver ? { ...s.driver, isOnline: true } : null,
      isOffline: false,
    }));
  });

  test('1. Accepting Ride B during active Ride A queues Ride B without overwriting Ride A', async () => {
    const rideA = await startActiveRideA();
    const rideB = await queueRideB();

    const state = useAppStore.getState();
    expect(state.activeRide?.id).toBe(rideA.id);
    expect(state.activeRide?.status).toBe(RideStatus.STARTED);
    expect(state.nextRide?.id).toBe(rideB.id);
    expect(state.nextRide?.queueStatus).toBe('queued');
  });

  test('2. Completing Ride A & confirming cash credits wallet and promotes Ride B after settlement', async () => {
    const rideA = await startActiveRideA();
    const rideB = await queueRideB();

    const earningsBefore = useAppStore.getState().todayEarnings;
    const tripsBefore = useAppStore.getState().todayTripsCount;

    await useAppStore.getState().completeTrip();
    const paid = await useAppStore.getState().confirmPayment(false, 'cash');
    expect(paid).toBe(true);

    // Wallet / trip earnings recorded for Ride A, Ride B still waiting for receipt transition
    expect(useAppStore.getState().todayTripsCount).toBe(tripsBefore + 1);
    expect(useAppStore.getState().todayEarnings).toBeGreaterThan(earningsBefore);

    const res = await useAppStore.getState().advanceAfterPayment();
    expect(res.outcome).toBe('PROMOTED');
    expect(res.finalizedRide?.id).toBe(rideA.id);
    expect(res.promotedRide?.id).toBe(rideB.id);

    const after = useAppStore.getState();
    expect(after.activeRide?.id).toBe(rideB.id);
    expect(after.activeRide?.status).toBe(RideStatus.ACCEPTED);
    expect(after.nextRide).toBeNull();
    expect(after.promotedFromRideIds).toContain(rideA.id);
  });

  test('3. UPI pending blocks promotion until payment settles, preserving Ride B', async () => {
    const rideA = await startActiveRideA();
    const rideB = await queueRideB();

    await useAppStore.getState().completeTrip();
    expect(useAppStore.getState().activeRide?.paymentStatus).toBe('pending');

    // Attempt advance while UPI still pending
    const blocked = await useAppStore.getState().advanceAfterPayment();
    expect(blocked.outcome).toBe('BLOCKED_UNPAID');
    expect(useAppStore.getState().activeRide?.id).toBe(rideA.id);
    expect(useAppStore.getState().nextRide?.id).toBe(rideB.id);

    const { navRef, reset } = createMockNavRef(true);
    expect(navigateAfterPayment({ outcome: blocked.outcome, navRef })).toBe(false);
    expect(reset).not.toHaveBeenCalled();

    // UPI webhook/confirmation completes payment
    const settled = await useAppStore.getState().confirmPayment(false, 'upi');
    expect(settled).toBe(true);
    expect(useAppStore.getState().activeRide).toMatchObject({
      id: rideA.id,
      status: RideStatus.COMPLETED,
      paymentStatus: 'completed',
    });
    expect(useAppStore.getState().nextRide).toMatchObject({
      id: rideB.id,
      queueStatus: 'queued',
    });

    const res = await useAppStore.getState().advanceAfterPayment();
    expect(res.outcome).toBe('PROMOTED');
    expect(useAppStore.getState().activeRide?.id).toBe(rideB.id);
  });

  test('4. Failed payment preserves Ride B; retry succeeds and promotes Ride B', async () => {
    const rideA = await startActiveRideA();
    const rideB = await queueRideB();

    await useAppStore.getState().completeTrip();
    const firstTry = await useAppStore.getState().confirmPayment(true, 'cash');
    expect(firstTry).toBe(false);
    expect(useAppStore.getState().activeRide?.id).toBe(rideA.id);
    expect(useAppStore.getState().activeRide?.paymentStatus).toBe('pending');
    expect(useAppStore.getState().nextRide?.id).toBe(rideB.id);

    const retry = await useAppStore.getState().confirmPayment(false, 'cash');
    expect(retry).toBe(true);

    const res = await useAppStore.getState().advanceAfterPayment();
    expect(res.outcome).toBe('PROMOTED');
    expect(useAppStore.getState().activeRide?.id).toBe(rideB.id);
  });

  test('5. Double-tap confirmPayment / advanceAfterPayment credits once and promotes once', async () => {
    const rideA = await startActiveRideA();
    const rideB = await queueRideB();
    await useAppStore.getState().completeTrip();

    const tripsBefore = useAppStore.getState().todayTripsCount;
    const [p1, p2] = await Promise.all([
      useAppStore.getState().confirmPayment(false, 'cash'),
      useAppStore.getState().confirmPayment(false, 'cash'),
    ]);
    expect(p1).toBe(true);
    expect(p2).toBe(true);
    expect(useAppStore.getState().todayTripsCount).toBe(tripsBefore + 1);

    const [a1, a2] = await Promise.all([
      useAppStore.getState().advanceAfterPayment(),
      useAppStore.getState().advanceAfterPayment(),
    ]);
    expect(a1.outcome).toBe('PROMOTED');
    expect(a2.outcome).toBe('PROMOTED');
    expect(useAppStore.getState().activeRide?.id).toBe(rideB.id);
    expect(useAppStore.getState().nextRide).toBeNull();

    // Direct state-machine idempotency check if called again for same settled Ride A
    const recheck = promoteNextRideOnSettlement(
      { activeRide: { ...rideA, status: RideStatus.COMPLETED, paymentStatus: 'completed' }, nextRide: useAppStore.getState().nextRide },
      useAppStore.getState().promotedFromRideIds,
    );
    expect(recheck.changed).toBe(false);

    // Navigation guard prevents duplicate reset for same settled ride
    const { navRef, reset } = createMockNavRef(true);
    expect(navigateAfterPayment({ outcome: 'PROMOTED', settledRideId: rideA.id, promotedRideId: rideB.id, navRef })).toBe(true);
    expect(navigateAfterPayment({ outcome: 'PROMOTED', settledRideId: rideA.id, promotedRideId: rideB.id, navRef })).toBe(false);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  test('6. Ride B cancelled by rider or invalid on API skips promotion and sends driver to Home', async () => {
    const rideA = await startActiveRideA();
    const rideB = await queueRideB();

    await useAppStore.getState().completeTrip();
    useAppStore.getState().markNextRideCancelled('Rider cancelled while waiting', rideB.id);

    const paid = await useAppStore.getState().confirmPayment(false, 'cash');
    expect(paid).toBe(true);

    const res = await useAppStore.getState().advanceAfterPayment();
    expect(res.outcome).toBe('CANCELLED_TO_HOME');
    expect(useAppStore.getState().activeRide).toBeNull();
    expect(useAppStore.getState().nextRide).toBeNull();
    expect(useAppStore.getState().nextRideNotice).toBe('Rider cancelled while waiting');

    // Also test API validateQueuedRide reporting expired/cancelled at settlement time
    resetPostPaymentNavigationGuard();
    const decision = resolvePostPaymentDecision(
      {
        activeRide: { ...rideA, status: RideStatus.COMPLETED, paymentStatus: 'completed' },
        nextRide: {
          ...rideB,
          queueStatus: 'queued',
          queuedAt: new Date().toISOString(),
        },
      },
      { apiValid: false, apiInvalidReason: 'Ride B expired' },
    );
    expect(decision.type).toBe('SKIP_CANCELLED_TO_HOME');
  });

  test('7. Persisted activeRide & nextRide survive restart during Payment and promote afterwards', async () => {
    const rideA = await startActiveRideA();
    const rideB = await queueRideB();
    await useAppStore.getState().completeTrip();
    const paid = await useAppStore.getState().confirmPayment(false, 'cash');
    expect(paid).toBe(true);

    // Simulate persist snapshot across app restart: verify state written / restorable into store
    const snapshot = {
      activeRide: useAppStore.getState().activeRide,
      nextRide: useAppStore.getState().nextRide,
      promotedFromRideIds: useAppStore.getState().promotedFromRideIds,
    };
    expect(snapshot.activeRide?.id).toBe(rideA.id);
    expect(snapshot.activeRide?.paymentStatus).toBe('completed');
    expect(snapshot.nextRide?.id).toBe(rideB.id);

    // Simulate memory wipe & rehydration from persisted snapshot
    useAppStore.setState({ activeRide: null, nextRide: null, promotedFromRideIds: [] });
    useAppStore.setState(snapshot);

    const res = await useAppStore.getState().advanceAfterPayment();
    expect(res.outcome).toBe('PROMOTED');
    expect(useAppStore.getState().activeRide?.id).toBe(rideB.id);
    expect(useAppStore.getState().nextRide).toBeNull();
  });

  test('8. Second incoming request while Ride B is queued follows QUEUE_POLICY (auto_decline)', async () => {
    await startActiveRideA();
    const rideB = await queueRideB();

    expect(QUEUE_POLICY.secondIncomingWhileQueued).toBe('auto_decline');
    const declineSpy = jest.spyOn(apiService.rides, 'declineRide');

    const incoming3 = await useAppStore.getState().triggerSimulatedRequest();
    expect(incoming3).toBeNull();

    // Even if socket pushes a third request, store auto-declines it and keeps Ride B intact
    const rideC = { ...rideB, id: 'RIDE-C-EXTRA' };
    expect(
      canAcceptNewIncomingRequest({
        activeRide: useAppStore.getState().activeRide,
        nextRide: useAppStore.getState().nextRide,
      }),
    ).toBe(false);
    expect(
      shouldAutoDeclineIncomingRequest({
        activeRide: useAppStore.getState().activeRide,
        nextRide: useAppStore.getState().nextRide,
      }),
    ).toBe(true);

    useAppStore.getState().setIncomingRide(rideC);
    expect(declineSpy).toHaveBeenCalledWith('RIDE-C-EXTRA');
    expect(useAppStore.getState().nextRide?.id).toBe(rideB.id);
    expect(useAppStore.getState().incomingRequests).toHaveLength(0);

    // Pure slot check
    const slotAttempt = acceptRequestIntoSlots(
      { activeRide: useAppStore.getState().activeRide, nextRide: useAppStore.getState().nextRide },
      rideC,
    );
    expect(slotAttempt.targetSlot).toBe('rejected');
  });

  test('9. Going offline while Ride B is queued requires confirmation and cancels Ride B via API', async () => {
    await startActiveRideA();
    const rideB = await queueRideB();

    const blocked = await useAppStore.getState().setOnline(false);
    expect(blocked).toEqual({ ok: false, reason: 'queued_ride_cancel_required' });
    expect(useAppStore.getState().driver?.isOnline).toBe(true);
    expect(useAppStore.getState().nextRide?.id).toBe(rideB.id);

    const cancelSpy = jest.spyOn(apiService.rides, 'cancelRide');
    const confirmed = await useAppStore.getState().setOnline(false, { confirmCancelQueued: true });
    expect(confirmed).toEqual({ ok: true });
    expect(cancelSpy).toHaveBeenCalledWith(rideB.id, expect.any(String), false);
    expect(useAppStore.getState().driver?.isOnline).toBe(false);
    expect(useAppStore.getState().nextRide).toBeNull();
  });

  test('10. Logout clears activeRide & nextRide so a second account cannot see them', async () => {
    await startActiveRideA();
    await queueRideB();
    useAppStore.getState().receiveNextRideChatMessage({
      id: 'm_q_1',
      rideId: useAppStore.getState().nextRide!.id,
      sender: 'rider',
      text: 'See you soon',
      createdAt: new Date().toISOString(),
      read: false,
    });

    await useAppStore.getState().logout();
    const loggedOut = useAppStore.getState();
    expect(loggedOut.activeRide).toBeNull();
    expect(loggedOut.nextRide).toBeNull();
    expect(loggedOut.nextRideChatMessages).toHaveLength(0);
    expect(loggedOut.nextRideUnreadChatCount).toBe(0);
    expect(loggedOut.promotedFromRideIds).toHaveLength(0);

    // Log in again on clean session (Account switch isolation F-10)
    await useAppStore.getState().verifyOtp('9876500001', DEMO_OTP);
    expect(useAppStore.getState().activeRide).toBeNull();
    expect(useAppStore.getState().nextRide).toBeNull();
  });

  test('11. navigateAfterPayment uses navigation.reset so back cannot return to Ride A', () => {
    const { navRef, reset, navigate } = createMockNavRef(true);
    const didNav = navigateAfterPayment({
      outcome: 'PROMOTED',
      settledRideId: 'RIDE-A-1',
      promotedRideId: 'RIDE-B-2',
      navRef,
    });
    expect(didNav).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(reset).toHaveBeenCalledWith({
      index: 1,
      routes: [
        { name: 'Main', params: { screen: 'HomeTab', params: { screen: 'Home' } } },
        {
          name: 'RideFlow',
          params: { screen: 'NavigateToPickup' },
        },
      ],
    });
  });

  test('12. Normal single ride (no nextRide) resets back to Home cleanly after payment', async () => {
    const rideA = await startActiveRideA();
    await useAppStore.getState().completeTrip();
    const paid = await useAppStore.getState().confirmPayment(false, 'cash');
    expect(paid).toBe(true);

    const res = await useAppStore.getState().advanceAfterPayment();
    expect(res.outcome).toBe('HOME');
    expect(res.finalizedRide?.id).toBe(rideA.id);
    expect(res.promotedRide).toBeNull();
    expect(useAppStore.getState().activeRide).toBeNull();

    const { navRef, reset } = createMockNavRef(true);
    expect(navigateAfterPayment({ outcome: res.outcome, settledRideId: rideA.id, navRef })).toBe(true);
    expect(reset).toHaveBeenCalledWith({
      index: 0,
      routes: [
        {
          name: 'Main',
          params: { screen: 'HomeTab', params: { screen: 'Home' } },
        },
      ],
    });
  });

  test('13. Ride A chat becomes read-only after completion and Ride B unread messages promote cleanly', async () => {
    const rideA = await startActiveRideA();
    const rideB = await queueRideB();

    // Unread rider message arrives for queued Ride B during Ride A
    useAppStore.getState().receiveNextRideChatMessage({
      id: 'chat_b_1',
      rideId: rideB.id,
      sender: 'rider',
      text: 'At main gate please',
      createdAt: new Date().toISOString(),
      read: false,
    });
    expect(useAppStore.getState().nextRideUnreadChatCount).toBe(1);

    await useAppStore.getState().completeTrip();
    expect(isChatReadOnly(useAppStore.getState().activeRide, rideA.id)).toBe(true);

    await useAppStore.getState().confirmPayment(false, 'cash');
    await useAppStore.getState().advanceAfterPayment();

    const promotedState = useAppStore.getState();
    expect(promotedState.activeRide?.id).toBe(rideB.id);
    expect(isChatReadOnly(promotedState.activeRide, rideA.id)).toBe(true);
    expect(isChatReadOnly(promotedState.activeRide, rideB.id)).toBe(false);
    expect(promotedState.chatMessages.some((m) => m.id === 'chat_b_1')).toBe(true);
    expect(promotedState.unreadChatCount).toBe(1);
    expect(promotedState.nextRideUnreadChatCount).toBe(0);
  });

  test('14. Issue 3 Throttle: blocks incoming offer while one is active and enforces accept/decline cooldowns', async () => {
    const first = await useAppStore.getState().triggerSimulatedRequest();
    expect(first).not.toBeNull();

    // While incomingRide is showing, socket/simulated offers must be ignored
    const duplicate = await useAppStore.getState().triggerSimulatedRequest();
    expect(duplicate).toBeNull();
    useAppStore.getState().setIncomingRide({ ...first!, id: 'SOCKET-DUP' });
    expect(useAppStore.getState().incomingRide?.id).toBe(first!.id);

    // Decline applies MIN_GAP_BETWEEN_OFFERS_MS cooldown
    await useAppStore.getState().declineIncomingRide(false, first!.id);
    const duringDeclineCooldown = await useAppStore.getState().triggerSimulatedRequest();
    expect(duringDeclineCooldown).toBeNull();

    mockNowMs += DISPATCH_THROTTLE_POLICY.MIN_GAP_BETWEEN_OFFERS_MS + 1000;
    const afterDeclineCooldown = await useAppStore.getState().triggerSimulatedRequest();
    expect(afterDeclineCooldown).not.toBeNull();

    // Accept applies OFFER_COOLDOWN_AFTER_ACCEPT_MS cooldown + solo ACCEPTED blocks queued offers
    await useAppStore.getState().acceptIncomingRide(afterDeclineCooldown!.id);
    const whileAccepted = await useAppStore.getState().triggerSimulatedRequest();
    expect(whileAccepted).toBeNull();

    // Even after moving to STARTED, offer is blocked until OFFER_COOLDOWN_AFTER_ACCEPT_MS elapses
    await useAppStore.getState().markArrived();
    await useAppStore.getState().verifyAndStartRide('1234');
    mockNowMs += 30_000;
    expect(await useAppStore.getState().triggerSimulatedRequest()).toBeNull();

    mockNowMs += DISPATCH_THROTTLE_POLICY.OFFER_COOLDOWN_AFTER_ACCEPT_MS;
    const queued = await useAppStore.getState().triggerSimulatedRequest();
    expect(queued).not.toBeNull();
  });

  test('15. Issue 3 Throttle: shared active ride blocks new trip offers and throttles mid-route join offers', async () => {
    const sharedRide = {
      ...buildDemoSharedIncomingRide('auto', 'SH-1'),
      status: RideStatus.STARTED,
    };
    const decisionShared = evaluateOfferThrottle({
      activeRide: sharedRide,
      nextRide: null,
      incomingRide: null,
      lastOfferAtMs: null,
      lastAcceptedAtMs: null,
      lastDeclinedAtMs: null,
      nowMs: mockNowMs,
    });
    expect(decisionShared.allowed).toBe(false);
    expect(decisionShared.reason).toBe('shared_in_progress');
  });
});
