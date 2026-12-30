import { createMockAdapter } from '../services/api/mockAdapter';
import { COMMISSION_POLICY, WALLET_POLICY } from '../config/policy';
import { FAQ_CATEGORIES, FAQ_ITEMS, filterFaqItems } from '../data/faqs';
import { identityApi } from '../services/identity';
import { isProfileEditableAfterKyc, profileApi } from '../services/profile';
import { streakApi } from '../services/streaks';
import { authorizationApi } from '../services/wallet';
import { migratePersistedAppState, useAppStore } from '../store/useAppStore';
import { useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { RideStatus } from '../types';
import {
  formatIstTime,
  getChatStage,
  getQuickReplyKeysForStage,
  isChatReadOnly,
} from '../utils/chatHelpers';
import {
  buildDigitalIdQrMatrix,
  isVerificationTokenExpired,
  qrPayloadContainsPii,
  resolveDigitalIdDisplayState,
} from '../utils/digitalId';
import { normalizeIndianMobile } from '../utils/otpAuth';
import { checkPhoneChangeEligibility, getVerifiedIdentityFields } from '../utils/profileHelpers';
import {
  cleanupTempPhotoUri,
  getTrackedTempPhotoCountForTests,
  prepareLivePhotoForUpload,
  resolveApprovedProfilePhotoUri,
  resolveProfilePhotoUri,
} from '../utils/profilePhoto';
import {
  deriveMilestoneTrackItems,
  getDaysInIndiaMonth,
  getStreakHistoryBounds,
  MAX_STREAK_HISTORY_MONTHS,
  shiftIndiaYearMonth,
  STREAK_MILESTONE_BONUS_PAISE,
  STREAK_MILESTONES,
  toIndiaYearMonth,
} from '../utils/streak';
import { maskAadhaarNumber, maskDlNumber, maskPanNumber } from '../utils/validators';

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

interface NodeFs {
  existsSync: (p: string) => boolean;
  readdirSync: (
    p: string,
    opts: { withFileTypes: boolean },
  ) => { name: string; isDirectory: () => boolean }[];
  readFileSync: (p: string, enc: string) => string;
}
interface NodePath {
  resolve: (...parts: string[]) => string;
  join: (...parts: string[]) => string;
}

const nodeRequire = eval('require') as <T>(id: string) => T;
const fs = nodeRequire<NodeFs>('fs');
const path = nodeRequire<NodePath>('path');
const ROOT = path.resolve('.');

function collectFiles(dir: string, exts: string[], out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.expo') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

describe('Feature Pack 1 — Task 1: Co-Pilot removal & state migration', () => {
  test('migratePersistedAppState strips legacy copilot keys while keeping valid driver data', () => {
    const legacySnapshot = {
      isAuthenticated: true,
      language: 'te',
      copilot: { enabled: true },
      coPilot: true,
      co_pilot: 'active',
      copilotEnabled: true,
      driver: {
        id: 'drv_1',
        name: 'Kiran',
        mobile: '9876543210',
        copilot: { pitch: 'on' },
        coPilotEnabled: true,
      },
    };

    const migrated = migratePersistedAppState(legacySnapshot);
    expect(migrated.copilot).toBeUndefined();
    expect(migrated.coPilot).toBeUndefined();
    expect(migrated.co_pilot).toBeUndefined();
    expect(migrated.copilotEnabled).toBeUndefined();
    expect(migrated.isAuthenticated).toBe(true);
    expect(migrated.language).toBe('te');

    const driver = migrated.driver as Record<string, unknown>;
    expect(driver.id).toBe('drv_1');
    expect(driver.copilot).toBeUndefined();
    expect(driver.coPilotEnabled).toBeUndefined();
  });

  test('no active feature references remain in source UI, translations, or README', () => {
    const appFiles = collectFiles(path.join(ROOT, 'src'), ['.ts', '.tsx', '.json']).filter(
      (file) => !file.includes('__tests__'),
    );
    const readme = path.join(ROOT, 'README.md');
    if (fs.existsSync(readme)) appFiles.push(readme);

    const forbidden = new RegExp(`co[-_]?p${'i'}lot`, 'i');
    const hits: string[] = [];
    for (const file of appFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (forbidden.test(content)) {
        hits.push(file);
      }
    }
    expect(hits).toEqual([]);
  });
});

describe('Feature Pack 1 — Task 2: Edit profile & phone number change', () => {
  beforeEach(() => {
    mockAsyncStore.clear();
    mockSecureStore.clear();
    authorizationApi.resetForTests?.();
    profileApi.resetForTests?.();
    useWalletPrototypeStore.getState().clearSessionData();
  });

  test('normalizes +91 / spaces / dashes and validates Indian numbers', () => {
    expect(normalizeIndianMobile('+91 98765-43210')).toBe('9876543210');
    expect(normalizeIndianMobile('098765 43210')).toBe('9876543210');
  });

  test('requires cross-verification and preserves old number on wrong OTP lockout', async () => {
    await authorizationApi.createWalletPin('drv_fp1_t2', '4829');
    useAppStore.setState({
      isAuthenticated: true,
      driver: {
        id: 'drv_fp1_t2',
        name: 'Ramesh',
        mobile: '9876543210',
        city: 'Visakhapatnam',
        language: 'en',
        ownReferralCode: 'YR1',
        rating: 4.9,
        totalTrips: 10,
        acceptanceRate: 95,
        onlineHoursToday: 2,
        kycStatus: 'APPROVED',
        trainingCompleted: true,
        isOnline: false,
        isSuspended: false,
      },
    });
    const { changeContact } = useAppStore.getState();
    const phone = { field: 'mobile' as const, value: '9876500099' };
    await expect(changeContact({ ...phone, step: 'start' })).rejects.toThrow(/email/i);
    const email = { field: 'email' as const, value: 'verified@example.com' };
    const start = await changeContact({ ...email, step: 'start' });
    if (!('challengeId' in start)) throw Error();
    const verify = {
      ...email,
      step: 'current' as const,
      challengeId: start.challengeId,
      otp: '123456',
    };
    await expect(changeContact({ ...verify, value: 'other@example.com' })).rejects.toThrow();
    const next = await changeContact(verify);
    if (!('challengeId' in next)) throw Error();
    await expect(changeContact(verify)).rejects.toThrow();
    await changeContact({ ...verify, step: 'new', challengeId: next.challengeId });
    expect(useAppStore.getState().driver?.email).toBe(email.value);
    const first = await changeContact({ ...phone, step: 'start' });
    if (!('challengeId' in first)) throw Error();
    const second = await changeContact({ ...verify, ...phone, challengeId: first.challengeId });
    if (!('challengeId' in second)) throw Error();
    const finish = {
      ...phone,
      step: 'new' as const,
      challengeId: second.challengeId,
      otp: '123456',
    };
    for (let i = 0; i < 3; i++)
      await expect(changeContact({ ...finish, otp: '000000' })).rejects.toThrow();
    await expect(changeContact(finish)).rejects.toThrow();
    expect(useAppStore.getState().driver?.mobile).toBe('9876543210');
  });

  test('email login follows both verified contact changes', async () => {
    const { auth } = createMockAdapter();
    const login = async (address: string) => {
      await auth.sendOtp(address);
      return (await auth.verifyOtp(address, '123456')).driver;
    };
    let driver = await login('driver@example.com');
    const id = driver.id;
    const change = async (field: 'email' | 'mobile', value: string) => {
      const input = { field, value };
      const a = await auth.changeContact({ ...input, step: 'start' }, driver);
      if (!('challengeId' in a)) throw Error();
      const b = await auth.changeContact(
        { ...input, step: 'current', challengeId: a.challengeId, otp: '123456' },
        driver,
      );
      if (!('challengeId' in b)) throw Error();
      await auth.changeContact(
        { ...input, step: 'new', challengeId: b.challengeId, otp: '123456' },
        driver,
      );
    };
    await change('email', 'changed@example.com');
    await expect(login('driver@example.com')).rejects.toThrow();
    driver = await login('changed@example.com');
    await change('mobile', '9988776655');
    await expect(login('changed@example.com')).resolves.toMatchObject({ id, mobile: '9988776655' });
    await expect(login('driver@example.com')).rejects.toThrow();
  });

  test('locks verified identity fields after KYC approval & blocks phone change while withdrawal/payment pending', () => {
    const approvedDriver = {
      id: 'drv_kyc',
      name: 'Suresh',
      mobile: '9876543210',
      city: 'Visakhapatnam',
      language: 'en' as const,
      ownReferralCode: 'YR2',
      rating: 4.9,
      totalTrips: 20,
      acceptanceRate: 90,
      onlineHoursToday: 1,
      kycStatus: 'APPROVED' as const,
      trainingCompleted: true,
      isOnline: false,
      isSuspended: false,
    };

    expect(isProfileEditableAfterKyc('name', approvedDriver)).toBe(true);
    expect(isProfileEditableAfterKyc('email', approvedDriver)).toBe(true);
    expect(isProfileEditableAfterKyc('legalName', approvedDriver)).toBe(false);
    expect(isProfileEditableAfterKyc('dob', approvedDriver)).toBe(false);
    expect(isProfileEditableAfterKyc('pan', approvedDriver)).toBe(false);
    expect(isProfileEditableAfterKyc('aadhaar', approvedDriver)).toBe(false);
    expect(isProfileEditableAfterKyc('licence', approvedDriver)).toBe(false);

    const fields = getVerifiedIdentityFields({
      driver: approvedDriver,
      kycDocuments: [],
      legalName: 'Suresh Kumar',
      dob: '1993-05-14',
    });
    expect(fields.every((f) => f.locked)).toBe(true);

    const blockedWithdraw = checkPhoneChangeEligibility({
      withdrawals: [
        {
          id: 'WD-1',
          amountPaise: 10000,
          payoutMethodId: 'pm1',
          destinationLabel: 'x@upi',
          mode: 'UPI',
          status: 'PROCESSING',
          step: 'PROCESSING',
          etaText: '2m',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          linkedLedgerIds: [],
        },
      ],
      paymentOrders: [],
    });
    expect(blockedWithdraw.allowed).toBe(false);
    expect(blockedWithdraw.reason).toMatch(/withdrawal/i);

    const blockedPayment = checkPhoneChangeEligibility({
      withdrawals: [],
      paymentOrders: [
        {
          orderId: 'ORD-1',
          purpose: 'WALLET_TOPUP',
          referenceId: 'REF-1',
          amountPaise: 5000,
          method: 'UPI',
          methodLabel: 'UPI',
          state: 'PENDING',
          duesClearedPaise: 0,
          creditedToWithdrawablePaise: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    });
    expect(blockedPayment.allowed).toBe(false);
    expect(blockedPayment.reason).toMatch(/payment/i);
  });
});

describe('Feature Pack 1 — Task 3: Profile photo with live capture', () => {
  beforeEach(() => {
    mockAsyncStore.clear();
    mockSecureStore.clear();
    useWalletPrototypeStore.getState().clearSessionData();
  });

  test('LiveProfilePhotoModal uses front camera only, no gallery picker, and no bypass on camera denial', () => {
    const src = fs.readFileSync(
      path.join(ROOT, 'src/components/profile/LiveProfilePhotoModal.tsx'),
      'utf8',
    );
    expect(src).not.toContain('launchImageLibraryAsync');
    expect(src).toContain('facing="front"');
    expect(src).toContain('exif: false');
    // When permission is denied, modal shows openSettings/allowCamera CTA and never invokes handleCapture
    expect(src).toContain('if (!permission?.granted)');
  });

  test('pending upload preserves approved avatarUri, allows retry after failure, and cleans temp URIs', async () => {
    useAppStore.setState({
      isAuthenticated: true,
      driver: {
        id: 'drv_photo_1',
        name: 'Driver One',
        mobile: '9876543210',
        city: 'Visakhapatnam',
        language: 'en',
        ownReferralCode: 'YR1',
        avatarUri: 'https://cdn.yellaride.invalid/approved-old.jpg',
        rating: 4.9,
        totalTrips: 12,
        acceptanceRate: 92,
        onlineHoursToday: 3,
        kycStatus: 'APPROVED',
        trainingCompleted: true,
        isOnline: false,
        isSuspended: false,
      },
    });

    // Failure leaves avatarStatus & approved avatarUri untouched and cleans temp file
    const failed = await useAppStore.getState().submitProfilePhoto({
      uri: 'file:///tmp/upload-fail-selfie.jpg',
      width: 1440,
      height: 1080,
    });
    expect(failed.ok).toBe(false);
    expect(getTrackedTempPhotoCountForTests()).toBe(0);
    expect(useAppStore.getState().driver?.avatarUri).toBe(
      'https://cdn.yellaride.invalid/approved-old.jpg',
    );
    expect(useAppStore.getState().driver?.pendingAvatarUri).toBeUndefined();

    // Retry with valid capture transitions to PENDING_REVIEW while keeping old approved photo active
    const prep = prepareLivePhotoForUpload({
      uri: 'file:///tmp/valid-selfie.jpg',
      width: 1440,
      height: 1080,
    });
    expect(prep.width).toBe(720);
    expect(prep.height).toBe(540);
    expect(prep.locationStripped).toBe(true);
    await cleanupTempPhotoUri(prep.uri);
    expect(getTrackedTempPhotoCountForTests()).toBe(0);

    const ok = await useAppStore.getState().submitProfilePhoto({
      uri: 'file:///tmp/valid-selfie.jpg',
      width: 1080,
      height: 1080,
    });
    expect(ok.ok).toBe(true);
    expect(getTrackedTempPhotoCountForTests()).toBe(0);

    const updatedDriver = useAppStore.getState().driver!;
    expect(updatedDriver.avatarStatus).toBe('PENDING_REVIEW');
    expect(updatedDriver.pendingAvatarUri).toBe('file:///tmp/valid-selfie.jpg');
    expect(resolveProfilePhotoUri(updatedDriver)).toBe('file:///tmp/valid-selfie.jpg');
    expect(resolveApprovedProfilePhotoUri(updatedDriver)).toBe(
      'https://cdn.yellaride.invalid/approved-old.jpg',
    );

    // Account switch (logout) clears both approved and pending photo URIs (F-10)
    await useAppStore.getState().logout();
    expect(useAppStore.getState().driver).toBeNull();
    expect(resolveApprovedProfilePhotoUri(useAppStore.getState().driver)).toBeUndefined();
  });
});

describe('Feature Pack 1 — Task 4: Active ride chat replies & offline queue', () => {
  beforeEach(() => {
    mockAsyncStore.clear();
    useAppStore.setState({
      isOffline: false,
      chatMessages: [],
      unreadChatCount: 0,
      riderTyping: false,
      archivedChatsByRideId: {},
      activeRide: {
        id: 'ride_chat_1',
        status: RideStatus.ACCEPTED,
        requestedAt: '2026-12-01T10:00:00.000Z',
        rider: { id: 'r1', name: 'Ananya', rating: 4.9, phone: '9000000001', totalRides: 12 },
        pickup: { latitude: 17.44, longitude: 78.38, address: 'HITEC City' },
        drop: { latitude: 17.45, longitude: 78.39, address: 'Madhapur' },
        fare: 140,
        fareBreakdown: {
          baseFare: 40,
          distanceFare: 80,
          timeFare: 20,
          surgeAmount: 0,
          tipAmount: 0,
          platformCommission: 28,
          gstOnCommission: 5,
          tdsAmount: 1,
          netEarnings: 106,
          grossTotal: 140,
        },
        distanceKm: 5,
        etaMinutes: 10,
        paymentMethod: 'upi',
        paymentStatus: 'pending',
        verificationOtp: '4321',
        qrPayload: 'YR:ride_chat_1',
      },
    });
  });

  test('orders messages with IST timestamp, generates demo rider reply, and retries without duplicates', async () => {
    await useAppStore.getState().sendChat('ride_chat_1', 'On my way');
    const afterSuccess = useAppStore.getState().chatMessages;
    expect(afterSuccess.length).toBeGreaterThanOrEqual(2);
    expect(afterSuccess[0].sender).toBe('driver');
    expect(afterSuccess[0].text).toBe('On my way');
    expect(afterSuccess[1].sender).toBe('rider');
    expect(formatIstTime('2026-12-01T18:35:00.000Z')).toBe('12:05 AM');

    // Simulated send failure -> retry must update existing bubble instead of duplicating
    await useAppStore.getState().sendChat('ride_chat_1', 'Please share location', {
      simulateFailure: true,
    });
    const failedMsg = useAppStore
      .getState()
      .chatMessages.find((m) => m.text === 'Please share location');
    expect(failedMsg?.deliveryStatus).toBe('failed');
    const countBeforeRetry = useAppStore.getState().chatMessages.length;
    await useAppStore.getState().retryChatMessage('ride_chat_1', failedMsg!.id);
    const msgsAfterRetry = useAppStore
      .getState()
      .chatMessages.filter((m) => m.text === 'Please share location');
    expect(msgsAfterRetry).toHaveLength(1);
    expect(msgsAfterRetry[0].deliveryStatus).toBe('delivered');
    expect(useAppStore.getState().chatMessages.length).toBe(countBeforeRetry);
  });

  test('switches quick replies per stage, queues when offline, and becomes read-only after ride end', async () => {
    expect(getQuickReplyKeysForStage(getChatStage(RideStatus.ACCEPTED))).toContain('onMyWay');
    expect(getQuickReplyKeysForStage(getChatStage(RideStatus.ARRIVED))).toContain('haveArrived');
    expect(getQuickReplyKeysForStage(getChatStage(RideStatus.STARTED))).not.toContain(
      'haveArrived',
    );

    // Offline queuing
    useAppStore.setState({ isOffline: true });
    await useAppStore.getState().sendChat('ride_chat_1', 'Stuck in traffic, 5 min');
    const queued = useAppStore
      .getState()
      .chatMessages.find((m) => m.text === 'Stuck in traffic, 5 min');
    expect(queued?.deliveryStatus).toBe('queued');

    // Reconnecting flushes queued messages
    useAppStore.setState({ isOffline: false });
    await useAppStore.getState().flushQueuedChatMessages('ride_chat_1');
    const flushed = useAppStore
      .getState()
      .chatMessages.find((m) => m.text === 'Stuck in traffic, 5 min');
    expect(flushed?.deliveryStatus).toBe('delivered');

    // Ended ride becomes read-only and blocks new sends
    const completedRide = { ...useAppStore.getState().activeRide!, status: RideStatus.COMPLETED };
    useAppStore.setState({ activeRide: completedRide });
    expect(isChatReadOnly(completedRide, 'ride_chat_1')).toBe(true);
    const beforeEndedSend = useAppStore.getState().chatMessages.length;
    await useAppStore.getState().sendChat('ride_chat_1', 'Late test');
    expect(useAppStore.getState().chatMessages.length).toBe(beforeEndedSend);
  });

  test('Hindi & Telugu quick replies fit single-line horizontal chips without overflow at 360dp / 1.5x font scale', () => {
    const enJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/en.json'), 'utf8')) as {
      ride: { quickReplies: Record<string, string> };
    };
    const hiJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/hi.json'), 'utf8')) as {
      ride: { quickReplies: Record<string, string> };
    };
    const teJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/te.json'), 'utf8')) as {
      ride: { quickReplies: Record<string, string> };
    };
    for (const key of Object.keys(enJson.ride.quickReplies)) {
      expect(hiJson.ride.quickReplies[key].length).toBeLessThanOrEqual(32);
      expect(teJson.ride.quickReplies[key].length).toBeLessThanOrEqual(32);
    }
    const chatSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ride/ChatScreen.tsx'), 'utf8');
    expect(chatSrc).toContain('horizontal');
    expect(chatSrc).toContain('MAX_FONT_SCALE_DENSE');
  });
});

describe('Feature Pack 1 — Task 5: Searchable FAQs with policy values & en/hi/te parity', () => {
  test('provides 30+ data-driven FAQs across all 7 categories reading values from policy', () => {
    expect(FAQ_CATEGORIES).toHaveLength(7);
    expect(FAQ_ITEMS.length).toBeGreaterThanOrEqual(30);

    const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/en.json'), 'utf8')) as {
      faqs: { items: Record<string, { q: string; a: string }>; categories: Record<string, string> };
    };
    const hi = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/hi.json'), 'utf8')) as {
      faqs: { items: Record<string, { q: string; a: string }>; categories: Record<string, string> };
    };
    const te = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/te.json'), 'utf8')) as {
      faqs: { items: Record<string, { q: string; a: string }>; categories: Record<string, string> };
    };

    const getPlaceholders = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join('|');
    for (const item of FAQ_ITEMS) {
      const id = item.id;
      expect(en.faqs.items[id]).toBeDefined();
      expect(hi.faqs.items[id]).toBeDefined();
      expect(te.faqs.items[id]).toBeDefined();
      expect(getPlaceholders(hi.faqs.items[id].a)).toBe(getPlaceholders(en.faqs.items[id].a));
      expect(getPlaceholders(te.faqs.items[id].a)).toBe(getPlaceholders(en.faqs.items[id].a));
    }

    const resolveEn = (key: string, params?: Record<string, string | number>) => {
      const parts = key.split('.');
      let cur: unknown = { faqs: en.faqs };
      for (const p of parts) {
        cur = (cur as Record<string, unknown>)[p];
      }
      let out = String(cur ?? key);
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          out = out.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v));
        }
      }
      return out;
    };

    const earnings = filterFaqItems({
      items: FAQ_ITEMS,
      category: 'earnings_wallet',
      query: 'commission',
      translate: resolveEn,
    });
    expect(earnings.length).toBeGreaterThanOrEqual(1);
    expect(earnings[0].answer).toContain(`${COMMISSION_POLICY.commissionPct}%`);
    expect(earnings[0].answer).toContain(`${COMMISSION_POLICY.gstPct}%`);

    const withdrawal = filterFaqItems({
      items: FAQ_ITEMS,
      category: 'withdrawals_dues',
      query: 'cooling',
      translate: resolveEn,
    });
    expect(withdrawal[0].answer).toContain(`${WALLET_POLICY.payoutCoolingHours}`);
  });

  test('FAQ feedback clears on logout for account isolation', async () => {
    useAppStore.getState().setFaqFeedback('ew_1', 'helpful');
    expect(useAppStore.getState().faqFeedback.ew_1).toBe('helpful');
    await useAppStore.getState().logout();
    expect(useAppStore.getState().faqFeedback).toEqual({});
  });
});

