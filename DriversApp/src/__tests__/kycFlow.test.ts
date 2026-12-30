import * as kycFiles from '../services/storage/kycFiles';
import {accountDocuments} from '../utils/accountDocuments';
import { DEMO_OTP } from '../mocks/data';
import { createMockKycAdapter } from '../services/kyc/mockKycAdapter';
import { migratePersistedAppState, useAppStore } from '../store/useAppStore';
import { getLockedDocReason } from '../utils/kycStateMachine';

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

async function registerFreshDriver(mobile = '9876500001', name = 'Ramesh Kumar') {
  const store = useAppStore.getState();
  await store.logout();
  await store.register({
    name,
    mobile,
    email: mobile + '@yellaride.demo',
    city: 'Visakhapatnam',
    language: 'en',
  });
  await store.verifyOtp(mobile, DEMO_OTP);
}

describe('Complete Driver KYC End-to-End Flows (Manual admin review)', () => {
  test('6. Ongoing checks: 30/15/7 day reminders, auto-block on expiry, Stage B vehicle change, 1 driver per RC online', async () => {
    await registerFreshDriver('9876500006', 'Ramesh Kumar');
    useAppStore.getState().initKycForDriver(useAppStore.getState().driver!.id, true);
    await useAppStore.getState().activateApprovedDriver();
    await useAppStore.getState().completeTraining();

    // 7-day reminder notification
    useAppStore.getState().simulateExpiryForTesting('INSURANCE', 7);
    const remCheck = await useAppStore.getState().runOngoingComplianceCheck();
    expect(remCheck.blocked).toBe(false);
    expect(remCheck.reminders.some((r) => r.key === 'INSURANCE' && r.threshold === 7)).toBe(true);
    expect(useAppStore.getState().notifications.some((n) => n.category === 'kyc')).toBe(true);

    // Expired DL blocks going online
    useAppStore.getState().simulateExpiryForTesting('DL', -1);
    const blockedOnline = await useAppStore.getState().setOnline(true);
    expect(blockedOnline.ok).toBe(false);
    expect(blockedOnline.reason).toContain('Driving Licence expired');

    // Restore valid KYC & test single-driver-per-RC online lock
    useAppStore.getState().initKycForDriver(useAppStore.getState().driver!.id, true);
    await useAppStore.getState().activateApprovedDriver();
    const adapter = createMockKycAdapter();
    const lock1 = await adapter.acquireVehicleOnlineLock('AP31EF4821', 'drv_A', 'Driver A');
    expect(lock1.ok).toBe(true);
    const lock2 = await adapter.acquireVehicleOnlineLock('AP31EF4821', 'drv_B', 'Driver B');
    expect(lock2.ok).toBe(false);
    await adapter.releaseVehicleOnlineLock('AP31EF4821', 'drv_A');
    const lock2After = await adapter.acquireVehicleOnlineLock('AP31EF4821', 'drv_B', 'Driver B');
    expect(lock2After.ok).toBe(true);

    // Stage B vehicle change resets VEHICLE, RC, PHOTOS and blocks rides until re-verified
    useAppStore.getState().startVehicleChangeFlow();
    expect(useAppStore.getState().kycProfile.vehicle_change_pending).toBe(true);
    expect(useAppStore.getState().kycDocuments.find((d) => d.type === 'VEHICLE')?.status).toBe(
      'NOT_STARTED',
    );
    const changeBlocked = await useAppStore.getState().setOnline(true);
    expect(changeBlocked.ok).toBe(false);
  });

  test('7. Demo KYC approval marks all 6 documents verified and approves KYC profile', async () => {
    await registerFreshDriver('9876500007', 'Ramesh Kumar');
    const driverId = useAppStore.getState().driver!.id;
    useAppStore.getState().initKycForDriver(driverId, false);

    expect(useAppStore.getState().kycProfile.overall_status).toBe('INCOMPLETE');

    await useAppStore.getState().demoApproveKyc();
    const state = useAppStore.getState();

    expect(state.kycProfile.overall_status).toBe('APPROVED');
    expect(state.driver?.kycStatus).toBe('APPROVED');
    expect(state.kycDocuments.every((d) => d.status === 'VERIFIED')).toBe(true);
    expect(state.kycVehicle?.rc_status).toBe('ACTIVE');

    await state.activateApprovedDriver();
    expect(useAppStore.getState().driver?.trainingCompleted).toBe(false);
    await useAppStore.getState().completeTraining();
    const onlineAttempt = await useAppStore.getState().setOnline(true);
    expect(onlineAttempt.ok).toBe(true);
  });

  test('demo admin rejection marks the manual application rejected and supports correction', async () => {
    await registerFreshDriver('9876500098', 'Demo Reject');
    const state = useAppStore.getState();
    state.simulateKycDecision('REJECTED', 'Retake identity photo');
    expect(useAppStore.getState().kycProfile.overall_status).toBe('REJECTED');
    expect(useAppStore.getState().driver?.kycStatus).toBe('REJECTED');
    expect(useAppStore.getState().kycDocuments.some(doc => doc.status === 'FAILED')).toBe(true);
    await useAppStore.getState().demoApproveKyc();
    expect(useAppStore.getState().kycProfile.overall_status).toBe('APPROVED');
  });

  test('8. Obsolete Aadhaar OTP and automated PAN actions are absent', () => {
    const migrated = migratePersistedAppState({ kycDrafts: { aadhaarRequestId: 'old', aadhaarMaskedMobile: 'old', manualSelfieUri: 'photo.jpg' } });
    expect(migrated.kycDrafts).toEqual({ manualSelfieUri: 'photo.jpg' });
    const state = useAppStore.getState();
    const adapter = createMockKycAdapter();
    for (const action of ['startAadhaarOtp', 'verifyAadhaarOtp', 'verifyPanManual']) {
      expect(state).not.toHaveProperty(action);
    }
    for (const action of ['aadhaarInit', 'aadhaarVerifyOtp', 'panVerify', 'dlVerify', 'digilockerStart', 'digilockerCallback', 'digilockerFetchBundle', 'vahanLookup', 'rcOcr', 'plateOcr', 'verifyRcTally']) {
      expect(adapter).not.toHaveProperty(action);
    }
  });

  test('9. Stage A Manual document upload stores photos + details for admin review, unlocks Stage B, and routes submission to UNDER_REVIEW', async () => {
    await registerFreshDriver('9876500009', 'Ramesh Kumar');

    const uploadRes = await useAppStore.getState().submitManualIdentityDocuments({
      name: 'Ramesh Kumar',
      dob: '1993-05-14',
      aadhaarNumber: '236712343243',
      panNumber: 'ABCDE1234F',
      dlNumber: 'AP3120190041822',
      addressSummary: 'MVP Colony, Visakhapatnam - 530017',
      aadhaarFrontUri: 'camera://aadhaar-front.jpg',
      aadhaarBackUri: 'camera://aadhaar-back.jpg',
      panFrontUri: 'file:///pan-front.jpg',
      dlFrontUri: 'camera://dl-front.jpg',
      dlBackUri: 'camera://dl-back.jpg',
      consent: true,
    });

    expect(uploadRes.result.submitted).toBe(true);
    expect(uploadRes.result.maskedAadhaar).toBe('XXXX XXXX 3243');

    const docs = useAppStore.getState().kycDocuments;
    const aadhaar = docs.find((d) => d.type === 'AADHAAR');
    const pan = docs.find((d) => d.type === 'PAN');
    const dl = docs.find((d) => d.type === 'DL');

    expect(aadhaar?.status).toBe('NEEDS_REVIEW');
    expect(aadhaar?.verified_at).toBeUndefined();
    expect(aadhaar?.uploaded_files?.front_uri).toBe('camera://aadhaar-front.jpg');
    expect(aadhaar?.uploaded_files?.back_uri).toBe('camera://aadhaar-back.jpg');
    expect(
      (aadhaar?.extracted_data as { source?: string; address_summary?: string } | undefined)
        ?.source,
    ).toBe('MANUAL_UPLOAD');
    expect(
      (aadhaar?.extracted_data as { address_summary?: string } | undefined)?.address_summary,
    ).toContain('MVP Colony');

    expect(pan?.status).toBe('NEEDS_REVIEW');
    expect(pan?.uploaded_files?.front_uri).toBe('file:///pan-front.jpg');
    expect((pan?.extracted_data as { source?: string } | undefined)?.source).toBe('MANUAL_UPLOAD');

    expect(dl?.status).toBe('NEEDS_REVIEW');
    expect(dl?.uploaded_files?.front_uri).toBe('camera://dl-front.jpg');
    expect(dl?.uploaded_files?.back_uri).toBe('camera://dl-back.jpg');
    expect((dl?.extracted_data as { source?: string } | undefined)?.source).toBe('MANUAL_UPLOAD');

    // Stage B unlocks after manual document upload
    expect(getLockedDocReason('VEHICLE', docs)).toBeNull();

    const submitRes = await useAppStore.getState().submitKycApplication(true);
    expect(submitRes.overallStatus).toBe('UNDER_REVIEW');
    expect(submitRes.riskFlags.some((f) => f.includes('Aadhaar'))).toBe(true);
    expect(submitRes.riskFlags.some((f) => f.includes('PAN'))).toBe(true);
    expect(submitRes.riskFlags.some((f) => f.includes('Licence'))).toBe(true);
  });

  test('10. Stage A Manual document upload rejects missing files or blurry photos cleanly', async () => {
    await registerFreshDriver('9876500010', 'Ramesh Kumar');

    const missing = await useAppStore.getState().submitManualIdentityDocuments({
      name: 'Ramesh Kumar',
      dob: '1993-05-14',
      aadhaarNumber: '236712343243',
      panNumber: 'ABCDE1234F',
      dlNumber: 'AP3120190041822',
      aadhaarFrontUri: 'camera://aadhaar-front.jpg',
      aadhaarBackUri: '',
      panFrontUri: 'camera://pan-front.jpg',
      dlFrontUri: 'camera://dl-front.jpg',
      dlBackUri: 'camera://dl-back.jpg',
      consent: true,
    });
    expect(missing.result.submitted).toBe(false);
    expect(missing.result.failureReason).toContain('Upload Aadhaar');
    expect(useAppStore.getState().kycDocuments.find((d) => d.type === 'AADHAAR')?.status).toBe(
      'NOT_STARTED',
    );

    const blurry = await useAppStore.getState().submitManualIdentityDocuments({
      name: 'Ramesh Kumar',
      dob: '1993-05-14',
      aadhaarNumber: '236712343243',
      panNumber: 'ABCDE1234F',
      dlNumber: 'AP3120190041822',
      aadhaarFrontUri: 'camera://blur-photo.jpg',
      aadhaarBackUri: 'camera://aadhaar-back.jpg',
      panFrontUri: 'camera://pan-front.jpg',
      dlFrontUri: 'camera://dl-front.jpg',
      dlBackUri: 'camera://dl-back.jpg',
      consent: true,
    });
    expect(blurry.result.submitted).toBe(false);
    expect(blurry.result.failureReason).toContain('blurry');
  });

  test('11. Vehicle change / re-verification clears stale RC image drafts and supports clearing vehicle photos', async () => {
    await registerFreshDriver('9876500011', 'Ramesh Kumar');
    useAppStore.getState().initKycForDriver(useAppStore.getState().driver!.id, true);
    await useAppStore.getState().activateApprovedDriver();

    useAppStore.getState().saveKycDraft({ rcFrontUri: "camera://old-rc-front.jpg", rcBackUri: "camera://old-rc-back.jpg" });
    // Starting vehicle change flow clears stale RC draft URIs and photos
    useAppStore.getState().startVehicleChangeFlow();
    const afterChange = useAppStore.getState();
    expect(afterChange.kycDrafts.rcFrontUri).toBeUndefined();
    expect(afterChange.kycDrafts.rcBackUri).toBeUndefined();
    expect(afterChange.vehiclePhotos).toHaveLength(0);
    expect(afterChange.kycDocuments.find((d) => d.type === 'RC')?.status).toBe('NOT_STARTED');
    expect(afterChange.kycDocuments.find((d) => d.type === 'PHOTOS')?.status).toBe('NOT_STARTED');
  });
});

