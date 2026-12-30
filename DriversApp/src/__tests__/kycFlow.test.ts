import * as kycFiles from '../services/storage/kycFiles';
import {accountDocuments} from '../utils/accountDocuments';
import { DEMO_OTP } from '../mocks/data';
import { createMockKycAdapter, MOCK_AADHAAR_OTP } from '../services/kyc/mockKycAdapter';
import { useAppStore } from '../store/useAppStore';
import { canSubmitKycProfile, getLockedDocReason } from '../utils/kycStateMachine';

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

describe('Complete Driver KYC End-to-End Flows (DigiLocker Single-Pass Mode)', () => {
  test('1. Happy path: Single-pass DigiLocker (PAN + Aadhaar + DL) -> Vehicle -> RC Tally -> Live Photos -> AUTO_APPROVED -> Go Online', async () => {
    await registerFreshDriver('9876500001', 'Ramesh Kumar');

    // Locked progression checks: Vehicle locked until PAN + Aadhaar + DL fetched via DigiLocker
    expect(getLockedDocReason('AADHAAR', useAppStore.getState().kycDocuments)).toBeNull();
    expect(getLockedDocReason('PAN', useAppStore.getState().kycDocuments)).toBeNull();
    expect(getLockedDocReason('DL', useAppStore.getState().kycDocuments)).toBeNull();
    expect(getLockedDocReason('VEHICLE', useAppStore.getState().kycDocuments)).toContain(
      'DigiLocker',
    );

    // Single DigiLocker pass verifies Aadhaar, PAN, and DL together; never stores full 12-digit Aadhaar
    const bundleRes = await useAppStore.getState().verifyIdentityBundleViaDigiLocker({
      maskedIdentifier: '236712343243',
      approved: true,
      scenario: 'valid',
    });
    expect(bundleRes.bundle.verified).toBe(true);
    expect(bundleRes.bundle.nameAndDobMatch).toBe(true);
    expect(useAppStore.getState().kycDrafts.aadhaarMaskedPreview).toBe('XXXX XXXX 3243');

    for (const type of ['AADHAAR', 'PAN', 'DL'] as const) {
      const d = useAppStore.getState().kycDocuments.find((item) => item.type === type);
      expect(d?.status).toBe('VERIFIED');
      expect((d?.extracted_data as { source?: string } | undefined)?.source).toBe('DIGILOCKER');
    }

    // Vehicle Details (entered BEFORE RC)
    await useAppStore.getState().saveKycVehicleDetails({
      type: 'cab',
      reg_no: 'AP31EF4821',
      make: 'Maruti Suzuki',
      model: 'Dzire Tour S',
      year: 2022,
      fuel: 'Petrol',
      colour: 'White',
      ownership: 'OWN',
      declaration_accepted_at: new Date().toISOString(),
    });

    // RC Upload + OCR + VAHAN Tally
    const ocr = await useAppStore.getState().processRcUpload({
      frontUri: 'camera://rc-front.jpg',
      backUri: 'camera://rc-back.jpg',
    });
    expect(ocr.quality_ok).toBe(true);
    const { tally } = await useAppStore.getState().runRcTally();
    expect(tally.outcome).toBe('ALL_MATCH');
    expect(useAppStore.getState().kycDocuments.find((d) => d.type === 'RC')?.status).toBe(
      'VERIFIED',
    );

    // Live Vehicle Photos (all 4 angles)
    for (const angle of ['front', 'back', 'left', 'right'] as const) {
      const photo = await useAppStore.getState().captureAndVerifyVehiclePhoto({
        angle,
        photoUri: `camera://live-${angle}.jpg`,
      });
      expect(photo.verified).toBe(true);
    }

    expect(canSubmitKycProfile(useAppStore.getState().kycDocuments)).toBe(true);

    // Submit -> Decision Engine -> AUTO_APPROVED
    const submitRes = await useAppStore.getState().submitKycApplication(true);
    expect(submitRes.overallStatus).toBe('AUTO_APPROVED');

    await useAppStore.getState().activateApprovedDriver();
    expect(useAppStore.getState().driver?.kycStatus).toBe('APPROVED');
    // Training must not be auto-marked complete on KYC approval
    expect(useAppStore.getState().driver?.trainingCompleted).toBe(false);

    const blockedOnline = await useAppStore.getState().setOnline(true);
    expect(blockedOnline.ok).toBe(false);
    expect(blockedOnline.reason).toBe('training_incomplete');

    await useAppStore.getState().completeTraining();
    expect(useAppStore.getState().driver?.trainingCompleted).toBe(true);

    const onlineRes = await useAppStore.getState().setOnline(true);
    expect(onlineRes.ok).toBe(true);
    await useAppStore.getState().setOnline(false);
  });

  test('2. DigiLocker edge scenarios: auth_failed, doc_not_found, expired_dl, and name_dob_mismatch fail cleanly', async () => {
    await registerFreshDriver('9876500002', 'Ramesh Kumar');

    const authFail = await useAppStore.getState().verifyIdentityBundleViaDigiLocker({
      approved: false,
      scenario: 'auth_failed',
    });
    expect(authFail.bundle.verified).toBe(false);
    expect(authFail.bundle.errorCode).toBe('AUTH_FAILED');

    const docMissing = await useAppStore.getState().verifyIdentityBundleViaDigiLocker({
      approved: true,
      scenario: 'doc_not_found',
    });
    expect(docMissing.bundle.verified).toBe(false);
    expect(docMissing.bundle.errorCode).toBe('DOC_NOT_FOUND');

    const mismatch = await useAppStore.getState().verifyIdentityBundleViaDigiLocker({
      approved: true,
      scenario: 'name_dob_mismatch',
    });
    expect(mismatch.bundle.verified).toBe(false);
    expect(mismatch.bundle.nameAndDobMatch).toBe(false);
    expect(mismatch.bundle.errorCode).toBe('NAME_DOB_MISMATCH');
  });

  test('3. Expired DL via DigiLocker fails and bike-only DL blocks Cab vehicle class', async () => {
    await registerFreshDriver('9876500003', 'Ramesh Kumar');

    const expiredDl = await useAppStore.getState().verifyIdentityBundleViaDigiLocker({
      approved: true,
      scenario: 'expired_dl',
    });
    expect(expiredDl.bundle.verified).toBe(false);
    expect(expiredDl.bundle.errorCode).toBe('EXPIRED_DL');
    expect(useAppStore.getState().kycDocuments.find((d) => d.type === 'DL')?.status).toBe('FAILED');

    const bikeDl = await useAppStore.getState().verifyDlManual({
      dlNumber: 'AP31BIKE2020001',
      dob: '1993-05-14',
      name: 'Ramesh Kumar',
    });
    expect(bikeDl.result.valid).toBe(true);
    await expect(
      useAppStore.getState().saveKycVehicleDetails({
        type: 'cab',
        reg_no: 'AP31EF4821',
        make: 'Maruti Suzuki',
        model: 'Dzire Tour S',
        year: 2022,
        fuel: 'Petrol',
        colour: 'White',
        ownership: 'OWN',
        declaration_accepted_at: new Date().toISOString(),
      }),
    ).rejects.toThrow(/do not permit/i);
  });

  test('4. Borrowed vehicle allowed, Blacklisted RC fails, Minor RC mismatch corrected, Plate mismatch retaken', async () => {
    await registerFreshDriver('9876500004', 'Ramesh Kumar');

    await useAppStore.getState().fetchDocViaDigiLocker({ docType: 'AADHAAR', approved: true });
    await useAppStore.getState().fetchDocViaDigiLocker({ docType: 'PAN', approved: true });
    await useAppStore.getState().fetchDocViaDigiLocker({ docType: 'DL', approved: true });

    // Blacklisted RC test
    await useAppStore.getState().saveKycVehicleDetails({
      type: 'cab',
      reg_no: 'AP31BL0000',
      make: 'Hyundai',
      model: 'Aura S',
      year: 2020,
      fuel: 'CNG',
      colour: 'White',
      ownership: 'OWN',
      declaration_accepted_at: new Date().toISOString(),
    });
    await useAppStore.getState().processRcUpload({
      frontUri: 'camera://rc-f.jpg',
      backUri: 'camera://rc-b.jpg',
    });
    const blacklistedTally = await useAppStore.getState().runRcTally();
    expect(blacklistedTally.tally.outcome).toBe('HARD_FAIL');
    expect(blacklistedTally.tally.summary_reason).toContain('BLACKLISTED');

    // Minor mismatch -> edit vehicle details -> ALL MATCH (with BORROWED vehicle)
    await useAppStore.getState().saveKycVehicleDetails({
      type: 'cab',
      reg_no: 'KA01AB1234', // Borrowed vehicle owned by Suresh Reddy Fleet
      make: 'Maruti Suzuki',
      model: 'Dzire Tour S',
      year: 2022, // Mismatch: VAHAN says 2023
      fuel: 'CNG',
      colour: 'White',
      ownership: 'BORROWED',
      declaration_accepted_at: new Date().toISOString(),
    });
    await useAppStore.getState().processRcUpload({
      frontUri: 'camera://rc-f2.jpg',
      backUri: 'camera://rc-b2.jpg',
    });
    const minorTally = await useAppStore.getState().runRcTally();
    expect(minorTally.tally.outcome).toBe('MINOR_MISMATCH');
    expect(minorTally.tally.minor_mismatch_fields).toContain('Year');

    // Driver fixes year -> re-run tally -> ALL MATCH (even though owner is Suresh Reddy Fleet)
    await useAppStore.getState().saveKycVehicleDetails({
      type: 'cab',
      reg_no: 'KA01AB1234',
      make: 'Maruti Suzuki',
      model: 'Dzire Tour S',
      year: 2023,
      fuel: 'CNG',
      colour: 'White',
      ownership: 'BORROWED',
      declaration_accepted_at: new Date().toISOString(),
    });
    const fixedTally = await useAppStore.getState().runRcTally();
    expect(fixedTally.tally.outcome).toBe('ALL_MATCH');

    // Plate mismatch then retake
    const badPhoto = await useAppStore.getState().captureAndVerifyVehiclePhoto({
      angle: 'front',
      photoUri: 'camera://mock-wrong_plate.jpg',
    });
    expect(badPhoto.verified).toBe(false);
    expect(badPhoto.failure_reason).toContain('does not match');

    const goodPhoto = await useAppStore.getState().captureAndVerifyVehiclePhoto({
      angle: 'front',
      photoUri: 'camera://mock-valid.jpg',
    });
    expect(goodPhoto.verified).toBe(true);
  });

  test('5. S15 Re-upload (only failed doc) -> RE_SUBMITTED -> 3 failed attempts forces manual review', async () => {
    await registerFreshDriver('9876500005', 'Ramesh Kumar');

    await useAppStore.getState().fetchDocViaDigiLocker({ docType: 'AADHAAR', approved: true });
    // Fail PAN once (FAILED), then fix via re-upload (RE_SUBMITTED)
    const panFail = await useAppStore.getState().verifyPanManual({
      panNumber: 'INVAL0000X',
      name: 'Ramesh Kumar',
      dob: '1993-05-14',
    });
    expect(panFail.document.status).toBe('FAILED');
    await useAppStore.getState().fetchDocViaDigiLocker({ docType: 'DL', approved: true });
    await useAppStore.getState().saveKycVehicleDetails({
      type: 'cab',
      reg_no: 'AP31EF4821',
      make: 'Maruti Suzuki',
      model: 'Dzire Tour S',
      year: 2022,
      fuel: 'Petrol',
      colour: 'White',
      ownership: 'OWN',
      declaration_accepted_at: new Date().toISOString(),
    });
    await useAppStore.getState().processRcUpload({
      frontUri: 'camera://rc-f.jpg',
      backUri: 'camera://rc-b.jpg',
    });
    await useAppStore.getState().runRcTally();
    for (const angle of ['front', 'back', 'left', 'right'] as const) {
      await useAppStore.getState().captureAndVerifyVehiclePhoto({
        angle,
        photoUri: `camera://valid-${angle}.jpg`,
      });
    }

    // Re-upload PAN -> RE_SUBMITTED -> Decision engine
    await useAppStore.getState().markDocumentResubmitted('PAN');
    const rePan = await useAppStore.getState().verifyPanManual({
      panNumber: 'ABCDE1234F',
      name: 'Ramesh Kumar',
      dob: '1993-05-14',
      isReupload: true,
    });
    expect(rePan.document.status).toBe('RE_SUBMITTED');

    const resubRes = await useAppStore.getState().resubmitAfterFixes();
    expect(resubRes.overallStatus).toBe('AUTO_APPROVED');

    // 3 failed attempts forces NEEDS_REVIEW -> UNDER_REVIEW
    const f1 = await useAppStore.getState().verifyPanManual({
      panNumber: 'INVAL0000X',
      name: 'Ramesh Kumar',
      dob: '1993-05-14',
    });
    expect(f1.document.status).toBe('NEEDS_REVIEW'); // attempt 3 (initial fail + reupload + this = 3)
    const forced = await useAppStore.getState().resubmitAfterFixes();
    expect(forced.forcedManualReview).toBe(true);
    expect(forced.overallStatus).toBe('UNDER_REVIEW');
  });

  test('6. Ongoing checks: 30/15/7 day reminders, auto-block on expiry, VAHAN blacklist, Stage B vehicle change, 1 driver per RC online', async () => {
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

  test('8. Stage A Manual verification: Aadhaar OTP + PAN manual + DL manual unlocks Stage B cleanly', async () => {
    await registerFreshDriver('9876500008', 'Ramesh Kumar');

    const init = await useAppStore.getState().startAadhaarOtp({
      aadhaarNumber: '236712343243',
      name: 'Ramesh Kumar',
      consent: true,
    });
    expect(init.maskedAadhaar).toBe('XXXX XXXX 3243');

    const aadhaar = await useAppStore.getState().verifyAadhaarOtp({
      otp: MOCK_AADHAAR_OTP,
      enteredName: 'Ramesh Kumar',
    });
    expect(aadhaar.result.verified).toBe(true);
    expect((aadhaar.document.extracted_data as { source?: string } | undefined)?.source).toBe(
      'OTP',
    );

    const pan = await useAppStore.getState().verifyPanManual({
      panNumber: 'ABCDE1234F',
      name: 'Ramesh Kumar',
      dob: '1993-05-14',
    });
    expect(pan.result.valid).toBe(true);
    expect((pan.document.extracted_data as { source?: string } | undefined)?.source).toBe('MANUAL');

    const dl = await useAppStore.getState().verifyDlManual({
      dlNumber: 'AP3120190041822',
      dob: '1993-05-14',
      name: 'Ramesh Kumar',
    });
    expect(dl.result.valid).toBe(true);
    expect((dl.document.extracted_data as { source?: string } | undefined)?.source).toBe('MANUAL');

    expect(getLockedDocReason('VEHICLE', useAppStore.getState().kycDocuments)).toBeNull();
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

    await useAppStore.getState().saveKycVehicleDetails({
      type: 'cab',
      reg_no: 'AP31EF4821',
      make: 'Maruti Suzuki',
      model: 'Dzire Tour S',
      year: 2022,
      fuel: 'Petrol',
      colour: 'White',
      ownership: 'OWN',
      declaration_accepted_at: new Date().toISOString(),
    });
    await useAppStore.getState().processRcUpload({
      frontUri: 'camera://rc-front.jpg',
      backUri: 'camera://rc-back.jpg',
    });
    await useAppStore.getState().runRcTally();
    for (const angle of ['front', 'back', 'left', 'right'] as const) {
      await useAppStore.getState().captureAndVerifyVehiclePhoto({
        angle,
        photoUri: `camera://live-${angle}.jpg`,
      });
    }

    expect(canSubmitKycProfile(useAppStore.getState().kycDocuments)).toBe(true);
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

    await useAppStore.getState().processRcUpload({
      frontUri: 'camera://old-rc-front.jpg',
      backUri: 'camera://old-rc-back.jpg',
    });
    expect(useAppStore.getState().kycDrafts.rcFrontUri).toBe('camera://old-rc-front.jpg');
    expect(useAppStore.getState().kycDrafts.rcBackUri).toBe('camera://old-rc-back.jpg');

    for (const angle of ['front', 'back', 'left', 'right'] as const) {
      await useAppStore.getState().captureAndVerifyVehiclePhoto({
        angle,
        photoUri: `camera://old-${angle}.jpg`,
      });
    }
    expect(useAppStore.getState().vehiclePhotos).toHaveLength(4);

    // Clearing a single angle leaves the remaining 3 and sets PHOTOS status back to IN_PROGRESS
    useAppStore.getState().clearVehiclePhotos('front');
    expect(useAppStore.getState().vehiclePhotos).toHaveLength(3);
    expect(useAppStore.getState().kycDocuments.find((d) => d.type === 'PHOTOS')?.status).toBe(
      'IN_PROGRESS',
    );

    // Starting vehicle change flow must clear stale RC draft URIs, OCR results, and vehicle photos
    useAppStore.getState().startVehicleChangeFlow();
    const afterChange = useAppStore.getState();
    expect(afterChange.kycDrafts.rcFrontUri).toBeUndefined();
    expect(afterChange.kycDrafts.rcBackUri).toBeUndefined();
    expect(afterChange.rcOcrResult).toBeNull();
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
 store.saveManualKycDraft({fullName:'Test Driver',dateOfBirth:'1990-01-01',gender:'Male',mobileNumber:'9876500016',email:'test@example.com',identityType,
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
