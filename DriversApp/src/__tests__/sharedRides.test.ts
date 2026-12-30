import { createRealAdapter } from '../services/api/realAdapter';
import { HttpClient } from '../services/api/httpClient';
import {
  DEMO_MOBILE,
  DEMO_OTP,
  DEMO_RIDE_OTP,
  buildDemoSharedIncomingRide,
  buildDemoSharedJoinOffer,
} from '../mocks/driverData';
import { useAppStore } from '../store/useAppStore';
import {
  calculateSharedFareBreakdown,
  isVehicleEligibleForShared,
  splitFarePaise,
} from '../utils/fare';
import {
  acceptSharedJoinOffer,
  areAllSharedPaymentsCompleted,
  canAddSharedPassenger,
  cancelSharedPassenger,
  getNextPendingSharedStop,
  unpaidSharedDrops,
  currentDropGroup,
  getSharedPaymentProgress,
  getSharedSeatCapacity,
  isSharedRideAllCompleted,
  markSharedPassengerDropped,
  setSharedPassengerPayment,
  verifySharedPassengerOtp,
} from '../utils/rideStateMachine';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k: string) => store.get(k) ?? null),
      setItem: jest.fn(async (k: string, v: string) => {
        store.set(k, v);
      }),
      removeItem: jest.fn(async (k: string) => {
        store.delete(k);
      }),
    },
  };
});

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

jest.mock('expo-secure-store', () => {
  const sec = new Map<string, string>();
  return {
    isAvailableAsync: async () => true,
    getItemAsync: async (k: string) => sec.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => {
      sec.set(k, v);
    },
    deleteItemAsync: async (k: string) => {
      sec.delete(k);
    },
  };
});

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestBackgroundPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  hasServicesEnabledAsync: async () => true,
  getForegroundPermissionsAsync: async () => ({ granted: true }),
  getCurrentPositionAsync: async () => ({
    coords: { latitude: 17.44, longitude: 78.38, heading: 0 },
  }),
  watchPositionAsync: async () => ({ remove: jest.fn() }),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  scheduleNotificationAsync: jest.fn(async () => 'notif-1'),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