describe('Registration before KYC', () => {
  test('verifies OTP before signup completion, restores the same account on login, and rejects wrong login OTP', async () => {
    await useAppStore.getState().logout();
    const payload = {
      name: 'Demo Signup Driver',
      mobile: '9876512345',
      email: 'signup@example.com',
      city: 'Visakhapatnam',
      language: 'en' as const,
      referralCodeUsed: 'FRIEND10',
    };
    await useAppStore.getState().register(payload);
    await useAppStore.getState().verifyOtp(payload.mobile, DEMO_OTP, true);
    expect(useAppStore.getState().isAuthenticated).toBe(false);
    expect(useAppStore.getState().driver).toBeNull();
    await expect(useAppStore.getState().verifyOtp(payload.mobile, '000000')).rejects.toThrow();
    await useAppStore.getState().completeRegistration();
    const created = useAppStore.getState().driver!;
    expect(created.name).toBe(payload.name);
    expect(created.referralCodeUsed).toBe('FRIEND10');
    expect(created.isOnline).toBe(false);
    expect(created.kycStatus).toBe('NOT_STARTED');
    await useAppStore.getState().logout();
    await useAppStore.getState().verifyOtp(payload.mobile, DEMO_OTP);
    expect(useAppStore.getState().driver?.id).toBe(created.id);
    expect(useAppStore.getState().driver?.name).toBe(payload.name);
    expect(useAppStore.getState().driver?.kycStatus).toBe('NOT_STARTED');
    await useAppStore.getState().logout();
  });
  test('cannot complete an unverified signup', async () => {
    await useAppStore
      .getState()
      .register({
        name: 'Unverified Driver',
        mobile: '9876512346',
        city: 'Visakhapatnam',
        language: 'en',
      });
    await expect(useAppStore.getState().completeRegistration()).rejects.toThrow(
      'Verification expired',
    );
    expect(useAppStore.getState().isAuthenticated).toBe(false);
  });
});