describe('Feature Pack 1 — Task 6: Driver Digital ID & token QR', () => {
  beforeEach(() => {
    useAppStore.setState({ digitalIdCache: null, isOffline: false });
  });

  test('hides Digital ID before KYC approval and flags suspended/expired states', async () => {
    const pendingDriver = {
      id: 'drv_did_1',
      name: 'Mahesh',
      mobile: '9876543210',
      city: 'Visakhapatnam',
      language: 'en' as const,
      ownReferralCode: 'YR1',
      avatarUri: 'https://cdn.yellaride.invalid/approved-id.jpg',
      pendingAvatarUri: 'file:///tmp/pending-new.jpg',
      avatarStatus: 'PENDING_REVIEW' as const,
      rating: 4.9,
      totalTrips: 15,
      acceptanceRate: 94,
      onlineHoursToday: 2,
      kycStatus: 'PENDING_REVIEW' as const,
      trainingCompleted: true,
      isOnline: false,
      isSuspended: false,
    };

    expect(resolveDigitalIdDisplayState({ driver: pendingDriver, token: null })).toBe(
      'KYC_REQUIRED',
    );
    useAppStore.setState({ driver: pendingDriver });
    const blocked = await useAppStore.getState().refreshDigitalId();
    expect(blocked.ok).toBe(false);

    // Approved KYC + pending photo keeps approved photo on Digital ID
    const approvedDriver = { ...pendingDriver, kycStatus: 'APPROVED' as const };
    useAppStore.setState({ driver: approvedDriver });
    const nowMs = Date.UTC(2026, 5, 1, 10, 0, 0);
    const issued = await useAppStore.getState().refreshDigitalId(nowMs);
    expect(issued.ok).toBe(true);
    const cache = useAppStore.getState().digitalIdCache!;
    expect(
      resolveDigitalIdDisplayState({ driver: approvedDriver, token: cache.token, nowMs }),
    ).toBe('ACTIVE');
    expect(resolveApprovedProfilePhotoUri(useAppStore.getState().driver)).toBe(
      'https://cdn.yellaride.invalid/approved-id.jpg',
    );

    // Token expiry & refresh
    expect(isVerificationTokenExpired(cache.token, nowMs)).toBe(false);
    expect(isVerificationTokenExpired(cache.token, cache.token.expiresAtMs + 1)).toBe(true);
    const refreshed = await identityApi.issueVerificationToken({
      driverId: approvedDriver.id,
      kycStatus: 'APPROVED',
      isSuspended: false,
      nowMs: cache.token.expiresAtMs + 1000,
    });
    expect(refreshed.tokenId).not.toBe(cache.token.tokenId);

    // Suspended driver state
    const suspendedDriver = { ...approvedDriver, isSuspended: true };
    expect(
      resolveDigitalIdDisplayState({ driver: suspendedDriver, token: cache.token, nowMs }),
    ).toBe('SUSPENDED');
  });

  test('masks sensitive document IDs, excludes raw PII from QR payload, and clears cache on logout', async () => {
    expect(maskAadhaarNumber('236712343243')).toBe('XXXX XXXX 3243');
    expect(maskPanNumber('ABCDE1234F')).toBe('•••••1234F');
    expect(maskDlNumber('AP3120190041822')).toBe('AP31••••1822');

    const token = await identityApi.issueVerificationToken({
      driverId: 'drv_privacy_1',
      kycStatus: 'APPROVED',
      isSuspended: false,
    });
    expect(
      qrPayloadContainsPii(token.verificationUrl, [
        '236712343243',
        'ABCDE1234F',
        'AP3120190041822',
        '9876543210',
      ]),
    ).toBe(false);

    const matrix = buildDigitalIdQrMatrix(token.verificationUrl);
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect(() => buildDigitalIdQrMatrix('x'.repeat(500))).toThrow();

    await useAppStore.getState().logout();
    expect(useAppStore.getState().digitalIdCache).toBeNull();
  });
});