describe('Shared Rides (Auto & Cab only)', () => {
  test('splitFarePaise splits odd paise totals with zero rounding loss deterministically', () => {
    const equal3 = splitFarePaise(1000, 3);
    expect(equal3).toEqual([334, 333, 333]);
    expect(equal3.reduce((s, n) => s + n, 0)).toBe(1000);

    const equal3Repeat = splitFarePaise(1000, 3);
    expect(equal3Repeat).toEqual(equal3);

    const weighted = splitFarePaise(10_003, [1, 2, 1]);
    expect(weighted.reduce((s, n) => s + n, 0)).toBe(10_003);
    expect(weighted).toEqual([2501, 5002, 2500]);
  });

  test('bike is excluded from shared rides; auto has capacity 3 and cab has capacity 4', () => {
    expect(isVehicleEligibleForShared('bike')).toBe(false);
    expect(isVehicleEligibleForShared('auto')).toBe(true);
    expect(isVehicleEligibleForShared('cab')).toBe(true);
    expect(getSharedSeatCapacity('bike')).toBe(0);
    expect(getSharedSeatCapacity('auto')).toBe(3);
    expect(getSharedSeatCapacity('cab')).toBe(4);
  });

  test('calculateSharedFareBreakdown computes discounted fares, per-passenger commission, and shared bonus', () => {
    const summary = calculateSharedFareBreakdown({
      vehicleType: 'cab',
      passengerBaseGrossPaise: [15_000, 12_000],
      sharedDiscountPercent: 20,
      sharedBonusPaise: 1_500,
    });
    expect(summary.passengers[0].discountedFarePaise).toBe(12_000);
    expect(summary.passengers[1].discountedFarePaise).toBe(9_600);
    expect(summary.totalFarePaise).toBe(21_600);
    expect(summary.sharedBonusPaise).toBe(1_500);
    expect(summary.driverNetPaise).toBe(
      summary.passengers[0].netPaise + summary.passengers[1].netPaise + 1_500,
    );
  });

  test('shared ride state machine enforces OTP, per-passenger drops, no-show isolation, and capacity on mid-route join', () => {
    const ride = buildDemoSharedIncomingRide('auto', 't1');
    const shared0 = ride.sharedRide!;
    expect(shared0.seatCapacity).toBe(3);
    expect(shared0.seatsFilled).toBe(2);
    expect(isSharedRideAllCompleted(shared0)).toBe(false);

    // Wrong OTP blocked
    const badOtp = verifySharedPassengerOtp(shared0, shared0.passengers[0].id, '9999');
    expect(badOtp.ok).toBe(false);

    // Valid OTP boards P1
    const okOtp1 = verifySharedPassengerOtp(shared0, shared0.passengers[0].id, shared0.passengers[0].otp);
    expect(okOtp1.ok).toBe(true);
    expect(okOtp1.shared.passengers[0].status).toBe('PICKED');

    // Mid-route join fits within auto capacity (2 + 1 <= 3)
    const joinOffer = buildDemoSharedJoinOffer('auto');
    expect(canAddSharedPassenger(okOtp1.shared, 1)).toBe(true);
    const joined = acceptSharedJoinOffer(okOtp1.shared, joinOffer);
    expect(joined.accepted).toBe(true);
    expect(joined.shared.seatsFilled).toBe(3);
    expect(joined.shared.passengers).toHaveLength(3);

    // Capacity now full (3/3): another join must fail
    const extraOffer = buildDemoSharedJoinOffer('auto');
    extraOffer.passenger.id = 'pax_overflow';
    const overflow = acceptSharedJoinOffer(joined.shared, extraOffer);
    expect(overflow.accepted).toBe(false);
    expect(overflow.reason).toBe('CAPACITY_FULL');

    // Mark P2 as NO_SHOW — only P2 is cancelled, P1 and P3 stay active
    const afterNoShow = cancelSharedPassenger(
      joined.shared,
      joined.shared.passengers[1].id,
      'NO_SHOW',
    );
    expect(afterNoShow.passengers[1].status).toBe('NO_SHOW');
    expect(afterNoShow.passengers[0].status).toBe('PICKED');
    expect(afterNoShow.passengers[2].status).toBe('WAITING');
    expect(isSharedRideAllCompleted(afterNoShow)).toBe(false);

    // Board P3 & drop P1 and P3 -> completed!
    const p3Otp = verifySharedPassengerOtp(afterNoShow, afterNoShow.passengers[2].id, afterNoShow.passengers[2].otp);
    expect(p3Otp.ok).toBe(true);
    const firstDrop = getNextPendingSharedStop(p3Otp.shared)!;
    const sameLocation = {
      ...p3Otp.shared,
      stops: p3Otp.shared.stops.map(stop => stop.type === 'drop'
        ? { ...stop, latitude: firstDrop.latitude, longitude: firstDrop.longitude }
        : stop),
    };
    const group = currentDropGroup(sameLocation);
    expect(group).toHaveLength(2);
    const dropped = group.reduce((ride, stop) => markSharedPassengerDropped(ride, stop.passengerId), sameLocation);
    expect(unpaidSharedDrops(dropped)).toHaveLength(2);
    const partial = setSharedPassengerPayment(dropped, group[0].passengerId, 'cash');
    expect(unpaidSharedDrops(partial).map(p => p.id)).toEqual([group[1].passengerId]);
    expect(unpaidSharedDrops(setSharedPassengerPayment(partial, group[1].passengerId, 'upi'))).toHaveLength(0);

    const d1 = markSharedPassengerDropped(p3Otp.shared, afterNoShow.passengers[0].id);
    expect(isSharedRideAllCompleted(d1)).toBe(false);
    const d3 = markSharedPassengerDropped(d1, afterNoShow.passengers[2].id);
    expect(isSharedRideAllCompleted(d3)).toBe(true);
    expect(getNextPendingSharedStop(d3)).toBeNull();

    // Per-passenger payments
    expect(areAllSharedPaymentsCompleted(d3)).toBe(false);
    const paid1 = setSharedPassengerPayment(d3, d3.passengers[0].id, 'upi', 'completed');
    const paid3 = setSharedPassengerPayment(paid1, paid1.passengers[2].id, 'cash', 'completed');
    expect(areAllSharedPaymentsCompleted(paid3)).toBe(true);
  });

  test('store blocks shared requests for bike drivers and respects acceptSharedRides toggle', async () => {
    const store = useAppStore.getState();
    await store.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    useAppStore.getState().initKycForDriver(useAppStore.getState().driver!.id, true);
    await useAppStore.getState().activateApprovedDriver();
    await useAppStore.getState().completeTraining();
    await useAppStore.getState().setOnline(true);

    // Bike driver cannot receive shared requests
    useAppStore.setState((s) => ({
      driver: s.driver ? { ...s.driver, vehicle: { ...s.driver.vehicle!, type: 'bike' } } : null,
      acceptSharedRides: true,
    }));
    const bikeReq = await useAppStore.getState().triggerSimulatedSharedRequest();
    expect(bikeReq).toBeNull();

    // Cab driver with acceptSharedRides = false gets null
    useAppStore.setState((s) => ({
      driver: s.driver ? { ...s.driver, vehicle: { ...s.driver.vehicle!, type: 'cab' } } : null,
      acceptSharedRides: false,
    }));
    const disabledReq = await useAppStore.getState().triggerSimulatedSharedRequest();
    expect(disabledReq).toBeNull();

    const liveOffer = buildDemoSharedIncomingRide('cab', 'live-shared');
    useAppStore.getState().setIncomingRide(liveOffer);
    expect(useAppStore.getState().incomingRide).toBeNull();

    // Cab driver with acceptSharedRides = true gets a shared request
    useAppStore.getState().setAcceptSharedRides(true);
    useAppStore.getState().setIncomingRide(buildDemoSharedIncomingRide('auto', 'wrong-type'));
    expect(useAppStore.getState().incomingRide).toBeNull();
    const cabReq = await useAppStore.getState().triggerSimulatedSharedRequest();
    expect(cabReq?.rideMode).toBe('shared');
    expect(cabReq?.sharedRide?.vehicleType).toBe('cab');
    expect(cabReq?.sharedRide?.seatCapacity).toBe(4);
  });

  test('Issue 4: payment confirmation toggle records paidAt, supports undo before finish, and tracks progress', async () => {
    const sharedRide = buildDemoSharedIncomingRide('cab', 'pay_toggle_1');
    const pax1 = sharedRide.sharedRide!.passengers[0];
    const pax2 = sharedRide.sharedRide!.passengers[1];

    // Toggle P1 ON via UPI -> completed + paidAt
    const s1 = setSharedPassengerPayment(sharedRide.sharedRide!, pax1.id, 'upi', 'completed', '2026-12-07T10:00:00.000Z');
    expect(s1.passengers[0].paymentStatus).toBe('completed');
    expect(s1.passengers[0].paidAt).toBe('2026-12-07T10:00:00.000Z');
    expect(getSharedPaymentProgress(s1)).toEqual({ paidCount: 1, totalCount: 2 });
    expect(areAllSharedPaymentsCompleted(s1)).toBe(false);

    // Undo P1 before finalize -> pending & paidAt cleared
    const s1Undo = setSharedPassengerPayment(s1, pax1.id, 'upi', 'pending');
    expect(s1Undo.passengers[0].paymentStatus).toBe('pending');
    expect(s1Undo.passengers[0].paidAt).toBeUndefined();
    expect(getSharedPaymentProgress(s1Undo)).toEqual({ paidCount: 0, totalCount: 2 });

    // Confirm both P1 (cash) and P2 (upi) -> all paid, progress 2 of 2
    const sBoth = setSharedPassengerPayment(
      setSharedPassengerPayment(s1Undo, pax1.id, 'cash', 'completed', '2026-12-07T10:01:00.000Z'),
      pax2.id,
      'upi',
      'completed',
      '2026-12-07T10:02:00.000Z',
    );
    expect(getSharedPaymentProgress(sBoth)).toEqual({ paidCount: 2, totalCount: 2 });
    expect(areAllSharedPaymentsCompleted(sBoth)).toBe(true);

    // Store solo ride toggle ON -> OFF (undo) -> confirmPayment finalizes receipt
    const store = useAppStore.getState();
    await store.logout();
    await store.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    useAppStore.getState().initKycForDriver(useAppStore.getState().driver!.id, true);
    await useAppStore.getState().activateApprovedDriver();
    await useAppStore.getState().completeTraining();
    await useAppStore.getState().setOnline(true);

    const soloReq = await useAppStore.getState().triggerSimulatedRequest({ forceMode: 'solo' });
    expect(soloReq).not.toBeNull();
    await useAppStore.getState().acceptIncomingRide(soloReq!.id);
    await useAppStore.getState().markArrived();
    await useAppStore.getState().verifyAndStartRide(DEMO_RIDE_OTP);
    await useAppStore.getState().completeTrip();

    await useAppStore.getState().setSoloPassengerPayment(true, 'cash');
    expect(useAppStore.getState().activeRide?.paymentStatus).toBe('completed');
    expect(useAppStore.getState().activeRide?.paidAt).toBeTruthy();
    expect(useAppStore.getState().activeRide?.receiptFinalized).toBe(false);

    await useAppStore.getState().setSoloPassengerPayment(false, 'cash');
    expect(useAppStore.getState().activeRide?.paymentStatus).toBe('pending');
    expect(useAppStore.getState().activeRide?.paidAt).toBeUndefined();

    await useAppStore.getState().setSoloPassengerPayment(true, 'cash');
    const finalizedOk = await useAppStore.getState().confirmPayment(false, 'cash');
    expect(finalizedOk).toBe(true);
    expect(useAppStore.getState().activeRide?.receiptFinalized).toBe(true);
  });

  test('mid-way shared passenger request arrives via socket/stream and driver can accept or reject without manually adding', async () => {
    const store = useAppStore.getState();
    await store.logout();
    await store.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    useAppStore.getState().initKycForDriver(useAppStore.getState().driver!.id, true);
    await useAppStore.getState().activateApprovedDriver();
    await useAppStore.getState().completeTraining();
    await useAppStore.getState().setOnline(true);

    useAppStore.setState((s) => ({
      driver: s.driver ? { ...s.driver, vehicle: { ...s.driver.vehicle!, type: 'auto' } } : null,
      acceptSharedRides: true,
    }));

    const sharedReq = await useAppStore.getState().triggerSimulatedSharedRequest();
    expect(sharedReq?.rideMode).toBe('shared');
    await useAppStore.getState().acceptIncomingRide(sharedReq!.id);

    // Move beyond accept cooldown so mid-way passenger join request is eligible
    useAppStore.setState({ lastAcceptedAtMs: null, lastOfferAtMs: null, lastDeclinedAtMs: null });

    const joinOffer = buildDemoSharedJoinOffer('auto');
    useAppStore.getState().receiveSharedJoinOffer(joinOffer);
    expect(useAppStore.getState().activeRide?.sharedRide?.pendingJoinOffer?.id).toBe(joinOffer.id);

    // Rejecting clears pendingJoinOffer without increasing seats
    await useAppStore.getState().respondSharedJoinOffer(false);
    expect(useAppStore.getState().activeRide?.sharedRide?.pendingJoinOffer).toBeNull();
    expect(useAppStore.getState().activeRide?.sharedRide?.seatsFilled).toBe(2);

    // Another mid-way request arrives after cooldown and driver accepts it
    useAppStore.setState({ lastAcceptedAtMs: null, lastOfferAtMs: null, lastDeclinedAtMs: null });
    const joinOffer2 = buildDemoSharedJoinOffer('auto');
    joinOffer2.id = 'join_offer_2';
    joinOffer2.passenger.id = 'pax_mid_2';
    useAppStore.getState().receiveSharedJoinOffer(joinOffer2);
    expect(useAppStore.getState().activeRide?.sharedRide?.pendingJoinOffer?.id).toBe('join_offer_2');

    await useAppStore.getState().respondSharedJoinOffer(true);
    expect(useAppStore.getState().activeRide?.sharedRide?.pendingJoinOffer).toBeNull();
    expect(useAppStore.getState().activeRide?.sharedRide?.seatsFilled).toBe(3);
    expect(
      useAppStore.getState().activeRide?.sharedRide?.passengers.some((p) => p.id === 'pax_mid_2'),
    ).toBe(true);
  });

  test('manualDemo triggers a shared ride request right after declining and advances through the full shared trip flow', async () => {
    const store = useAppStore.getState();
    await store.logout();
    await store.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    useAppStore.getState().initKycForDriver(useAppStore.getState().driver!.id, true);
    await useAppStore.getState().activateApprovedDriver();
    await useAppStore.getState().completeTraining();
    await useAppStore.getState().setOnline(true);

    useAppStore.setState((s) => ({
      driver: s.driver ? { ...s.driver, vehicle: { ...s.driver.vehicle!, type: 'cab' } } : null,
      acceptSharedRides: true,
    }));

    // Decline an initial solo offer so cooldowns are freshly active
    const firstOffer = await useAppStore.getState().triggerSimulatedRequest({ forceMode: 'solo' });
    expect(firstOffer).not.toBeNull();
    await useAppStore.getState().declineIncomingRide(false, firstOffer!.id);

    // Automatic stream stays blocked by cooldown, but manualDemo shared request triggers immediately
    const autoDuringCooldown = await useAppStore.getState().triggerSimulatedSharedRequest();
    expect(autoDuringCooldown).toBeNull();

    const sharedDemoReq = await useAppStore
      .getState()
      .triggerSimulatedSharedRequest({ manualDemo: true });
    expect(sharedDemoReq).not.toBeNull();
    expect(sharedDemoReq?.rideMode).toBe('shared');

    // Proceed through the full shared ride lifecycle
    const accepted = await useAppStore.getState().acceptIncomingRide(sharedDemoReq!.id);
    expect(accepted?.rideMode).toBe('shared');
    await useAppStore.getState().markArrived();

    const p1 = useAppStore.getState().activeRide!.sharedRide!.passengers[0];
    const started = await useAppStore.getState().verifyAndStartRide(p1.otp);
    expect(started).toBe(true);

    const state = useAppStore.getState;
    for (let i = 0; i < state().activeRide!.sharedRide!.stops.length; i++) {
      const shared = state().activeRide!.sharedRide!;
      const stop = getNextPendingSharedStop(shared);
      if (!stop) break;
      const pax = shared.passengers.find(p => p.id === stop.passengerId)!;
      if (stop.type === 'pickup') {
        expect(await state().verifySharedPickup(pax.id, pax.otp)).toBe(true);
        continue;
      }
      await state().dropSharedPassenger(pax.id);
      const due = state().activeRide!.sharedRide!;
      expect(getNextPendingSharedStop(due)).toBeNull();
      await expect(state().completeTrip()).rejects.toThrow('SHARED_STOPS_INCOMPLETE');
      await Promise.all(unpaidSharedDrops(due).map(p => state().confirmSharedPassengerPayment(p.id, 'upi', 'completed')));
    }
    await state().completeTrip();
    const finalized = await useAppStore.getState().confirmPayment(false, 'upi');
    expect(finalized).toBe(true);
  });
});

test('shared ride updates send one authenticated request for the selected trip', async () => {
  const ride = buildDemoSharedIncomingRide('auto', 'sync-test');
  const request = jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue(ride);
  try {
    const api = createRealAdapter('https://example.invalid');
    await expect(api.rides.syncSharedRideState!('ride/1', ride.sharedRide!)).resolves.toEqual(ride);
    expect(request).toHaveBeenCalledWith('/api/v1/rides/ride%2F1/shared/sync', {
      method: 'POST', body: { sharedRide: ride.sharedRide }, retries: 0,
    });
  } finally {
    request.mockRestore();
  }
});