it('replaces only Aadhaar when a driver resubmits both sides', async () => {
  await registerFreshDriver('9876500012');
  const store = useAppStore.getState();
  const others = store.kycDocuments.filter(doc => doc.type !== 'AADHAAR');
  const photos = { front_uri: 'file://new-front.jpg', back_uri: 'file://new-back.jpg' };
  await store.markDocumentResubmitted('AADHAAR', photos, { masked_number: 'XXXX XXXX 4321' });
  const updated = useAppStore.getState().kycDocuments;
  expect(updated.filter(doc => doc.type !== 'AADHAAR')).toEqual(others);
  expect(updated.find(doc => doc.type === 'AADHAAR')).toMatchObject({
    status: 'RE_SUBMITTED',
    masked_number: 'XXXX XXXX 4321',
    uploaded_files: photos,
  });
});

it('submits vehicle details and photos together without replacing the active vehicle', async () => {
  await registerFreshDriver('9876500013');
  const store = useAppStore.getState();
  store.initKycForDriver(store.driver!.id, true);
  const before = useAppStore.getState();
  const photos = { front_uri: 'front.jpg', back_uri: 'back.jpg', extra_uri: 'side.jpg' };
  const details = {
    masked_number: 'AP31XY1234',
    extracted_data: { reg_no: 'AP31XY1234', type: 'bike', make: 'Hero', model: 'Splendor', colour: 'Black' },
  };
  await before.markDocumentResubmitted('VEHICLE', photos, details);
  const after = useAppStore.getState();
  expect(after.kycVehicle).toEqual(before.kycVehicle);
  expect(after.kycDocuments.find(doc => doc.type === 'VEHICLE')).toMatchObject({
    ...details, status: 'RE_SUBMITTED', uploaded_files: photos,
  });
  expect(after.kycDocuments.filter(doc => doc.type !== 'VEHICLE')).toEqual(
    before.kycDocuments.filter(doc => doc.type !== 'VEHICLE'),
  );
});