describe('Feature Pack 1 — Task 7: Streaks previous month data in IST', () => {
  beforeEach(() => {
    useAppStore.setState({ streakMonthsCache: {} });
  });

  test('handles IST 23:59 / 00:00 boundaries, Jan-to-Feb rollover, leap February, and year change', () => {
    // Jan 31, 2026 23:59 IST = 18:29 UTC
    expect(toIndiaYearMonth(Date.UTC(2026, 0, 31, 18, 29, 0))).toBe('2026-01');
    // Feb 01, 2026 00:00 IST = Jan 31 18:30 UTC
    expect(toIndiaYearMonth(Date.UTC(2026, 0, 31, 18, 30, 0))).toBe('2026-02');
    // Dec 31, 2026 23:59 IST -> Jan 01, 2027 00:00 IST
    expect(toIndiaYearMonth(Date.UTC(2026, 11, 31, 18, 29, 0))).toBe('2026-12');
    expect(toIndiaYearMonth(Date.UTC(2026, 11, 31, 18, 30, 0))).toBe('2027-01');

    expect(shiftIndiaYearMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftIndiaYearMonth('2026-12', 1)).toBe('2027-01');
    expect(getDaysInIndiaMonth('2024-02')).toBe(29);
    expect(getDaysInIndiaMonth('2026-02')).toBe(28);
    expect(getDaysInIndiaMonth('2028-02')).toBe(29);
  });

  test('enforces 12-month limit, disables future months, caches responses, and handles empty/error states', async () => {
    const nowMs = Date.UTC(2026, 6, 15, 10, 0, 0); // July 2026 IST
    const bounds = getStreakHistoryBounds(nowMs);
    expect(bounds.currentMonth).toBe('2026-07');
    expect(bounds.minMonth).toBe('2025-08');
    expect(MAX_STREAK_HISTORY_MONTHS).toBe(12);

    await expect(
      streakApi.getMonth({ driverId: 'drv_s1', yearMonth: '2026-08', nowMs }),
    ).rejects.toThrow(/Future months/);
    await expect(
      streakApi.getMonth({ driverId: 'drv_s1', yearMonth: '2025-07', nowMs }),
    ).rejects.toThrow(/12 months/);
    await expect(
      useAppStore.getState().fetchStreakMonth('2026-06', { nowMs, simulateError: true }),
    ).rejects.toThrow(/retry/i);

    const june = await useAppStore.getState().fetchStreakMonth('2026-06', { nowMs });
    expect(june.yearMonth).toBe('2026-06');
    expect(june.previousMonthComparison).not.toBeNull();

    // Cached retrieval returns identical reference
    const juneCached = await useAppStore.getState().fetchStreakMonth('2026-06', { nowMs });
    expect(juneCached).toBe(june);

    // 3 months back yields deterministic empty month state
    const april = await useAppStore.getState().fetchStreakMonth('2026-04', { nowMs });
    expect(april.isEmpty).toBe(true);
    expect(april.tripsCompleted).toBe(0);
  });
});

