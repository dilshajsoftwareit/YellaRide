import { DISPATCH_THROTTLE_POLICY, SECURITY_POLICY, WALLET_POLICY } from '../config/policy';
import { DEMO_MOBILE, DEMO_OTP, DEMO_RIDE_OTP } from '../mocks/data';
import { createMockAdapter } from '../services/api/mockAdapter';
import { createMockCallApi, createMockChatApi } from '../services/communication/mockCommAdapters';
import { createMockLivenessProvider } from '../services/kyc/livenessProvider';
import { useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { RideStatus } from '../types';
import { computeArrivedWaitState, validateNoShowEligibility } from '../utils/arrivedTimer';
import { evaluateDriverOnlineAvailability } from '../utils/goOnlineAvailability';
import { createUniqueId } from '../utils/id';
import { createOtpAttemptState, evaluateOtpAttempt, normalizeIndianMobile } from '../utils/otpAuth';
import { computeRideRequestSummary, triggerRideAlertCue } from '../utils/rideRequestHelpers';
import { buildSosSharePayload, dispatchSosAlert } from '../utils/sosController';

interface NodeFs {
  existsSync: (path: string) => boolean;
  readFileSync: (path: string, enc: string) => string;
}
interface NodePath {
  join: (...parts: string[]) => string;
}
declare const require: (id: string) => unknown;
declare const __dirname: string;

const fs = require('fs') as NodeFs;
const path = require('path') as NodePath;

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

jest.mock('expo-linking', () => ({
  openSettings: jest.fn(async () => undefined),
  openURL: jest.fn(async () => undefined),
  createURL: jest.fn((p: string) => `yellaride://${p}`),
}));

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

const mockScheduleNotificationAsync = jest.fn(async () => 'notif-1');
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  scheduleNotificationAsync: () => mockScheduleNotificationAsync(),
}));

const mockHapticsNotificationAsync = jest.fn(async () => undefined);
jest.mock('expo-haptics', () => ({
  NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
  ImpactFeedbackStyle: { Medium: 'medium' },
  notificationAsync: () => mockHapticsNotificationAsync(),
  impactAsync: jest.fn(async () => undefined),
}));