it.each(['PAN','AADHAAR'] as const)('queues manual %s KYC with two RC photos for admin review',async identityType=>{
 await registerFreshDriver(identityType==='PAN'?'9876500016':'9876500017');
 const store=useAppStore.getState();
 store.saveManualKycDraft({fullName:'Test Driver',dateOfBirth:'1990-01-01',gender:'male',mobileNumber:'9876500016',email:'test@example.com',identityType,
 panFrontUri:'pan.jpg',aadhaarFrontUri:'aadhaar1.jpg',aadhaarBackUri:'aadhaar2.jpg',panMaskedNumber:identityType==='PAN'?'XXXXX1234A':undefined,aadhaarMaskedNumber:identityType==='AADHAAR'?'XXXX XXXX 1234':'',
 licenseNumber:'AP3112345678901',licenseIssuedDate:'2020-01-01',licenseExpiryDate:'2040-01-01',licenseFrontUri:'dl1.jpg',licenseBackUri:'dl2.jpg',
 vehicleCategory:'bike',registrationNumber:'AP31AB1234',vehicleBrand:'Honda',vehicleModel:'Shine',vehicleColor:'Blue',rcFrontUri:'rc1.jpg',declarationAccepted:true});
 store.saveKycDraft({manualSelfieUri:'live.jpg'});
 await expect(store.submitManualKycApplication()).rejects.toThrow('four steps');
 store.saveManualKycDraft({rcBackUri:'rc2.jpg'});
 await expect(store.submitManualKycApplication()).rejects.toThrow('four steps');
 store.saveManualKycDraft({frontViewUri:'front.jpg',rearViewUri:'rear.jpg'});
 await expect(store.submitManualKycApplication()).rejects.toThrow('four steps');
 store.saveManualKycDraft({sideViewUri:'side.jpg'});
 store.saveKycDraft({manualSelfieUri:undefined});
 await expect(store.submitManualKycApplication()).rejects.toThrow('four steps');
 store.saveKycDraft({manualSelfieUri:'live.jpg'});
 await expect(store.submitManualKycApplication()).rejects.toThrow('four steps');
 store.saveManualKycDraft({vehicleFuel:'Electric'});
 await store.submitManualKycApplication();
 const state=useAppStore.getState();
 expect(state.kycVehicle?.fuel).toBe('Electric');
 expect(state.driver?.kycStatus).toBe('PENDING_REVIEW');
 expect(state.kycProfile.overall_status).toBe('UNDER_REVIEW');
 expect(state.kycDocuments.map(d=>d.type)).toEqual([identityType,'DL','RC','PHOTOS']);
 expect(state.kycDocuments[0].uploaded_files).toMatchObject({front_uri:identityType==='PAN'?'pan.jpg':'aadhaar1.jpg'});
 expect(state.kycDocuments[3].uploaded_files).toMatchObject({front_uri:'front.jpg',back_uri:'rear.jpg',extra_uri:'side.jpg'});
 expect(state.kycDocuments[2].uploaded_files).toMatchObject({front_uri:'rc1.jpg',back_uri:'rc2.jpg'});
 await store.markDocumentResubmitted('RC',{front_uri:'new1.jpg',back_uri:'new2.jpg'});
 expect(useAppStore.getState().kycDocuments[2]).toMatchObject({status:'RE_SUBMITTED',uploaded_files:{front_uri:'new1.jpg',back_uri:'new2.jpg'}});
 await store.demoApproveKyc();
 const approved=useAppStore.getState();
 expect(approved.kycProfile.overall_status).toBe('APPROVED');
 expect(approved.kycDocuments.map(d=>d.type)).toEqual([identityType,'DL','RC','PHOTOS']);
 expect(approved.kycDocuments[3].uploaded_files).toEqual(state.kycDocuments[3].uploaded_files);
});