describe('Feature Pack 1 — Task 8: Streak milestones track, fire animation & idempotent bonus', () => {
  beforeEach(() => {
    mockAsyncStore.clear();
    useWalletPrototypeStore.getState().clearSessionData();
    useAppStore.setState({
      celebratedMilestonesByMonth: {},
      claimedMilestonesByMonth: {},
    });
  });

  test('derives milestone states cleanly, celebrates once per month, and credits bonus idempotently via ledger', async () => {
    await useWalletPrototypeStore.getState().syncDriverSession(
      {
        id: 'drv_ms_1',
        name: 'Vikram',
        mobile: '9876501234',
        city: 'Visakhapatnam',
        language: 'en',
        ownReferralCode: 'YR8',
        rating: 4.9,
        totalTrips: 25,
        acceptanceRate: 96,
        onlineHoursToday: 4,
        kycStatus: 'APPROVED',
        trainingCompleted: true,
        isOnline: false,
        isSuspended: false,
      },
      false,
    );
    const startBal = useWalletPrototypeStore.getState().balances.withdrawablePaise;

    // 10-day milestone reached, 20 in progress, 30 locked
    const beforeClaim = deriveMilestoneTrackItems({
      milestones: STREAK_MILESTONES,
      currentStreak: 12,
      reachedMilestones: [10],
      nextMilestone: 20,
      celebratedMilestones: [],
      claimedMilestones: [],
    });
    expect(beforeClaim.map((i) => i.status)).toEqual(['reached', 'in_progress', 'locked']);
    expect(beforeClaim[0].justReached).toBe(true);

    // First celebration credits ₹300 bonus once
    useAppStore.setState({ driver: { id: 'drv_ms_1' } as never });
    const first = useAppStore.getState().celebrateAndClaimMilestone('2026-12', 10);
    expect(first.celebratedNow).toBe(true);
    expect(first.bonusCredited).toBe(true);
    expect(first.bonusPaise).toBe(STREAK_MILESTONE_BONUS_PAISE[10]);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(
      startBal + STREAK_MILESTONE_BONUS_PAISE[10],
    );

    // Repeat call / restart does NOT replay celebration and does NOT double-credit wallet
    const second = useAppStore.getState().celebrateAndClaimMilestone('2026-12', 10);
    expect(second.celebratedNow).toBe(false);
    expect(second.bonusCredited).toBe(false);
    expect(useWalletPrototypeStore.getState().balances.withdrawablePaise).toBe(
      startBal + STREAK_MILESTONE_BONUS_PAISE[10],
    );

    const afterClaim = deriveMilestoneTrackItems({
      milestones: STREAK_MILESTONES,
      currentStreak: 12,
      reachedMilestones: [10],
      nextMilestone: 20,
      celebratedMilestones: useAppStore.getState().celebratedMilestonesByMonth['2026-12'],
      claimedMilestones: useAppStore.getState().claimedMilestonesByMonth['2026-12'],
    });
    expect(afterClaim[0].status).toBe('claimed');
    expect(afterClaim[0].justReached).toBe(false);

    // Account switch (logout) clears celebrated/claimed state cleanly
    await useAppStore.getState().logout();
    expect(useAppStore.getState().celebratedMilestonesByMonth).toEqual({});
    expect(useAppStore.getState().claimedMilestonesByMonth).toEqual({});
  });

  test('AnimatedMilestoneFire respects reduce-motion and screen focus cleanup', () => {
    const src = fs.readFileSync(
      path.join(ROOT, 'src/components/rewards/AnimatedMilestoneFire.tsx'),
      'utf8',
    );
    expect(src).toContain('useNativeDriver: true');
    expect(src).toContain('if (!reached || !focused || reduceMotion || triggerKey <= 0)');
    expect(src).toContain('anim.stop()');

    const screenSrc = fs.readFileSync(
      path.join(ROOT, 'src/screens/rewards/StreaksScreen.tsx'),
      'utf8',
    );
    expect(screenSrc).toContain('isReduceMotionEnabled');
    expect(screenSrc).toContain('useIsFocused');
  });
});
