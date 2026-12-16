import { NavigationContainerRefWithCurrent } from '@react-navigation/native';

import { SCHEDULED_RIDE_POLICY } from '../config/policy';
import { DEMO_MOBILE, DEMO_OTP } from '../mocks/driverData';
import { navigateAfterPayment, resetPostPaymentNavigationGuard } from '../navigation/rideNavigation';
import { RootStackParamList } from '../navigation/types';
import { createMockSchedulingApi } from '../services/scheduling/mockSchedulingApi';
import {
  buildReminderSchedulePlan,
  cancelRideReminders,
  recalculateAllScheduledReminders,
  syncRemindersForRide,
} from '../services/notifications/scheduledReminders';
import { useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { Ride, RideStatus, ScheduledRide, ScheduledRideStatus } from '../types';
import {
  canMarkScheduledArrived,
  canTransitionScheduledRide,
  computeReleasePenaltyInfo,
  computeScheduledNetEstimate,
  detectScheduledAcceptConflict,
  groupScheduledRidesByIstDay,
  isOfferExpired,
  isOfferInBroadcastWindow,
  isWithinStartHeadingWindow,
  SCHEDULED_RIDE_TRANSITIONS,
  transitionScheduledRideStatus,
} from '../utils/scheduledRideStateMachine';
import { resolvePostPaymentDecision } from '../utils/rideStateMachine';

interface NodeFs {
  readFileSync: (p: string, enc: string) => string;
}
interface NodePath {
  join: (...parts: string[]) => string;
}
declare const require: (id: string) => unknown;
declare const __dirname: string;
const fs = require('fs') as NodeFs;
const path = require('path') as NodePath;

const mockAsyncStore = new Map<string, string>();
const mockSecureStore = new Map<string, string>();
const scheduledNotificationCalls: {
  identifier?: string;
  title: string;
  body: string;
  dateMs: number;
  data?: Record<string, unknown>;
}[] = [];
const cancelledNotificationIds: string[] = [];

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

let mockNotifPermGranted = true;
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({
    granted: mockNotifPermGranted,
    canAskAgain: true,
    status: mockNotifPermGranted ? 'granted' : 'denied',
  })),
  requestPermissionsAsync: jest.fn(async () => ({
    granted: mockNotifPermGranted,
    canAskAgain: true,
    status: mockNotifPermGranted ? 'granted' : 'denied',
  })),
  scheduleNotificationAsync: jest.fn(
    async (req: {
      identifier?: string;
      content: { title: string; body: string; data?: Record<string, unknown> };
      trigger: { date?: Date | number } | null;
    }) => {
      const id = req.identifier ?? `notif_${scheduledNotificationCalls.length + 1}`;
      const triggerDate = req.trigger && 'date' in req.trigger ? req.trigger.date : undefined;
      const dateMs =
        triggerDate instanceof Date
          ? triggerDate.getTime()
          : typeof triggerDate === 'number'
            ? triggerDate
            : Date.now();
      scheduledNotificationCalls.push({
        identifier: id,
        title: req.content.title,
        body: req.content.body,
        dateMs,
        data: req.content.data,
      });
      return id;
    },
  ),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    cancelledNotificationIds.push(id);
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Medium: 'medium', Heavy: 'heavy' },
}));