it('groups the demo records into four updates and applies vehicle changes only on approval',async()=>{
 await registerFreshDriver('9876500018');
 const store=useAppStore.getState();
 store.initKycForDriver(store.driver!.id,true);
 const before=useAppStore.getState();
 expect(accountDocuments(before.kycDocuments).map(d=>d.type)).toEqual(['AADHAAR','DL','RC','VEHICLE']);
 await store.markDocumentResubmitted('PAN',{front_uri:'pan.jpg'},{masked_number:'XXXXX2345A'});
 expect(accountDocuments(useAppStore.getState().kycDocuments)[0].type).toBe('PAN');
 await store.markDocumentResubmitted('RC',{front_uri:'front.jpg',back_uri:'back.jpg'});
 expect(useAppStore.getState().kycVehicle).toEqual(before.kycVehicle);
 await store.markDocumentResubmitted('VEHICLE',{front_uri:'bike.jpg',back_uri:'rear.jpg'},{masked_number:before.kycVehicle!.reg_no,extracted_data:{year:2021,make:'Hero',model:'Splendor',colour:'Blue',type:'bike',reg_no:before.kycVehicle?.reg_no}});
 expect(useAppStore.getState().kycVehicle).toEqual(before.kycVehicle);
 await store.demoApproveKyc();
 expect(accountDocuments(useAppStore.getState().kycDocuments)[0].type).toBe('PAN');
 expect(useAppStore.getState().kycVehicle).toMatchObject({year:2021,make:'Hero',model:'Splendor',colour:'Blue'});
 expect(useAppStore.getState().kycDocuments.find(d=>d.type==='RC')?.uploaded_files?.front_uri).toBe('front.jpg');
});


