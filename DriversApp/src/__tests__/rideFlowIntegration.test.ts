import { DEMO_MOBILE, DEMO_OTP, DEMO_RIDE_OTP } from '../mocks/data';
import { useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { RideStatus } from '../types';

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

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  scheduleNotificationAsync: jest.fn(async () => 'notif-1'),
}));

describe('Full ride & wallet flow integration (mock adapter)', () => {
  test('mock document provider cannot verify a document or expose its full number', async () => {
    await useAppStore.getState().uploadDocument('pan', 'sample://pan.jpg', 'ABCDE1234F');

    const pan = useAppStore.getState().documents.find((document) => document.type === 'pan');
    expect(pan?.status).toBe('pending');
    expect(pan?.documentNumber).toBe('••••234F');
    await expect(useAppStore.getState().sendDocumentOtp('pan')).rejects.toThrow(
      'IDENTITY_PROVIDER_NOT_CONFIGURED',
    );
    await expect(useAppStore.getState().verifyDocumentOtp('pan', '123456')).resolves.toBe(false);

    const unchangedPan = useAppStore.getState().documents.find(
      (document) => document.type === 'pan',
    );
    expect(unchangedPan?.status).toBe('pending');
    expect(unchangedPan?.otpVerified).toBe(false);
  });

  test('Login -> KYC -> Online -> Accept -> Arrive -> Verify -> Complete -> Pay -> Rate -> Withdraw', async () => {
    const store = useAppStore.getState();

    // 1. Login with demo credentials
    await store.sendOtp(DEMO_MOBILE);
    await store.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    expect(useAppStore.getState().isAuthenticated).toBe(true);

    // 2. Complete KYC + Training
    await store.uploadDocument('licence', 'sample://licence.jpg');
    await store.uploadDocument('rc', 'sample://rc.jpg');
    await store.uploadDocument('aadhaar', 'sample://aadhaar.jpg');
    await store.uploadDocument('pan', 'sample://pan.jpg');
    await store.submitKyc();
    store.simulateKycDecision('APPROVED');
    await store.completeTraining();
    expect(useAppStore.getState().driver?.kycStatus).toBe('APPROVED');
    expect(useAppStore.getState().driver?.trainingCompleted).toBe(true);

    // 3. Go online & receive simulated request
    const onlineRes = await useAppStore.getState().setOnline(true);
    expect(onlineRes.ok).toBe(true);
    const req = await useAppStore.getState().triggerSimulatedRequest();
    expect(req?.status).toBe(RideStatus.REQUESTED);

    // 4. Accept -> Arrive -> Verify -> Complete -> Payment -> Rate
    const accepted = await useAppStore.getState().acceptIncomingRide();
    expect(accepted?.status).toBe(RideStatus.ACCEPTED);

    await useAppStore.getState().markArrived();
    expect(useAppStore.getState().activeRide?.status).toBe(RideStatus.ARRIVED);

    const badPin = await useAppStore.getState().verifyAndStartRide('9999');
    expect(badPin).toBe(false);

    const goodPin = await useAppStore.getState().verifyAndStartRide(DEMO_RIDE_OTP);
    expect(goodPin).toBe(true);
    expect(useAppStore.getState().activeRide?.status).toBe(RideStatus.STARTED);

    const startTodayEarnings = useAppStore.getState().todayEarnings;
    const startWalletPaise = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const startDuesPaise = useWalletPrototypeStore.getState().balances.duesPaise;

    await useAppStore.getState().completeTrip();
    const expectedNet = useAppStore.getState().activeRide!.fareBreakdown.netEarnings;
    const expectedNetPaise =
      useAppStore.getState().activeRide!.fareBreakdown.netPaise ?? Math.round(expectedNet * 100);
    const rewardSummary = useAppStore.getState().lastTripRewardSummary;
    expect(rewardSummary?.streakDayRecorded).toBe(true);
    expect(rewardSummary?.currentStreak).toBeGreaterThanOrEqual(1);
    expect(rewardSummary?.kmAdded).toBeGreaterThan(0);

    const paid = await useAppStore.getState().confirmPayment(false);
    expect(paid).toBe(true);
    expect(useAppStore.getState().todayEarnings).toBeCloseTo(startTodayEarnings + expectedNet, 2);
    const expectedDuesCleared = Math.min(startDuesPaise, expectedNetPaise);
    expect(useWalletPrototypeStore.getState().balances.duesPaise).toBe(
      startDuesPaise - expectedDuesCleared,
    );
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(
      startWalletPaise + expectedNetPaise - expectedDuesCleared,
    );

    await useAppStore.getState().rateRider(5, ['Polite'], 'Great rider', true);
    // Feedback must not clear the paid ride before centralized settlement.
    expect(useAppStore.getState().activeRide?.riderRatingGiven).toBe(5);
    expect(useAppStore.getState().activeRide?.paymentStatus).toBe('completed');
    await useAppStore.getState().advanceAfterPayment();
    expect(useAppStore.getState().activeRide).toBeNull();
    expect(useAppStore.getState().rideHistory[0].riderRatingGiven).toBe(5);

    // 5. Withdraw funds from unified wallet
    const balanceBeforeWithdraw = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const payout = await useWalletPrototypeStore.getState().submitWithdrawal({
      amountPaise: 50000,
      payoutMethodId: 'pm_upi_1',
    });
    expect(payout.amountPaise).toBe(50000);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(
      balanceBeforeWithdraw - 50000,
    );

    // 6. Add funds to unified wallet
    const balanceBeforeTopup = useWalletPrototypeStore.getState().balances.withdrawablePaise;
    const duesBeforeTopup = useWalletPrototypeStore.getState().balances.duesPaise;
    const topupRes = await useWalletPrototypeStore.getState().createTopup({
      amountPaise: 50000,
      methodLabel: 'UPI (GPay / PhonePe)',
      outcome: 'SUCCESS',
    });
    expect(topupRes.status).toBe('SUCCESS');
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(
      balanceBeforeTopup + Math.max(0, 50000 - duesBeforeTopup),
    );
  });

  test('Blocks going online when offline or GPS off and supports runtime language switch', async () => {
    await useAppStore.getState().setLanguage('te');
    expect(useAppStore.getState().language).toBe('te');
    await useAppStore.getState().setLanguage('hi');
    expect(useAppStore.getState().language).toBe('hi');
    await useAppStore.getState().setLanguage('en');

    useAppStore.getState().setOffline(true);
    const offlineRes = await useAppStore.getState().setOnline(true);
    expect(offlineRes.ok).toBe(false);
    expect(offlineRes.reason).toBe('no_internet');
    useAppStore.getState().setOffline(false);

    useAppStore.getState().simulateDocumentExpired('pan');
    expect(useAppStore.getState().systemBlock).toBe('document_expired');
    useAppStore.getState().setSystemBlock('none');
  });
});