function makeScheduledRide(overrides: Partial<ScheduledRide> = {}): ScheduledRide {
  const baseMs = Date.parse('2026-12-03T12:00:00.000Z');
  const pickupMs = baseMs + 40 * 60_000;
  return {
    id: 'sched_1',
    referenceId: 'SCH-1001',
    status: 'OFFERED',
    pickupAt: new Date(pickupMs).toISOString(),
    pickup: {
      address: 'Rushikonda IT Park Gate 2, Visakhapatnam',
      latitude: 17.789,
      longitude: 83.379,
      landmark: 'Near APIIC Bus Stop',
    },
    drop: {
      address: 'Visakhapatnam Airport Terminal, Visakhapatnam',
      latitude: 17.7212,
      longitude: 83.2245,
    },
    distanceKm: 17.6,
    durationMinutes: 38,
    fareEstimatePaise: 85_000,
    fareBreakdown: {
      baseFare: 50,
      distanceFare: 731,
      timeFare: 69,
      surgeAmount: 0,
      tipAmount: 0,
      platformCommission: 170,
      gstOnCommission: 30.6,
      tdsAmount: 0.85,
      netEarnings: 648.55,
      grossTotal: 850,
      grossPaise: 85_000,
      commissionPaise: 17_000,
      gstPaise: 3_060,
      tdsPaise: 85,
      netPaise: 64_855,
    },
    bonusPaise: 5_000,
    paymentMethod: 'upi',
    passengerFirstName: 'Ananya',
    passengerNotes: '2 cabin bags, waiting at Gate 2',
    passengerPhone: '+91 9876501111',
    vehicleType: 'cab',
    offeredAt: new Date(baseMs).toISOString(),
    offerExpiresAt: new Date(pickupMs - 10 * 60_000).toISOString(),
    priority: false,
    source: 'server_broadcast',
    verificationOtp: '4821',
    qrPayload: 'YELLA:SCHED:sched_1',
    ...overrides,
  };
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

async function signInApprovedDriver(mobile = DEMO_MOBILE) {
  await useAppStore.getState().logout();
  await useAppStore.getState().sendOtp(mobile);
  await useAppStore.getState().verifyOtp(mobile, DEMO_OTP);
  useAppStore.getState().initKycForDriver(useAppStore.getState().driver!.id, true);
  await useAppStore.getState().activateApprovedDriver();
  await useAppStore.getState().completeTraining();
}

describe('Feature Pack 2 — Scheduled Rides', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    resetPostPaymentNavigationGuard();
    mockAsyncStore.clear();
    mockSecureStore.clear();
    scheduledNotificationCalls.length = 0;
    cancelledNotificationIds.length = 0;
    mockNotifPermGranted = true;
    useWalletPrototypeStore.getState().clearSessionData();
    await signInApprovedDriver();
  });

  test('1. Transition table: allows only valid transitions and throws on invalid transitions', () => {
    const allStatuses = Object.keys(SCHEDULED_RIDE_TRANSITIONS) as ScheduledRideStatus[];
    const offered = makeScheduledRide({ status: 'OFFERED' });

    const accepted = transitionScheduledRideStatus(offered, 'ACCEPTED');
    expect(accepted.status).toBe('ACCEPTED');
    expect(accepted.acceptedAt).toBeTruthy();

    const enRoute = transitionScheduledRideStatus(accepted, 'EN_ROUTE');
    expect(enRoute.status).toBe('EN_ROUTE');
    const arrived = transitionScheduledRideStatus(enRoute, 'ARRIVED');
    expect(arrived.status).toBe('ARRIVED');
    const started = transitionScheduledRideStatus(arrived, 'STARTED');
    expect(started.status).toBe('STARTED');
    const completed = transitionScheduledRideStatus(started, 'COMPLETED', { finalFarePaise: 90_000 });
    expect(completed.status).toBe('COMPLETED');
    expect(completed.finalFarePaise).toBe(90_000);

    // Invalid: OFFERED -> STARTED, ACCEPTED -> COMPLETED, STARTED -> RELEASED, terminal -> anything
    expect(canTransitionScheduledRide('OFFERED', 'STARTED')).toBe(false);
    expect(() => transitionScheduledRideStatus(offered, 'STARTED')).toThrow(
      /INVALID_SCHEDULED_RIDE_TRANSITION/,
    );
    expect(() => transitionScheduledRideStatus(started, 'RELEASED')).toThrow(
      /INVALID_SCHEDULED_RIDE_TRANSITION/,
    );
    for (const next of allStatuses) {
      expect(() => transitionScheduledRideStatus(completed, next)).toThrow(
        /INVALID_SCHEDULED_RIDE_TRANSITION/,
      );
    }
  });

  test('2. Offers appear only inside the broadcast window (mock clock) and expire cleanly', async () => {
    const t0 = Date.parse('2026-12-03T10:00:00.000Z');
    let nowMs = t0;
    const api = createMockSchedulingApi({ nowProvider: () => nowMs });

    const pickupSoon = new Date(t0 + 35 * 60_000).toISOString();
    const pickupFar = new Date(t0 + 95 * 60_000).toISOString();

    const offerSoon = makeScheduledRide({
      id: 'sched_soon',
      pickupAt: pickupSoon,
      offeredAt: new Date(t0 - 10 * 60_000).toISOString(),
      offerExpiresAt: new Date(t0 + 25 * 60_000).toISOString(),
    });
    const offerFar = makeScheduledRide({
      id: 'sched_far',
      pickupAt: pickupFar,
      offeredAt: new Date(t0 + 50 * 60_000).toISOString(),
      offerExpiresAt: new Date(t0 + 85 * 60_000).toISOString(),
    });

    expect(isOfferInBroadcastWindow(offerSoon, t0)).toBe(true);
    expect(isOfferInBroadcastWindow(offerFar, t0)).toBe(false);

    api.seedRidesForTest([offerSoon, offerFar]);
    const initialOffers = await api.listOffers();
    expect(initialOffers.map((o) => o.id)).toEqual(['sched_soon']);

    // Advance mock clock 55 minutes: offerSoon expires, offerFar enters T-45 window
    nowMs = t0 + 55 * 60_000;
    expect(isOfferExpired(offerSoon, nowMs)).toBe(true);
    expect(isOfferInBroadcastWindow(offerFar, nowMs)).toBe(true);
    const laterOffers = await api.listOffers();
    expect(laterOffers.map((o) => o.id)).toEqual(['sched_far']);
  });

  test('3. Accept is idempotent on double tap/retry and handles already-taken offers cleanly', async () => {
    const t0 = Date.parse('2026-12-03T10:00:00.000Z');
    const api = createMockSchedulingApi({ nowProvider: () => t0 });
    const offer = makeScheduledRide({
      id: 'sched_idem',
      pickupAt: new Date(t0 + 35 * 60_000).toISOString(),
      offeredAt: new Date(t0 - 5 * 60_000).toISOString(),
      offerExpiresAt: new Date(t0 + 25 * 60_000).toISOString(),
    });
    const takenOffer = makeScheduledRide({
      id: 'sched_taken',
      pickupAt: new Date(t0 + 40 * 60_000).toISOString(),
      offeredAt: new Date(t0 - 5 * 60_000).toISOString(),
      offerExpiresAt: new Date(t0 + 30 * 60_000).toISOString(),
    });
    api.seedRidesForTest([offer, takenOffer]);
    api.markOfferTakenRemotely('sched_taken');

    const reqKey = 'accept_sched_idem_1';
    const [first, second] = await Promise.all([
      api.acceptRide({ rideId: 'sched_idem', driverId: 'drv_1', idempotencyKey: reqKey }),
      api.acceptRide({ rideId: 'sched_idem', driverId: 'drv_1', idempotencyKey: reqKey }),
    ]);
    expect(first.status).toBe('ACCEPTED');
    expect(second.id).toBe(first.id);
    expect(second.acceptedAt).toBe(first.acceptedAt);

    await expect(
      api.acceptRide({ rideId: 'sched_taken', driverId: 'drv_1', idempotencyKey: 'key_taken' }),
    ).rejects.toThrow(/OFFER_ALREADY_TAKEN/);
  });

  test('4. Conflict detection blocks overlap with another scheduled ride, activeRide, nextRide, and maxAccepted limit', () => {
    const t0 = Date.parse('2026-12-03T10:00:00.000Z');
    const pickup1 = new Date(t0 + 40 * 60_000).toISOString();
    const existing1 = makeScheduledRide({ id: 's1', status: 'ACCEPTED', pickupAt: pickup1, durationMinutes: 30 });

    // Within 45 min overlapBufferMinutes of existing1
    const candOverlap = makeScheduledRide({
      id: 's_overlap',
      pickupAt: new Date(t0 + 70 * 60_000).toISOString(),
      durationMinutes: 30,
    });
    const res1 = detectScheduledAcceptConflict({
      candidate: candOverlap,
      existingScheduled: [existing1],
      activeRide: null,
      nextRide: null,
      nowMs: t0,
    });
    expect(res1.hasConflict).toBe(true);
    expect(res1.reason).toBe('overlaps_scheduled_ride');

    // Overlaps activeRide
    const activeRide = {
      id: 'act_1',
      status: RideStatus.STARTED,
      etaMinutes: 20,
      distanceKm: 12,
    } as Ride;
    const candNearNow = makeScheduledRide({
      id: 's_act',
      pickupAt: new Date(t0 + 35 * 60_000).toISOString(),
    });
    const res2 = detectScheduledAcceptConflict({
      candidate: candNearNow,
      existingScheduled: [],
      activeRide,
      nextRide: null,
      nowMs: t0,
    });
    expect(res2.hasConflict).toBe(true);
    expect(res2.reason).toBe('overlaps_active_ride');

    // Overlaps nextRide
    const nextRide = {
      id: 'nxt_1',
      status: RideStatus.ACCEPTED,
      queueStatus: 'queued',
      queuedAt: new Date(t0).toISOString(),
      etaMinutes: 15,
      distanceKm: 10,
    } as Ride & { queueStatus: 'queued'; queuedAt: string };
    const candNearNext = makeScheduledRide({
      id: 's_nxt',
      pickupAt: new Date(t0 + 60 * 60_000).toISOString(),
    });
    const res3 = detectScheduledAcceptConflict({
      candidate: candNearNext,
      existingScheduled: [],
      activeRide: { ...activeRide, etaMinutes: 2, distanceKm: 1 },
      nextRide,
      nowMs: t0,
    });
    expect(res3.hasConflict).toBe(true);
    expect(res3.reason).toBe('overlaps_next_ride');

    // maxAcceptedScheduledRides (3)
    const three = [0, 1, 2].map((i) =>
      makeScheduledRide({
        id: `s_max_${i}`,
        status: 'ACCEPTED',
        pickupAt: new Date(t0 + (120 + i * 180) * 60_000).toISOString(),
      }),
    );
    const fourth = makeScheduledRide({
      id: 's_max_3',
      pickupAt: new Date(t0 + 700 * 60_000).toISOString(),
    });
    const res4 = detectScheduledAcceptConflict({
      candidate: fourth,
      existingScheduled: three,
      activeRide: null,
      nextRide: null,
      nowMs: t0,
    });
    expect(res4.hasConflict).toBe(true);
    expect(res4.reason).toBe('max_accepted_reached');
  });

  test('5. Reminders schedule at acceptance, T-30 and T-10; cancel/reschedule on release, time change, and logout; recalculate after restart', async () => {
    const t0 = Date.parse('2026-12-03T10:00:00.000Z');
    const pickupAt = new Date(t0 + 50 * 60_000).toISOString();
    const ride = makeScheduledRide({ id: 'sched_rem', status: 'ACCEPTED', pickupAt });

    const plan = buildReminderSchedulePlan(ride, t0);
    expect(plan.map((p) => p.offsetMinutes)).toEqual([0, 30, 10]);
    expect(plan[1].triggerAtMs).toBe(Date.parse(pickupAt) - 30 * 60_000);
    expect(plan[2].triggerAtMs).toBe(Date.parse(pickupAt) - 10 * 60_000);

    const ids = await syncRemindersForRide(ride, {
      language: 'en',
      nowMs: t0,
    });
    expect(ids).toHaveLength(3);
    // Privacy: no passenger phone number or full street address in lock-screen notification
    for (const call of scheduledNotificationCalls) {
      expect(call.body).not.toContain('9876501111');
      expect(call.body).not.toContain('Mindspace Gate 2');
    }

    // Time change reschedules
    const shiftedRide = { ...ride, pickupAt: new Date(t0 + 70 * 60_000).toISOString() };
    const shiftedIds = await syncRemindersForRide(shiftedRide, {
      language: 'hi',
      existingIds: ids,
      nowMs: t0,
    });
    expect(cancelledNotificationIds).toEqual(expect.arrayContaining(ids));
    expect(shiftedIds).toHaveLength(3);

    // Release cancels reminders
    await cancelRideReminders(shiftedIds);
    expect(cancelledNotificationIds).toEqual(expect.arrayContaining(shiftedIds));

    // Recalculate after restart restores reminders for ACCEPTED rides
    scheduledNotificationCalls.length = 0;
    const mapAfterRestart = await recalculateAllScheduledReminders([ride], {
      language: 'te',
      nowMs: t0,
    });
    expect(mapAfterRestart[ride.id]).toHaveLength(3);

    // Permission denied never blocks acceptance
    mockNotifPermGranted = false;
    const permDeniedIds = await syncRemindersForRide(ride, { language: 'en', nowMs: t0 });
    expect(permDeniedIds).toEqual([]);
  });

  test('6. Release returns ride to pool once, is blocked after STARTED, and shows penalty text only when policy says so', async () => {
    const t0 = Date.parse('2026-12-03T10:00:00.000Z');
    const api = createMockSchedulingApi({ nowProvider: () => t0 });
    const ride = makeScheduledRide({
      id: 'sched_rel',
      status: 'OFFERED',
      pickupAt: new Date(t0 + 40 * 60_000).toISOString(),
      offeredAt: new Date(t0 - 5 * 60_000).toISOString(),
      offerExpiresAt: new Date(t0 + 30 * 60_000).toISOString(),
    });
    api.seedRidesForTest([ride]);
    const accepted = await api.acceptRide({
      rideId: 'sched_rel',
      driverId: 'drv_1',
      idempotencyKey: 'acc_rel',
    });

    // Default releasePenaltyPaise is 0 -> no penalty warning
    expect(SCHEDULED_RIDE_POLICY.releasePenaltyPaise).toBe(0);
    const penaltyInfo = computeReleasePenaltyInfo(accepted, t0);
    expect(penaltyInfo.hasPenalty).toBe(false);

    const released1 = await api.releaseRide({
      rideId: 'sched_rel',
      driverId: 'drv_1',
      reason: 'vehicle_issue',
      idempotencyKey: 'rel_1',
    });
    const released2 = await api.releaseRide({
      rideId: 'sched_rel',
      driverId: 'drv_1',
      reason: 'vehicle_issue',
      idempotencyKey: 'rel_1',
    });
    expect(released1.status).toBe('RELEASED');
    expect(released2.releasedAt).toBe(released1.releasedAt);

    // Blocked after STARTED
    const startedRide = makeScheduledRide({
      id: 'sched_started',
      status: 'STARTED',
      pickupAt: new Date(t0 + 5 * 60_000).toISOString(),
    });
    api.seedRidesForTest([startedRide]);
    await expect(
      api.releaseRide({
        rideId: 'sched_started',
        driverId: 'drv_1',
        reason: 'other',
        idempotencyKey: 'rel_started',
      }),
    ).rejects.toThrow(/CANNOT_RELEASE_STARTED_RIDE/);
  });

  test('7. Scheduled to active transition at startHeadingWindow; Arrived blocked too early; Start blocked without PIN/QR', async () => {
    const t0 = Date.parse('2026-12-03T10:00:00.000Z');
    const pickupAt = new Date(t0 + 30 * 60_000).toISOString();
    const ride = makeScheduledRide({ id: 'sched_go', status: 'ACCEPTED', pickupAt });

    // T-30: outside T-20 startHeadingWindow
    expect(isWithinStartHeadingWindow(ride, t0)).toBe(false);
    // T-18: inside T-20 startHeadingWindow, but Arrived blocked before T-10
    const t18 = Date.parse(pickupAt) - 18 * 60_000;
    expect(isWithinStartHeadingWindow(ride, t18)).toBe(true);
    const tooEarlyArrived = canMarkScheduledArrived(pickupAt, t18);
    expect(tooEarlyArrived.allowed).toBe(false);
    expect(tooEarlyArrived.minutesRemaining).toBe(8);

    // T-9: Arrived allowed
    const t9 = Date.parse(pickupAt) - 9 * 60_000;
    expect(canMarkScheduledArrived(pickupAt, t9).allowed).toBe(true);

    // Store transition: startHeadingScheduledRide promotes into activeRide and blocks wrong PIN
    useAppStore.setState({ scheduledRides: [ride] });
    const startedHeading = await useAppStore.getState().startHeadingScheduledRide(ride.id, t18);
    expect(startedHeading?.status).toBe('EN_ROUTE');
    expect(useAppStore.getState().activeRide?.scheduledRideId).toBe(ride.id);

    const wrongPin = await useAppStore.getState().verifyAndStartRide('9999');
    expect(wrongPin).toBe(false);
    expect(useAppStore.getState().activeRide?.status).not.toBe(RideStatus.STARTED);
  });

  test('8. Post-payment navigation offers due scheduled ride without breaking queued nextRide behaviour', () => {
    const t0 = Date.parse('2026-12-03T10:00:00.000Z');
    const dueScheduled = makeScheduledRide({
      id: 'sched_due_post',
      status: 'ACCEPTED',
      pickupAt: new Date(t0 + 15 * 60_000).toISOString(),
    });
    const completedActive = {
      id: 'ride_done_1',
      status: RideStatus.COMPLETED,
      paymentStatus: 'completed',
    } as Ride;

    // When no queued nextRide, due scheduled ride is offered post-payment
    const decision = resolvePostPaymentDecision(
      { activeRide: completedActive, nextRide: null },
      { scheduledRides: [dueScheduled], nowMs: t0 },
    );
    expect(decision.type).toBe('PROMPT_SCHEDULED_RIDE');
    if (decision.type === 'PROMPT_SCHEDULED_RIDE') {
      expect(decision.scheduledRide.id).toBe('sched_due_post');
    }

    const { navRef, reset } = createMockNavRef(true);
    const navigated = navigateAfterPayment({
      outcome: 'PROMPT_SCHEDULED',
      settledRideId: completedActive.id,
      scheduledRideId: dueScheduled.id,
      navRef,
    });
    expect(navigated).toBe(true);
    expect(reset).toHaveBeenCalledWith({
      index: 0,
      routes: [
        {
          name: 'Main',
          params: {
            screen: 'ScheduledTab',
            params: {
              screen: 'ScheduledRideDetail',
              params: { rideId: dueScheduled.id, fromPostPayment: true },
            },
          },
        },
      ],
    });
  });

  test('9. Settlement: cash and online scheduled rides settle idempotently via settleRide; bonus credited once; net estimate matches policy', async () => {
    const estimate = computeScheduledNetEstimate(85_000, 'upi', true);
    expect(estimate.commissionPaise).toBe(17_000);
    expect(estimate.gstOnCommissionPaise).toBe(3_060);
    expect(estimate.tdsPaise).toBe(85);
    expect(estimate.netPaise).toBe(64_855);

    const wallet = useWalletPrototypeStore.getState();
    const beforeWithdrawable = wallet.balances.withdrawablePaise;
    const beforeDues = wallet.balances.duesPaise;

    // Online scheduled ride + bonus
    const onlineRide = makeScheduledRide({ id: 'sched_settle_on', paymentMethod: 'upi', bonusPaise: 5_000 });
    const res1 = wallet.settleCompletedRide({
      rideId: onlineRide.id,
      routeShort: 'HITEC City -> RGIA',
      paymentMode: 'ONLINE',
      farePaise: onlineRide.fareEstimatePaise,
    });
    const res1Dup = wallet.settleCompletedRide({
      rideId: onlineRide.id,
      routeShort: 'HITEC City -> RGIA',
      paymentMode: 'ONLINE',
      farePaise: onlineRide.fareEstimatePaise,
    });
    expect(res1.alreadySettled).toBe(false);
    expect(res1Dup.alreadySettled).toBe(true);

    const bonus1 = wallet.creditScheduledBonus({
      eventId: `sched_bonus_${onlineRide.id}`,
      rideId: onlineRide.id,
      bonusPaise: 5_000,
      routeShort: 'HITEC City -> RGIA',
    });
    const bonusDup = wallet.creditScheduledBonus({
      eventId: `sched_bonus_${onlineRide.id}`,
      rideId: onlineRide.id,
      bonusPaise: 5_000,
      routeShort: 'HITEC City -> RGIA',
    });
    expect(bonus1.alreadyCredited).toBe(false);
    expect(bonusDup.alreadyCredited).toBe(true);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(
      beforeWithdrawable + Math.max(0, estimate.netPaise - beforeDues) + 5_000,
    );

    // Cash scheduled ride deducts deductions from wallet/dues once
    const cashSettled = useWalletPrototypeStore.getState().settleCompletedRide({
      rideId: 'sched_settle_cash',
      routeShort: 'Jubilee Hills -> RGIA',
      paymentMode: 'CASH',
      farePaise: 85_000,
    });
    expect(cashSettled.alreadySettled).toBe(false);
    expect(cashSettled.ride.commissionPaise + cashSettled.ride.gstPaise + cashSettled.ride.tdsPaise).toBe(
      estimate.totalDeductionsPaise,
    );
  });

  test('10. IST grouping labels (Today / Tomorrow / date) behave accurately around midnight and month/year rollover', () => {
    // 2026-12-31 23:50 IST = 2026-12-31T18:20:00.000Z
    const nowDec31LateIst = Date.parse('2026-12-31T18:20:00.000Z');
    const rideToday = makeScheduledRide({
      id: 'g_today',
      pickupAt: '2026-12-31T18:25:00.000Z', // 23:55 IST on 31 Dec 2026
    });
    const rideTomorrow = makeScheduledRide({
      id: 'g_tomorrow',
      pickupAt: '2026-12-31T18:35:00.000Z', // 00:05 IST on 01 Jan 2027 (new year rollover!)
    });
    const rideLater = makeScheduledRide({
      id: 'g_later',
      pickupAt: '2027-01-02T04:30:00.000Z', // 10:00 IST on 02 Jan 2027
    });

    const groups = groupScheduledRidesByIstDay([rideLater, rideTomorrow, rideToday], nowDec31LateIst);
    expect(groups.map((g) => g.kind)).toEqual(['today', 'tomorrow', 'date']);
    expect(groups[0].key).toBe('2026-12-31');
    expect(groups[1].key).toBe('2027-01-01');
    expect(groups[2].key).toBe('2027-01-02');
  });

  test('11. Account isolation: logout clears scheduled rides and cancels reminders; another driver sees nothing', async () => {
    const t0 = Date.parse('2026-12-03T10:00:00.000Z');
    const ride = makeScheduledRide({
      id: 'sched_iso',
      status: 'ACCEPTED',
      pickupAt: new Date(t0 + 45 * 60_000).toISOString(),
    });
    useAppStore.setState({
      scheduledRides: [ride],
      scheduledNotificationIdsByRide: { sched_iso: ['notif_iso_1', 'notif_iso_2'] },
    });

    await useAppStore.getState().logout();
    expect(useAppStore.getState().scheduledRides).toEqual([]);
    expect(useAppStore.getState().scheduledOffers).toEqual([]);
    expect(cancelledNotificationIds).toEqual(expect.arrayContaining(['notif_iso_1', 'notif_iso_2']));

    // Sign in as another driver -> sees clean empty scheduled state
    await signInApprovedDriver('9988776655');
    expect(useAppStore.getState().scheduledRides).toEqual([]);
  });

  test('12. Translation key parity across en/hi/te and accessibility labels on scheduled screens', () => {
    const en = JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n/en.json'), 'utf8')) as Record<string, unknown>;
    const hi = JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n/hi.json'), 'utf8')) as Record<string, unknown>;
    const te = JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n/te.json'), 'utf8')) as Record<string, unknown>;

    const collectKeys = (obj: unknown, prefix = ''): string[] => {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [prefix];
      return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
        collectKeys(v, prefix ? `${prefix}.${k}` : k),
      );
    };

    const enKeys = collectKeys(en.scheduled, 'scheduled').sort();
    const hiKeys = collectKeys(hi.scheduled, 'scheduled').sort();
    const teKeys = collectKeys(te.scheduled, 'scheduled').sort();
    expect(enKeys.length).toBeGreaterThan(20);
    expect(hiKeys).toEqual(enKeys);
    expect(teKeys).toEqual(enKeys);
    expect((en.tabs as Record<string, string>).scheduled).toBeTruthy();
    expect((hi.tabs as Record<string, string>).scheduled).toBeTruthy();
    expect((te.tabs as Record<string, string>).scheduled).toBeTruthy();

    // Ensure every Pressable in scheduled components/screens includes accessibilityLabel
    const scheduledFiles = [
      '../components/scheduled/ScheduledRideCard.tsx',
      '../components/scheduled/ScheduledReminderBanner.tsx',
      '../screens/scheduled/ScheduledRidesScreen.tsx',
      '../screens/scheduled/ScheduledRideDetailScreen.tsx',
    ];
    for (const rel of scheduledFiles) {
      const content = fs.readFileSync(path.join(__dirname, rel), 'utf8');
      const pressableMatches = content.match(/<Pressable\b[\s\S]*?>/g) ?? [];
      for (const tag of pressableMatches) {
        expect(tag).toContain('accessibilityLabel');
      }
    }
  });
});