it('captures a manual selfie without claiming liveness or changing the profile avatar', async () => {
  await registerFreshDriver('9876500019');
  const store = useAppStore.getState();
  const saved = `file:///documents/kyc-private-${store.driver!.id}/selfie.jpg`;
  const stage = jest.spyOn(kycFiles, 'stageKycFile').mockResolvedValue(saved);
  try {
    await expect(store.captureManualSelfie('sample://selfie.jpg')).rejects.toThrow('Capture a live photo');
    expect(stage).not.toHaveBeenCalled();
    await expect(store.captureManualSelfie('file:///cache/selfie.jpg')).resolves.toBe(saved);
    expect(stage).toHaveBeenCalledWith(store.driver!.id, 'file:///cache/selfie.jpg', 'selfie.jpg', 'image/jpeg');
    expect(useAppStore.getState().kycDrafts.manualSelfieUri).toBe(saved);
    expect(useAppStore.getState().kycDrafts.selfieLivenessVerified).toBeUndefined();
    expect(useAppStore.getState().driver?.avatarUri).toBe(store.driver?.avatarUri);
    stage.mockRejectedValueOnce(new Error('Storage unavailable'));
    await expect(store.captureManualSelfie('file:///cache/retake.jpg')).rejects.toThrow('Storage unavailable');
    expect(useAppStore.getState().kycDrafts.manualSelfieUri).toBe(saved);
  } finally {
    stage.mockRestore();
  }
});


describe('manual KYC gender migration', () => {
  test.each([['Male', 'male'], ['Female', 'female'], ['LGBTQ', ''], ['lgbtq', ''], ['other', 'other'], ['prefer_not_to_say', 'prefer_not_to_say']])('normalizes %s to %s without changing other draft fields', (oldGender, expected) => {
    const migrated = migratePersistedAppState({ kycDrafts: { manualKyc: { gender: oldGender, fullName: 'Test Driver', status: 'IN_PROGRESS' } } });
    expect(migrated.kycDrafts).toEqual({ manualKyc: { gender: expected, fullName: 'Test Driver', status: 'IN_PROGRESS' } });
  });
});