describe('Phase 3: Driver Journey, Safety, Onboarding & Communication', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('F-25 Arrived timer survives remount/background using server arrivedAt & validates no-show', async () => {
    const t0 = 1_700_000_000_000;
    jest.useFakeTimers();
    jest.setSystemTime(t0);

    const adapter = createMockAdapter();
    await adapter.auth.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    const req = await adapter.rides.simulateIncomingRequest('cab');
    await adapter.rides.acceptRide(req.id);
    const arrived1 = await adapter.rides.markArrived(req.id);
    expect(arrived1.arrivedAt).toBeDefined();

    // Advance 90s: re-calling markArrived must not reset arrivedAt
    jest.setSystemTime(t0 + 90_000);
    const arrived2 = await adapter.rides.markArrived(req.id);
    expect(arrived2.arrivedAt).toBe(arrived1.arrivedAt);

    // Remount computation sees 90s elapsed, still locked (< 180s)
    const state90 = computeArrivedWaitState(arrived2.arrivedAt, t0 + 90_000);
    expect(state90.elapsedSeconds).toBe(90);
    expect(state90.canMarkNoShow).toBe(false);
    expect(validateNoShowEligibility(arrived2.arrivedAt, t0 + 90_000).eligible).toBe(false);

    // API rejects premature no-show cancellation
    await expect(
      adapter.rides.cancelRide(req.id, 'Rider no-show', true),
    ).rejects.toThrow('NO_SHOW_WAIT_NOT_ELAPSED');

    // Advance past threshold (185s) -> unlocks and succeeds crediting no-show fee
    jest.setSystemTime(t0 + (WALLET_POLICY.noShowWaitSeconds + 5) * 1000);
    const stateUnlocked = computeArrivedWaitState(arrived2.arrivedAt, Date.now());
    expect(stateUnlocked.canMarkNoShow).toBe(true);

    const cancelled = await adapter.rides.cancelRide(req.id, 'Rider no-show', true);
    expect(cancelled.status).toBe(RideStatus.CANCELLED);
    expect(cancelled.cancellationFee).toBe(WALLET_POLICY.noShowFeeRupees);
  });

  test('F-14 SOS handles failure, resets holding, retries to sent, and labels links honestly', async () => {
    const failed = await dispatchSosAlert({
      rideId: 'ride_101',
      coords: { latitude: 17.44, longitude: 78.38 },
      triggerSos: async () => {
        throw new Error('Network unreachable');
      },
    });
    expect(failed.status).toBe('failed');
    expect(failed.holding).toBe(false);
    expect(failed.errorMessage).toContain('Network unreachable');

    const retried = await dispatchSosAlert({
      rideId: 'ride_101',
      coords: { latitude: 17.44, longitude: 78.38 },
      triggerSos: async () => ({ incidentId: 'SOS-991' }),
    });
    expect(retried.status).toBe('sent');
    expect(retried.holding).toBe(false);
    expect(retried.incidentId).toBe('SOS-991');

    const liveShare = await buildSosSharePayload({
      rideId: 'ride_101',
      coords: { latitude: 17.44, longitude: 78.38 },
      shareLiveTrip: async (id) => ({ shareUrl: `https://track.yellaride.demo/trip/${id}` }),
    });
    expect(liveShare.isLiveTripLink).toBe(true);
    expect(liveShare.labelKey).toBe('safety.shareLiveTrip');

    const staticShare = await buildSosSharePayload({
      coords: { latitude: 17.44, longitude: 78.38 },
      shareLiveTrip: async () => ({ shareUrl: '' }),
    });
    expect(staticShare.isLiveTripLink).toBe(false);
    expect(staticShare.labelKey).toBe('safety.shareStaticSnapshot');
    expect(staticShare.message.toLowerCase()).toContain('static');
  });

  test('F-29 +91/space/dash phone normalization and OTP lockout after repeated wrong codes', async () => {
    expect(normalizeIndianMobile('+91 98765-43210')).toBe('9876543210');
    expect(normalizeIndianMobile('0091 98765 43210')).toBe('9876543210');
    expect(normalizeIndianMobile('098765-43210')).toBe('9876543210');

    let state = createOtpAttemptState();
    const baseMs = 1_700_000_000_000;
    for (let i = 1; i < SECURITY_POLICY.maxLoginOtpAttempts; i += 1) {
      const res = evaluateOtpAttempt(state, false, baseMs + i * 1000);
      state = res.nextState;
      expect(res.locked).toBe(false);
      expect(res.attemptsRemaining).toBe(SECURITY_POLICY.maxLoginOtpAttempts - i);
    }
    const lockedRes = evaluateOtpAttempt(state, false, baseMs + 10_000);
    expect(lockedRes.locked).toBe(true);
    expect(lockedRes.attemptsRemaining).toBe(0);

    // Adapter enforces lockout too
    const adapter = createMockAdapter();
    for (let i = 1; i < SECURITY_POLICY.maxLoginOtpAttempts; i += 1) {
      await expect(adapter.auth.verifyOtp('9876543210', '000000')).rejects.toThrow('INVALID_OTP');
    }
    await expect(adapter.auth.verifyOtp('9876543210', '000000')).rejects.toThrow('OTP_LOCKED');
    await expect(adapter.auth.sendOtp('9876543210')).rejects.toThrow('OTP_LOCKED');
  });

  test('F-27/F-28 Onboarding requires KYC + liveness + separate training before going online', async () => {
    const liveness = createMockLivenessProvider();
    const failLiveness = await liveness.verifySelfieLiveness({
      driverId: 'drv_test',
      selfieUri: 'sample://selfie.jpg',
      simulateFailure: true,
    });
    expect(failLiveness.verified).toBe(false);
    expect(failLiveness.nextStep).toBeTruthy();

    const okLiveness = await liveness.verifySelfieLiveness({
      driverId: 'drv_test',
      selfieUri: 'sample://selfie.jpg',
    });
    expect(okLiveness.verified).toBe(true);

    const store = useAppStore.getState();
    await store.logout();
    await store.register({
      name: 'Kiran Rao',
      mobile: '9876500111',
      city: 'Visakhapatnam',
      language: 'en',
    });
    await store.verifyOtp('9876500111', DEMO_OTP);

    // Cannot go online when KYC not approved
    const blockedKyc = await useAppStore.getState().setOnline(true);
    expect(blockedKyc.ok).toBe(false);
    expect(blockedKyc.reason).toBe('kyc_pending');

    // Demo-approving KYC keeps trainingCompleted = false (never auto-completed)
    await useAppStore.getState().demoApproveKyc();
    await useAppStore.getState().activateApprovedDriver();
    expect(useAppStore.getState().driver?.kycStatus).toBe('APPROVED');
    expect(useAppStore.getState().driver?.trainingCompleted).toBe(false);

    const blockedTraining = await useAppStore.getState().setOnline(true);
    expect(blockedTraining.ok).toBe(false);
    expect(blockedTraining.reason).toBe('training_incomplete');

    await useAppStore.getState().completeTraining();
    expect(useAppStore.getState().driver?.trainingCompleted).toBe(true);
    const unlocked = await useAppStore.getState().setOnline(true);
    expect(unlocked.ok).toBe(true);
    await useAppStore.getState().setOnline(false);
  });

  test('F-30 CallApi and ChatApi state machines including failure and retry', async () => {
    const callApi = createMockCallApi();
    const failed = await callApi.startCall({
      riderName: 'Asha',
      riderPhone: '9876543210',
      simulateFailure: true,
    });
    expect(failed.state).toBe('failed');

    const started = await callApi.startCall({
      riderName: 'Asha',
      riderPhone: '9876543210',
    });
    expect(started.state).toBe('connecting');
    const connected = await callApi.connectCall(started.sessionId);
    expect(connected.state).toBe('connected');
    const muted = await callApi.setMute(started.sessionId, true);
    expect(muted.muted).toBe(true);
    const ended = await callApi.endCall(started.sessionId);
    expect(ended.state).toBe('ended');

    const adapter = createMockAdapter();
    const chatApi = createMockChatApi(adapter.chat);
    await expect(
      chatApi.sendMessage('ride_1', 'On the way', { simulateFailure: true }),
    ).rejects.toThrow('CHAT_DELIVERY_FAILED');

    const sent = await chatApi.sendMessage('ride_1', 'At the gate');
    expect(sent.deliveryStatus).toBe('sent');
    const delivery = await chatApi.checkDelivery('ride_1', sent.id);
    expect(delivery).toBe('delivered');

    // Store chat delivery + retry flow (active accepted ride required by FP1-T4)
    useAppStore.setState({
      activeRide: {
        id: 'ride_1',
        status: RideStatus.ACCEPTED,
        rider: { id: 'r1', name: 'Asha', rating: 4.9, phone: '9876543210', totalRides: 5 },
        pickup: { latitude: 17.44, longitude: 78.38, address: 'HITEC City' },
        drop: { latitude: 17.45, longitude: 78.39, address: 'Madhapur' },
        fare: 120,
        fareBreakdown: {
          baseFare: 40,
          distanceFare: 60,
          timeFare: 20,
          surgeAmount: 0,
          tipAmount: 0,
          platformCommission: 24,
          netEarnings: 96,
          grossTotal: 120,
        },
        distanceKm: 4,
        etaMinutes: 8,
        paymentMethod: 'upi',
        paymentStatus: 'pending',
        verificationOtp: '1234',
        qrPayload: 'YR:ride_1',
        requestedAt: new Date().toISOString(),
      },
    });
    await useAppStore.getState().sendChat('ride_1', 'Bad network test', { simulateFailure: true });
    const failedMsg = useAppStore.getState().chatMessages.find((m) => m.text === 'Bad network test');
    expect(failedMsg?.deliveryStatus).toBe('failed');

    await useAppStore.getState().retryChatMessage('ride_1', failedMsg!.id);
    const retriedMsg = useAppStore.getState().chatMessages.find((m) => m.text === 'Bad network test');
    expect(retriedMsg?.deliveryStatus).toBe('delivered');
  });

  test('Ride payment persists paymentMethod and finishes without RateRider; ride request alerts & dues block', async () => {
    const store = useAppStore.getState();
    await store.logout();
    await store.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    await useAppStore.getState().setOnline(true);

    const req = await useAppStore.getState().triggerSimulatedRequest();
    expect(req).not.toBeNull();
    const summary = computeRideRequestSummary(req!);
    expect(summary.estimatedNetRupees).toBeLessThan(summary.grossFareRupees);
    expect(summary.destinationAddress).toBe(req!.drop.address);

    // Flush fire-and-forget cue microtasks from triggerSimulatedRequest before testing muted mode
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    mockScheduleNotificationAsync.mockClear();
    mockHapticsNotificationAsync.mockClear();
    await triggerRideAlertCue({ ride: req!, notificationsEnabled: true, muted: true });
    expect(mockScheduleNotificationAsync).not.toHaveBeenCalled();
    expect(mockHapticsNotificationAsync).not.toHaveBeenCalled();
    await triggerRideAlertCue({ ride: req!, notificationsEnabled: true, muted: false });
    expect(mockHapticsNotificationAsync).toHaveBeenCalled();
    expect(mockScheduleNotificationAsync).toHaveBeenCalled();

    // Auto-decline sets acceptance penalty & toast
    await useAppStore.getState().declineIncomingRide(true, req!.id);
    expect(useAppStore.getState().incomingRide).toBeNull();
    expect(useAppStore.getState().toast?.text).toContain('auto-declined');

    // Dues/offline-blocked prevents receiving rides & going online
    await useAppStore.getState().setOnline(false);
    const blockedAvail = evaluateDriverOnlineAvailability({
      isOffline: false,
      kycStatus: 'APPROVED',
      trainingCompleted: true,
      walletMode: 'OFFLINE_BLOCKED',
      duesPaise: 200_000,
      duesHardLimitPaise: 150_000,
    });
    expect(blockedAvail.canGoOnline).toBe(false);
    expect(blockedAvail.canReceiveRides).toBe(false);
    expect(blockedAvail.fixTarget).toBe('pay_dues');

    useWalletPrototypeStore.setState((s) => ({
      demoControls: { ...s.demoControls, walletStateOverride: 'OFFLINE_BLOCKED' },
    }));
    const onlineAttempt = await useAppStore.getState().setOnline(true);
    expect(onlineAttempt.ok).toBe(false);
    expect(onlineAttempt.reason).toBe('offline_blocked');

    // Clear block & complete payment flow directly to receipt -> finalize (no RateRider step)
    useWalletPrototypeStore.setState((s) => ({
      demoControls: { ...s.demoControls, walletStateOverride: 'NORMAL' },
      balances: { ...s.balances, duesPaise: 0 },
    }));
    expect((await useAppStore.getState().setOnline(true)).ok).toBe(true);
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(
      Date.now() + DISPATCH_THROTTLE_POLICY.MIN_GAP_BETWEEN_OFFERS_MS + 1000,
    );
    await useAppStore.getState().triggerSimulatedRequest();
    nowSpy.mockRestore();
    await useAppStore.getState().acceptIncomingRide();
    await useAppStore.getState().markArrived();
    await useAppStore.getState().verifyAndStartRide(DEMO_RIDE_OTP);
    await useAppStore.getState().completeTrip();
    const ok = await useAppStore.getState().confirmPayment(false, 'cash');
    expect(ok).toBe(true);
    expect(useAppStore.getState().activeRide?.paymentMethod).toBe('cash');

    const finalized = await useAppStore.getState().finishCompletedRide();
    expect(finalized?.paymentMethod).toBe('cash');
    expect(useAppStore.getState().activeRide).toBeNull();
    expect(useAppStore.getState().rideHistory[0].paymentMethod).toBe('cash');
  });

  test('F-37 Housekeeping: app.json removes ar, unique mock IDs, DocumentCaptureScreen uses LF line endings', () => {
    const appJson = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../app.json'), 'utf8'),
    );
    expect(appJson.expo.ios.infoPlist.CFBundleLocalizations).toEqual(['en', 'hi', 'te']);

    const ids = new Set(Array.from({ length: 50 }, () => createUniqueId('tx')));
    expect(ids.size).toBe(50);

    const docCaptureSrc = fs.readFileSync(
      path.join(__dirname, '../screens/onboarding/DocumentCaptureScreen.tsx'),
      'utf8',
    );
    expect(docCaptureSrc.includes('\r\n')).toBe(false);

    // RateRiderScreen & 6 dead legacy onboarding screens removed
    expect(fs.existsSync(path.join(__dirname, '../screens/ride/RateRiderScreen.tsx'))).toBe(false);
    for (const removed of [
      'PersonalDetailsScreen.tsx',
      'VehicleScreen.tsx',
      'DocumentsScreen.tsx',
      'DocumentOtpVerificationScreen.tsx',
      'BankUPIScreen.tsx',
      'VerificationStatusScreen.tsx',
    ]) {
      expect(fs.existsSync(path.join(__dirname, '../screens/onboarding', removed))).toBe(false);
    }
  });
});
