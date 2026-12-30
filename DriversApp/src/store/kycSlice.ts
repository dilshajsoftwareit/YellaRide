import {isDemoMode} from '../config/policy';
import { stageKycFile } from '../services/storage/kycFiles';
import { saveVehicleImages } from '../services/storage/vehiclePhotos';
import { isKycFuelType } from '../types/kyc';
import { manualSteps } from '../utils/manualKyc';
import { isMockKycProvider, kycService, livenessProvider } from '../services/kyc';
import {
  evaluateOngoingKycCompliance,
  ExpiryFieldKey,
  OngoingKycEvaluation,
} from '../services/kyc/ongoingKycMonitor';
import { notificationService } from '../services/notifications/notificationService';
import {
  AadhaarExtractedData,
  AppNotification,
  DlExtractedData,
  KycAttemptRecord,
  KycAuditLogEntry,
  KycDocumentRecord,
  KycDocumentStatus,
  KycDocumentType,
  KycVehicleDetails,
  ManualKycDraft,
  VehiclePhotoAngle,
  VehiclePhotoEntry,
} from '../types';
import {
  checkDlAllowsVehicleType,
  evaluateDecisionEngine,
  KYC_DOC_META,
  KYC_STAGE_ORDER,
  transitionDocumentStatus,
} from '../utils/kycStateMachine';
import { maskAadhaarNumber, normalizeVehicleReg } from '../utils/validators';
import { createUniqueId } from '../utils/id';
import { getIndiaDayKey } from '../utils/istDate';
import { AppSliceCreator, KycSlice } from './types';

function futureIso(days: number): string {
  return getIndiaDayKey(Date.now() + days * 24 * 60 * 60 * 1000);
}

function recordsForReplacement(records: KycDocumentRecord[], driverId: string, type: KycDocumentType) {
  if (records.some(record => record.type === type)) return records;
  // A manual application has only one identity record. Switch it after an accepted replacement.
  const remaining = type === 'PAN' || type === 'AADHAAR'
    ? records.filter(record => record.type !== 'PAN' && record.type !== 'AADHAAR')
    : records;
  return [...remaining, ...createInitialKycDocuments(driverId).filter(record => record.type === type)];
}

export function createInitialKycDocuments(driverId: string, preApproved = false): KycDocumentRecord[] {
  const now = new Date().toISOString();
  return KYC_STAGE_ORDER.map((type) => ({
    id: `kyc_${driverId}_${type.toLowerCase()}`,
    driver_id: driverId,
    type,
    status: preApproved ? 'VERIFIED' : 'NOT_STARTED',
    attempt_count: preApproved ? 1 : 0,
    ...(preApproved && type === 'AADHAAR'
      ? {
          masked_number: 'XXXX XXXX 7419',
          provider_ref: 'DLOCKER-PRE-101',
          verified_at: now,
          extracted_data: {
            name: 'Ramesh Kumar',
            dob: '1993-05-14',
            gender: 'Male',
            masked_aadhaar: 'XXXX XXXX 7419',
            address_summary: 'MVP Colony, Visakhapatnam - 530017',
            source: 'DIGILOCKER',
          },
        }
      : {}),
    ...(preApproved && type === 'PAN'
      ? {
          masked_number: '•••••1234F',
          provider_ref: 'DLOCKER-PRE-101',
          verified_at: now,
          extracted_data: {
            pan_status: 'VALID',
            registered_name: 'Ramesh Kumar',
            dob: '1993-05-14',
            masked_pan: '•••••1234F',
            name_match: true,
            match_score: 100,
            source: 'DIGILOCKER',
          },
        }
      : {}),
    ...(preApproved && type === 'DL'
      ? {
          masked_number: 'AP31••••1822',
          provider_ref: 'DLOCKER-PRE-101',
          expiry_date: futureIso(760),
          verified_at: now,
          extracted_data: {
            dl_number_masked: 'AP31••••1822',
            holder_name: 'Ramesh Kumar',
            dob: '1993-05-14',
            issuing_rto: 'AP31 RTA Visakhapatnam',
            expiry_date: futureIso(760),
            allowed_classes: ['LMV', 'MCWG'],
            validity_status: 'VALID',
            days_to_expiry: 760,
            name_match: true,
            match_score: 100,
            source: 'DIGILOCKER',
          },
        }
      : {}),
    ...(preApproved && type === 'VEHICLE'
      ? { masked_number: 'AP31EF4821', verified_at: now }
      : {}),
    ...(preApproved && type === 'RC'
      ? {
          masked_number: 'AP31EF4821',
          provider_ref: 'VAHAN-PRE-101',
          expiry_date: futureIso(210),
          verified_at: now,
        }
      : {}),
    ...(preApproved && type === 'PHOTOS'
      ? { masked_number: '4/4 angles', verified_at: now }
      : {}),
  }));
}

export function createPreApprovedVehicle(driverId: string): KycVehicleDetails {
  const now = new Date().toISOString();
  return {
    driver_id: driverId,
    type: 'cab',
    reg_no: 'AP31EF4821',
    make: 'Maruti Suzuki',
    model: 'Dzire Tour S',
    year: 2022,
    fuel: 'Petrol',
    colour: 'White',
    ownership: 'OWN',
    declaration_accepted_at: now,
    rc_status: 'ACTIVE',
    fitness_exp: futureIso(540),
    insurance_exp: futureIso(210),
    permit_exp: futureIso(380),
    puc_exp: futureIso(110),
  };
}

export const createKycSlice: AppSliceCreator<KycSlice> = (set, get) => {
  const pushAudit = (
    actor: string,
    action: KycAuditLogEntry['action'],
    target: string,
    details?: string,
  ) => {
    const driverId = get().driver?.id ?? get().kycProfile.driver_id;
    const entry: KycAuditLogEntry = {
      id: createUniqueId('aud'),
      driver_id: driverId,
      actor,
      action,
      target,
      details,
      timestamp: new Date().toISOString(),
    };
    set((s) => ({ kycAuditLog: [entry, ...s.kycAuditLog].slice(0, 100) }));
  };

  const recordDocOutcome = (
    type: KycDocumentType,
    outcome: {
      success: boolean;
      maskedNumber?: string;
      providerRef?: string;
      extractedData?: Record<string, unknown>;
      uploadedFiles?: { front_uri?: string; back_uri?: string; uploaded_at?: string };
      rejectReason?: string;
      expiryDate?: string;
      isReupload?: boolean;
      pendingManualReview?: boolean;
    },
  ): KycDocumentRecord => {
    const state = get();
    const existing = state.kycDocuments.find((d) => d.type === type) ?? {
      id: `kyc_${state.kycProfile.driver_id}_${type.toLowerCase()}`,
      driver_id: state.kycProfile.driver_id,
      type,
      status: 'NOT_STARTED' as KycDocumentStatus,
      attempt_count: 0,
    };

    const nextAttempts = existing.attempt_count + 1;
    let nextStatus: KycDocumentStatus;
    if (outcome.success) {
      nextStatus = outcome.isReupload
        ? 'RE_SUBMITTED'
        : outcome.pendingManualReview
          ? 'NEEDS_REVIEW'
          : 'VERIFIED';
    } else {
      nextStatus = transitionDocumentStatus(existing.status, 'VERIFY_FAIL', nextAttempts);
    }

    const now = new Date().toISOString();
    const updatedDoc: KycDocumentRecord = {
      ...existing,
      status: nextStatus,
      masked_number: outcome.maskedNumber ?? existing.masked_number,
      provider_ref: outcome.providerRef ?? existing.provider_ref,
      extracted_data: outcome.extractedData ?? existing.extracted_data,
      uploaded_files: outcome.uploadedFiles ?? existing.uploaded_files,
      reject_reason: outcome.success
        ? undefined
        : nextStatus === 'NEEDS_REVIEW'
          ? `${outcome.rejectReason ?? 'Verification failed.'} Maximum 3 attempts reached — sent to manual review.`
          : outcome.rejectReason,
      attempt_count: nextAttempts,
      expiry_date: outcome.expiryDate ?? existing.expiry_date,
      verified_at: outcome.success && !outcome.pendingManualReview ? now : undefined,
      updated_at: now,
    };

    const attempt: KycAttemptRecord = {
      id: createUniqueId('att'),
      document_id: updatedDoc.id,
      document_type: type,
      attempted_at: now,
      result: outcome.success
        ? outcome.isReupload
          ? 'RE_SUBMITTED'
          : outcome.pendingManualReview
            ? 'NEEDS_REVIEW'
            : 'SUCCESS'
        : nextStatus === 'NEEDS_REVIEW'
          ? 'NEEDS_REVIEW'
          : 'FAILED',
      reason: outcome.success
        ? outcome.pendingManualReview
          ? 'Uploaded documents queued for admin review.'
          : undefined
        : updatedDoc.reject_reason,
    };

    set((s) => ({
      kycDocuments: s.kycDocuments.map((d) => (d.type === type ? updatedDoc : d)),
      kycAttempts: [attempt, ...s.kycAttempts],
      driver: s.driver
        ? {
            ...s.driver,
            kycStatus:
              s.driver.kycStatus === 'NOT_STARTED' ? 'IN_PROGRESS' : s.driver.kycStatus,
          }
        : null,
    }));

    pushAudit(
      state.driver?.id ?? 'driver',
      outcome.success
        ? outcome.isReupload
          ? 'DOC_REUPLOADED'
          : outcome.pendingManualReview
            ? 'QUEUED_FOR_REVIEW'
            : 'DOC_VERIFIED'
        : 'DOC_FAILED',
      KYC_DOC_META[type].shortLabel,
      outcome.success
        ? outcome.pendingManualReview
          ? 'Uploaded document images saved for admin review'
          : 'Verification succeeded'
        : updatedDoc.reject_reason,
    );

    return updatedDoc;
  };

  return {
    kycProfile: { driver_id: 'drv_101', overall_status: 'INCOMPLETE' },
    kycDocuments: createInitialKycDocuments('drv_101', false),
    kycAttempts: [],
    kycVehicle: null,
    kycAuditLog: [],
    kycDrafts: {},
    rcOcrResult: null,
    vahanResult: null,
    rcTallyResult: null,
    vehiclePhotos: [],
    kycReminderLog: {},
    coDriverOnlineMock: false,

    initKycForDriver(driverId, preApproved = false) {
      const docs = createInitialKycDocuments(driverId, preApproved);
      const vehicle = preApproved ? createPreApprovedVehicle(driverId) : null;
      set({
        kycProfile: {
          driver_id: driverId,
          overall_status: preApproved ? 'APPROVED' : 'INCOMPLETE',
          ...(preApproved
            ? {
                submitted_at: new Date().toISOString(),
                decided_at: new Date().toISOString(),
                decided_by: 'System',
              }
            : {}),
        },
        kycDocuments: docs,
        kycAttempts: [],
        kycVehicle: vehicle,
        kycAuditLog: [],
        kycDrafts: {},
        rcOcrResult: null,
        vahanResult: null,
        rcTallyResult: null,
        vehiclePhotos: [],
        coDriverOnlineMock: false,
      });
    },

    resetKycState() {
      set({
        kycProfile: { driver_id: 'drv_101', overall_status: 'INCOMPLETE' },
        kycDocuments: createInitialKycDocuments('drv_101', false),
        kycAttempts: [],
        kycVehicle: null,
        kycAuditLog: [],
        kycDrafts: {},
        rcOcrResult: null,
        vahanResult: null,
        rcTallyResult: null,
        vehiclePhotos: [],
        kycReminderLog: {},
        coDriverOnlineMock: false,
      });
    },

    saveKycDraft(patch) {
      set((s) => ({
        kycDrafts: {
          ...s.kycDrafts,
          ...patch,
          // Never persist raw 12-digit Aadhaar if someone passes it accidentally
          aadhaarMaskedPreview: patch.aadhaarMaskedPreview
            ? maskAadhaarNumber(patch.aadhaarMaskedPreview)
            : s.kycDrafts.aadhaarMaskedPreview,
        },
      }));
    },

    saveManualKycDraft(patch) {
      set((s) => ({
        kycDrafts: {
          ...s.kycDrafts,
          manualKyc: {
            fullName: s.driver?.name ?? '',
            dateOfBirth: '',
            gender: '',
            email: s.driver?.email ?? '',
            mobileNumber: s.driver?.mobile ?? '',
            aadhaarMaskedNumber: '',
            licenseNumber: '',
            licenseIssuedDate: '',
            licenseExpiryDate: '',
            vehicleCategory: '',
            vehicleBrand: '',
            vehicleModel: '',
            vehicleColor: '',
            vehicleFuel: '',
            registrationNumber: '',
            productionYear: null,
            declarationAccepted: false,
            status: 'IN_PROGRESS',
            submittedAt: null,
            ...s.kycDrafts.manualKyc,
            ...patch,
          } as ManualKycDraft,
        },
      }));
    },

    async captureManualSelfie(uri) {
      const driverId = get().driver?.id;
      if (!driverId) throw new Error('Session expired. Sign in again.');
      if (!/^file:\/\//i.test(uri)) throw new Error('Capture a live photo first.');
      const saved = await stageKycFile(driverId, uri, 'selfie.jpg', 'image/jpeg');
      if (get().driver?.id !== driverId) throw new Error('Session changed.');
      get().saveKycDraft({ manualSelfieUri: saved, selfieLivenessVerified: undefined,
        selfieLivenessRef: undefined, selfieLivenessReason: undefined });
      return saved;
    },

    async submitManualKycApplication() {
      const state = get();
      const draft = state.kycDrafts.manualKyc;
      if (!draft || !draft.declarationAccepted) throw new Error('DECLARATION_REQUIRED');
      if(!manualSteps(draft,Boolean(state.kycDrafts.manualSelfieUri)).every(Boolean)) throw new Error('Complete all four steps and attach all required photos before submitting.');
      if (!isKycFuelType(draft.vehicleFuel)) throw new Error('FUEL_TYPE_REQUIRED');
      const driverId = state.driver?.id ?? state.kycProfile.driver_id;
      const now = new Date().toISOString();
      const docs: KycDocumentRecord[] = [
        draft.identityType==='PAN'?{id:'kyc_'+driverId+'_pan_manual',driver_id:driverId,type:'PAN',status:'NEEDS_REVIEW',attempt_count:1,masked_number:draft.panMaskedNumber,uploaded_files:{front_uri:draft.panFrontUri,uploaded_at:now}}:
        { id: `kyc_${driverId}_aadhaar_manual`, driver_id: driverId, type: 'AADHAAR', status: 'NEEDS_REVIEW', attempt_count: 1, masked_number: draft.aadhaarMaskedNumber, uploaded_files:{front_uri:draft.aadhaarFrontUri,back_uri:draft.aadhaarBackUri,uploaded_at:now} },
        { id: `kyc_${driverId}_dl_manual`, driver_id: driverId, type: 'DL', status: 'NEEDS_REVIEW', attempt_count: 1, masked_number: draft.licenseNumber.slice(0, 4) + '••••' + draft.licenseNumber.slice(-4), expiry_date: draft.licenseExpiryDate, uploaded_files: { front_uri: draft.licenseFrontUri, back_uri: draft.licenseBackUri, uploaded_at: now } },
        {id:'kyc_'+driverId+'_rc_manual',driver_id:driverId,type:'RC',status:'NEEDS_REVIEW',attempt_count:1,masked_number:draft.registrationNumber,uploaded_files:{front_uri:draft.rcFrontUri,back_uri:draft.rcBackUri,uploaded_at:now}},
        {id:'kyc_'+driverId+'_vehicle_views',driver_id:driverId,type:'PHOTOS',status:'NEEDS_REVIEW',attempt_count:1,uploaded_files:{front_uri:draft.frontViewUri,back_uri:draft.rearViewUri,extra_uri:draft.sideViewUri,uploaded_at:now}},
      ];
      for (const [type, uri] of [['FITNESS', draft.fitnessUri], ['INSURANCE', draft.insuranceUri], ['PUC', draft.pucUri], ['PERMIT', draft.permitUri]] as const) {
        if (uri) docs.push({ id: `kyc_${driverId}_${type.toLowerCase()}_manual`, driver_id: driverId, type, status: 'NEEDS_REVIEW', attempt_count: 1, uploaded_files: { front_uri: uri, uploaded_at: now } });
      }
      const vehicle: KycVehicleDetails = {
        driver_id: driverId, type: draft.vehicleCategory === 'car' ? 'cab' : draft.vehicleCategory || 'bike', reg_no: draft.registrationNumber,
        make: draft.vehicleBrand, model: draft.vehicleModel, year: draft.productionYear ?? new Date().getUTCFullYear(),
        fuel: draft.vehicleFuel, colour: draft.vehicleColor, ownership: 'OWN', declaration_accepted_at: now,
      };
      const res = await kycService.submitKyc({
        driverId, driverName: draft.fullName, driverMobile: draft.mobileNumber,
        personalInfo: { dateOfBirth: draft.dateOfBirth, gender: draft.gender, email: draft.email,
          selfieUri: state.kycDrafts.manualSelfieUri },
        city: state.driver?.city ?? 'Visakhapatnam', profile: { ...state.kycProfile, driver_id:driverId, overall_status: 'SUBMITTED' },
        documents: docs, vehicle, photos: [], declarationAcceptedAt: now,
      });
      await saveVehicleImages(driverId,now,{front:draft.frontViewUri,back:draft.rearViewUri,extra:draft.sideViewUri}).catch(()=>undefined);
      const finalStatus = 'UNDER_REVIEW' as const;
      set((s)=>({
        kycDocuments: docs,
        kycVehicle: vehicle,
        kycProfile: {
          ...s.kycProfile,
          driver_id:driverId, overall_status: finalStatus,
          submitted_at: res.submittedAt,
          decided_at: undefined, decided_by: undefined,
          declaration_accepted_at: now,
        },
        kycDrafts: {
          ...s.kycDrafts,
          manualKyc: { ...draft, status: 'UNDER_REVIEW', submittedAt: res.submittedAt },
        },
        driver: s.driver ? { ...s.driver, kycStatus: 'PENDING_REVIEW' } : null,
      }));
      return { overallStatus: finalStatus, submittedAt: res.submittedAt };
    },

    async startAadhaarOtp({ aadhaarNumber, name, consent }) {
      const driverId = get().driver?.id ?? get().kycProfile.driver_id;
      const res = await kycService.aadhaarInit({
        driverId,
        aadhaarNumber,
        name,
        consent,
      });
      set((s) => ({
        kycDocuments: s.kycDocuments.map((d) =>
          d.type === 'AADHAAR' && d.status === 'NOT_STARTED'
            ? { ...d, status: 'IN_PROGRESS', masked_number: res.maskedAadhaar }
            : d,
        ),
        kycDrafts: {
          ...s.kycDrafts,
          aadhaarName: name.trim(),
          aadhaarMaskedPreview: res.maskedAadhaar,
          aadhaarConsent: consent,
          aadhaarRequestId: res.requestId,
          aadhaarMaskedMobile: res.maskedMobile,
        },
      }));
      return res;
    },

    async verifyAadhaarOtp({ otp, enteredName, isReupload }) {
      const requestId = get().kycDrafts.aadhaarRequestId ?? '';
      const nameToCheck = (enteredName ?? get().kycDrafts.aadhaarName ?? '').trim();
      const res = await kycService.aadhaarVerifyOtp({
        requestId,
        otp,
        enteredName: nameToCheck,
      });
      const doc = recordDocOutcome('AADHAAR', {
        success: res.verified,
        maskedNumber: res.maskedAadhaar,
        providerRef: res.providerRef,
        extractedData: res.profile as unknown as Record<string, unknown>,
        rejectReason: res.failureReason,
        isReupload,
      });
      if (res.verified) {
        set((s) => ({
          documents: s.documents.map((d) =>
            d.type === 'aadhaar'
              ? { ...d, status: 'verified' as const, otpVerified: true, documentNumber: res.maskedAadhaar }
              : d,
          ),
        }));
      }
      return { result: res, document: doc };
    },

    async verifyPanManual({ panNumber, name, dob, isReupload }) {
      const aadhaarDoc = get().kycDocuments.find((d) => d.type === 'AADHAAR');
      const aadhaarName = (aadhaarDoc?.extracted_data as AadhaarExtractedData | undefined)?.name;
      set((s) => ({
        kycDrafts: {
          ...s.kycDrafts,
          panNumber: panNumber.trim().toUpperCase(),
          panName: name.trim(),
          panDob: dob.trim(),
        },
      }));
      const res = await kycService.panVerify({
        panNumber,
        name,
        dob,
        aadhaarName,
      });
      const doc = recordDocOutcome('PAN', {
        success: res.valid,
        maskedNumber: res.maskedPan,
        providerRef: res.providerRef,
        extractedData: res.data as unknown as Record<string, unknown>,
        rejectReason: res.failureReason,
        isReupload,
      });
      if (res.valid) {
        set((s) => ({
          documents: s.documents.map((d) =>
            d.type === 'pan'
              ? { ...d, status: 'verified' as const, otpVerified: true, documentNumber: res.maskedPan }
              : d,
          ),
        }));
      }
      return { result: res, document: doc };
    },

    async verifyDlManual({ dlNumber, dob, name, isReupload }) {
      const aadhaarDoc = get().kycDocuments.find((d) => d.type === 'AADHAAR');
      const aadhaarName = (aadhaarDoc?.extracted_data as AadhaarExtractedData | undefined)?.name;
      set((s) => ({
        kycDrafts: {
          ...s.kycDrafts,
          dlNumber: dlNumber.trim().toUpperCase(),
          dlDob: dob.trim(),
          dlName: name.trim(),
        },
      }));
      const res = await kycService.dlVerify({
        dlNumber,
        dob,
        name,
        aadhaarName,
      });
      const doc = recordDocOutcome('DL', {
        success: res.valid,
        maskedNumber: res.maskedDl,
        providerRef: res.providerRef,
        extractedData: res.data as unknown as Record<string, unknown>,
        rejectReason: res.failureReason,
        expiryDate: res.data?.expiry_date,
        isReupload,
      });
      if (res.valid) {
        set((s) => ({
          documents: s.documents.map((d) =>
            d.type === 'licence'
              ? { ...d, status: 'verified' as const, otpVerified: true, documentNumber: res.maskedDl }
              : d,
          ),
        }));
      }
      return { result: res, document: doc };
    },

    async submitManualIdentityDocuments(input) {
      const driverId = get().driver?.id ?? get().kycProfile.driver_id;
      const res = await kycService.submitManualIdentityDocs({
        driverId,
        name: input.name,
        dob: input.dob,
        aadhaarNumber: input.aadhaarNumber,
        panNumber: input.panNumber,
        dlNumber: input.dlNumber,
        addressSummary: input.addressSummary,
        aadhaarFrontUri: input.aadhaarFrontUri,
        aadhaarBackUri: input.aadhaarBackUri,
        panFrontUri: input.panFrontUri,
        dlFrontUri: input.dlFrontUri,
        dlBackUri: input.dlBackUri,
        consent: input.consent,
      });

      if (!res.submitted) {
        return { result: res, documents: get().kycDocuments };
      }

      const now = new Date().toISOString();
      const aadhaarRecord = recordDocOutcome('AADHAAR', {
        success: true,
        pendingManualReview: true,
        maskedNumber: res.maskedAadhaar,
        providerRef: res.providerRef,
        extractedData: res.aadhaarData as unknown as Record<string, unknown>,
        uploadedFiles: {
          front_uri: input.aadhaarFrontUri,
          back_uri: input.aadhaarBackUri,
          uploaded_at: now,
        },
        isReupload: input.isReupload,
      });
      const panRecord = recordDocOutcome('PAN', {
        success: true,
        pendingManualReview: true,
        maskedNumber: res.maskedPan,
        providerRef: res.providerRef,
        extractedData: res.panData as unknown as Record<string, unknown>,
        uploadedFiles: {
          front_uri: input.panFrontUri,
          uploaded_at: now,
        },
        isReupload: input.isReupload,
      });
      const dlRecord = recordDocOutcome('DL', {
        success: true,
        pendingManualReview: true,
        maskedNumber: res.maskedDl,
        providerRef: res.providerRef,
        extractedData: res.dlData as unknown as Record<string, unknown>,
        uploadedFiles: {
          front_uri: input.dlFrontUri,
          back_uri: input.dlBackUri,
          uploaded_at: now,
        },
        expiryDate: res.dlData?.expiry_date,
        isReupload: input.isReupload,
      });

      set((s) => ({
        kycDrafts: {
          ...s.kycDrafts,
          aadhaarName: input.name.trim(),
          aadhaarMaskedPreview: res.maskedAadhaar,
          aadhaarConsent: input.consent,
          panNumber: input.panNumber.trim().toUpperCase(),
          panName: input.name.trim(),
          panDob: input.dob.trim(),
          dlNumber: input.dlNumber.trim().toUpperCase(),
          dlName: input.name.trim(),
          dlDob: input.dob.trim(),
          manualAadhaarFrontUri: input.aadhaarFrontUri,
          manualAadhaarBackUri: input.aadhaarBackUri,
          manualPanFrontUri: input.panFrontUri,
          manualDlFrontUri: input.dlFrontUri,
          manualDlBackUri: input.dlBackUri,
        },
        documents: s.documents.map((d) => {
          if (d.type === 'aadhaar') {
            return {
              ...d,
              status: 'pending' as const,
              fileUri: input.aadhaarFrontUri,
              documentNumber: res.maskedAadhaar,
              updatedAt: now,
            };
          }
          if (d.type === 'pan') {
            return {
              ...d,
              status: 'pending' as const,
              fileUri: input.panFrontUri,
              documentNumber: res.maskedPan,
              updatedAt: now,
            };
          }
          if (d.type === 'licence') {
            return {
              ...d,
              status: 'pending' as const,
              fileUri: input.dlFrontUri,
              documentNumber: res.maskedDl,
              updatedAt: now,
            };
          }
          return d;
        }),
      }));

      return {
        result: res,
        documents: [aadhaarRecord, panRecord, dlRecord],
      };
    },

    async fetchDocViaDigiLocker({ docType, approved, mockScenario, isReupload }) {
      const driverId = get().driver?.id ?? get().kycProfile.driver_id;
      const start = await kycService.digilockerStart({ docType, driverId });
      const aadhaarDoc = get().kycDocuments.find((d) => d.type === 'AADHAAR');
      const aadhaarName =
        (aadhaarDoc?.extracted_data as AadhaarExtractedData | undefined)?.name ??
        get().kycDrafts.aadhaarName ??
        get().driver?.name;

      const cb = await kycService.digilockerCallback({
        sessionId: start.sessionId,
        docType,
        approved,
        aadhaarName,
        mockScenario,
      });

      if (docType === 'RC' && cb.rcData) {
        set({ rcOcrResult: cb.rcData });
        if (!cb.verified) {
          recordDocOutcome('RC', {
            success: false,
            maskedNumber: cb.maskedNumber,
            providerRef: cb.providerRef,
            rejectReason: cb.failureReason,
            isReupload,
          });
        }
        return { callback: cb };
      }

      const extractedData =
        cb.aadhaarData ?? cb.panData ?? cb.dlData ?? undefined;
      const expiryDate = cb.dlData?.expiry_date;

      const doc = recordDocOutcome(docType, {
        success: cb.verified,
        maskedNumber: cb.maskedNumber,
        providerRef: cb.providerRef,
        extractedData: extractedData as unknown as Record<string, unknown>,
        rejectReason: cb.failureReason,
        expiryDate,
        isReupload,
      });

      if (docType === 'AADHAAR' && cb.aadhaarData) {
        set((s) => ({
          kycDrafts: {
            ...s.kycDrafts,
            aadhaarName: cb.aadhaarData?.name,
            aadhaarMaskedPreview: cb.aadhaarData?.masked_aadhaar,
            aadhaarConsent: true,
          },
        }));
      }
      return { callback: cb, document: doc };
    },

    async verifyIdentityBundleViaDigiLocker({
      maskedIdentifier,
      approved,
      scenario,
      isReupload,
    }) {
      const state = get();
      const driverId = state.driver?.id ?? state.kycProfile.driver_id;
      const driverName = state.driver?.name ?? '';
      // Privacy guard: only retain last 4 digits cleanly; never persist or log raw Aadhaar numbers.
      const digits = (maskedIdentifier ?? '').replace(/\D/g, '');
      const safeLast4 = digits.length >= 4 ? digits.slice(-4) : '7419';

      const bundle = await kycService.digilockerFetchBundle({
        driverId,
        driverName,
        maskedIdentifier: safeLast4,
        approved,
        mockScenario: scenario,
      });

      if (bundle.verified && bundle.aadhaarData && bundle.panData && bundle.dlData) {
        recordDocOutcome('AADHAAR', {
          success: true,
          maskedNumber: bundle.aadhaarData.masked_aadhaar,
          providerRef: bundle.providerRef,
          extractedData: bundle.aadhaarData as unknown as Record<string, unknown>,
          isReupload,
        });
        recordDocOutcome('PAN', {
          success: true,
          maskedNumber: bundle.panData.masked_pan,
          providerRef: bundle.providerRef,
          extractedData: bundle.panData as unknown as Record<string, unknown>,
          isReupload,
        });
        recordDocOutcome('DL', {
          success: true,
          maskedNumber: bundle.dlData.dl_number_masked,
          providerRef: bundle.providerRef,
          extractedData: bundle.dlData as unknown as Record<string, unknown>,
          expiryDate: bundle.dlData.expiry_date,
          isReupload,
        });

        set((s) => ({
          kycDrafts: {
            ...s.kycDrafts,
            aadhaarName: bundle.aadhaarData?.name,
            aadhaarMaskedPreview: bundle.aadhaarData?.masked_aadhaar,
            aadhaarConsent: true,
          },
          documents: s.documents.map((d) =>
            d.type === 'aadhaar' || d.type === 'pan' || d.type === 'licence'
              ? {
                  ...d,
                  status: 'verified' as const,
                  otpVerified: true,
                  documentNumber:
                    d.type === 'aadhaar'
                      ? bundle.aadhaarData!.masked_aadhaar
                      : d.type === 'pan'
                        ? bundle.panData!.masked_pan
                        : bundle.dlData!.dl_number_masked,
                }
              : d,
          ),
        }));

        return { bundle };
      }

      if (bundle.errorCode === 'EXPIRED_DL' || bundle.errorCode === 'DOC_NOT_FOUND') {
        if (bundle.aadhaarData) {
          recordDocOutcome('AADHAAR', {
            success: true,
            maskedNumber: bundle.aadhaarData.masked_aadhaar,
            providerRef: bundle.providerRef,
            extractedData: bundle.aadhaarData as unknown as Record<string, unknown>,
            isReupload,
          });
        }
        if (bundle.panData) {
          recordDocOutcome('PAN', {
            success: true,
            maskedNumber: bundle.panData.masked_pan,
            providerRef: bundle.providerRef,
            extractedData: bundle.panData as unknown as Record<string, unknown>,
            isReupload,
          });
        }
        recordDocOutcome('DL', {
          success: false,
          maskedNumber: bundle.dlData?.dl_number_masked,
          providerRef: bundle.providerRef,
          extractedData: bundle.dlData as unknown as Record<string, unknown> | undefined,
          expiryDate: bundle.dlData?.expiry_date,
          rejectReason: bundle.failureReason,
          isReupload,
        });
      } else {
        for (const docType of ['AADHAAR', 'PAN', 'DL'] as const) {
          recordDocOutcome(docType, {
            success: false,
            providerRef: bundle.providerRef,
            rejectReason: bundle.failureReason,
            isReupload,
          });
        }
      }

      return { bundle };
    },

    async saveKycVehicleDetails(vehicleInput) {
      const dlDoc = get().kycDocuments.find((d) => d.type === 'DL');
      const dlData = dlDoc?.extracted_data as DlExtractedData | undefined;
      const allowedClasses = dlData?.allowed_classes ?? ['LMV', 'MCWG', '3W'];
      const classCheck = checkDlAllowsVehicleType(allowedClasses, vehicleInput.type);
      if (!classCheck.allowed) {
        throw new Error(classCheck.message ?? 'DL_VEHICLE_CLASS_NOT_ALLOWED');
      }

      const driverId = get().driver?.id ?? get().kycProfile.driver_id;
      const cleanReg = normalizeVehicleReg(vehicleInput.reg_no);
      const saved = await kycService.submitVehicleDetails({
        ...vehicleInput,
        driver_id: driverId,
        reg_no: cleanReg,
      });

      set((s) => ({
        kycVehicle: saved,
        kycDrafts: {
          ...s.kycDrafts,
          vehicleType: saved.type,
          vehicleRegNo: saved.reg_no,
          vehicleMake: saved.make,
          vehicleModel: saved.model,
          vehicleYear: String(saved.year),
          vehicleFuel: saved.fuel,
          vehicleColour: saved.colour,
          vehicleOwnership: saved.ownership,
          vehicleOwnerMobile: saved.owner_mobile,
          vehicleDeclarationAccepted: true,
        },
        driver: s.driver
          ? {
              ...s.driver,
              vehicle: {
                id: s.driver.vehicle?.id ?? `veh_${Date.now()}`,
                type: saved.type,
                registrationNumber: saved.reg_no,
                model: `${saved.make} ${saved.model}`,
                color: saved.colour,
              },
            }
          : null,
      }));

      recordDocOutcome('VEHICLE', {
        success: true,
        maskedNumber: cleanReg,
        extractedData: saved as unknown as Record<string, unknown>,
      });

      return saved;
    },

    async processRcUpload({ frontUri, backUri }) {
      const entered = get().kycVehicle ?? undefined;
      const ocr = await kycService.rcOcr({
        frontUri,
        backUri,
        regNoHint: entered?.reg_no ?? get().kycDrafts.vehicleRegNo,
        enteredVehicle: entered,
      });
      set((s) => ({
        rcOcrResult: ocr,
        kycDrafts: { ...s.kycDrafts, rcFrontUri: frontUri, rcBackUri: backUri },
      }));
      return ocr;
    },

    updateRcOcrDraft(patch) {
      set((s) => ({
        rcOcrResult: s.rcOcrResult ? { ...s.rcOcrResult, ...patch } : null,
      }));
    },

    async runRcTally(isReupload = false) {
      const vehicle = get().kycVehicle;
      const rcOcr = get().rcOcrResult;
      if (!vehicle) throw new Error('VEHICLE_DETAILS_REQUIRED');
      if (!rcOcr) throw new Error('RC_UPLOAD_REQUIRED');

      const vahan = await kycService.vahanLookup({ regNo: vehicle.reg_no });
      const tally = await kycService.verifyRcTally({
        vehicle,
        rcOcr,
        vahan,
      });

      const updatedVehicle: KycVehicleDetails = {
        ...vehicle,
        rc_status: vahan.rc_status,
        fitness_exp: vahan.fitness_exp,
        insurance_exp: vahan.insurance_exp,
        permit_exp: vahan.permit_exp,
        puc_exp: vahan.puc_exp,
      };

      set({
        vahanResult: vahan,
        rcTallyResult: tally,
        kycVehicle: updatedVehicle,
      });

      if (tally.outcome === 'ALL_MATCH') {
        recordDocOutcome('RC', {
          success: true,
          maskedNumber: vahan.reg_no,
          providerRef: `VAHAN-${vahan.reg_no}`,
          extractedData: { vahan, tally },
          expiryDate: vahan.insurance_exp,
          isReupload,
        });
      } else if (tally.outcome === 'HARD_FAIL') {
        recordDocOutcome('RC', {
          success: false,
          maskedNumber: vahan.reg_no,
          providerRef: `VAHAN-${vahan.reg_no}`,
          extractedData: { vahan, tally },
          rejectReason: tally.summary_reason,
          isReupload,
        });
      } else {
        // MINOR_MISMATCH: mark IN_PROGRESS with detail so driver can edit entered details or re-upload RC
        set((s) => ({
          kycDocuments: s.kycDocuments.map((d) =>
            d.type === 'RC'
              ? {
                  ...d,
                  status: 'IN_PROGRESS',
                  masked_number: vahan.reg_no,
                  reject_reason: tally.summary_reason,
                }
              : d,
          ),
        }));
      }

      return { vahan, tally };
    },

    async captureAndVerifyVehiclePhoto({ angle, photoUri }) {
      const state = get();
      const expectedRegNo =
        state.kycVehicle?.reg_no || state.rcOcrResult?.reg_no || state.kycDrafts.vehicleRegNo || '';
      const expectedVehicleType = state.kycVehicle?.type ?? 'cab';

      const ocr = await kycService.plateOcr({
        angle,
        photoUri,
        expectedRegNo,
        expectedVehicleType,
      });

      const entry: VehiclePhotoEntry = {
        angle,
        uri: photoUri,
        captured_at: new Date().toISOString(),
        plate_detected: ocr.detectedPlate,
        plate_matches: ocr.plateMatches,
        vehicle_type_detected: ocr.detectedVehicleType,
        vehicle_type_matches: ocr.typeMatches,
        quality_ok: ocr.qualityOk,
        failure_reason: ocr.failureReason,
        verified: ocr.verified,
      };

      const nextPhotos = [
        ...state.vehiclePhotos.filter((p) => p.angle !== angle),
        entry,
      ];
      set({ vehiclePhotos: nextPhotos });

      const requiredAngles: VehiclePhotoAngle[] = ['front', 'back', 'left', 'right'];
      const allVerified = requiredAngles.every((a) =>
        nextPhotos.some((p) => p.angle === a && p.verified),
      );

      if (!ocr.verified) {
        recordDocOutcome('PHOTOS', {
          success: false,
          maskedNumber: `${nextPhotos.filter((p) => p.verified).length}/4 angles`,
          rejectReason: ocr.failureReason,
        });
      } else if (allVerified) {
        const driverId = state.driver?.id ?? state.kycProfile.driver_id;
        await kycService.uploadVehiclePhotos(driverId, nextPhotos);
        recordDocOutcome('PHOTOS', {
          success: true,
          maskedNumber: '4/4 angles verified',
          providerRef: `PLATE-OCR-${expectedRegNo}`,
          extractedData: { plate: expectedRegNo, count: 4 },
        });
      } else {
        set((s) => ({
          kycDocuments: s.kycDocuments.map((d) =>
            d.type === 'PHOTOS'
              ? {
                  ...d,
                  status: 'IN_PROGRESS',
                  masked_number: `${nextPhotos.filter((p) => p.verified).length}/4 angles`,
                  reject_reason: undefined,
                }
              : d,
          ),
        }));
      }

      return entry;
    },

    async submitKycApplication(declarationAccepted) {
      if (!declarationAccepted) {
        throw new Error('DECLARATION_REQUIRED');
      }
      const state = get();
      const driver = state.driver;
      const now = new Date().toISOString();

      const manual = state.kycDrafts.manualKyc;
      const correction = state.kycDocuments.find(d => d.type === 'RC' && d.status === 'RE_SUBMITTED')?.extracted_data;
      const vehicle = state.kycVehicle;
      const updatedVehicle = vehicle && correction &&
        (correction.type === 'cab' || correction.type === 'bike' || correction.type === 'auto') &&
        typeof correction.reg_no === 'string' && typeof correction.make === 'string' &&
        typeof correction.model === 'string' && typeof correction.colour === 'string'
        ? { ...vehicle, type: correction.type as KycVehicleDetails['type'], reg_no: correction.reg_no,
            make: correction.make, model: correction.model, colour: correction.colour }
        : vehicle;
      const res = await kycService.submitKyc({
        driverId: driver?.id ?? state.kycProfile.driver_id,
        driverName: manual?.fullName || driver?.name || state.kycDrafts.aadhaarName || 'Driver Partner',
        driverMobile: manual?.mobileNumber || driver?.mobile || '',
        city: driver?.city ?? 'Visakhapatnam',
        profile: {
          ...state.kycProfile,
          declaration_accepted_at: now,
        },
        documents: state.kycDocuments,
        vehicle: updatedVehicle ?? undefined,
        rcOcr: state.rcOcrResult ?? undefined,
        vahan: state.vahanResult ?? undefined,
        rcTally: state.rcTallyResult ?? undefined,
        photos: state.vehiclePhotos,
        declarationAcceptedAt: now,
      });

      set((s) => ({
        kycProfile: {
          ...s.kycProfile,
          overall_status: res.overallStatus,
          submitted_at: res.submittedAt,
          decided_at: res.decidedAt,
          decided_by: res.decidedBy,
          rejection_summary: res.reasonSummary,
          declaration_accepted_at: now,
        },
        driver: s.driver
          ? {
              ...s.driver,
              kycStatus: res.overallStatus === 'AUTO_APPROVED' ? 'APPROVED' : 'PENDING_REVIEW',
              kycRejectionReason: undefined,
            }
          : null,
      }));

      pushAudit(
        driver?.id ?? 'driver',
        res.overallStatus === 'AUTO_APPROVED' ? 'AUTO_APPROVED' : 'QUEUED_FOR_REVIEW',
        'KYC_PROFILE',
        res.reasonSummary ?? 'Submitted and auto-approved.',
      );

      return res;
    },

    async activateApprovedDriver() {
      const state = get();
      set((s) => ({
        kycProfile: {
          ...s.kycProfile,
          overall_status: 'APPROVED',
          vehicle_change_pending: false,
          decided_at: s.kycProfile.decided_at ?? new Date().toISOString(),
        },
        driver: s.driver
          ? {
              ...s.driver,
              kycStatus: 'APPROVED',
              isOnline: false,
            }
          : null,
      }));
      if (state.kycVehicle) {
        set((s) => ({
          driver: s.driver
            ? {
                ...s.driver,
                vehicle: {
                  id: s.driver.vehicle?.id ?? `veh_${Date.now()}`,
                  type: state.kycVehicle!.type,
                  registrationNumber: state.kycVehicle!.reg_no,
                  model: `${state.kycVehicle!.make} ${state.kycVehicle!.model}`,
                  color: state.kycVehicle!.colour,
                },
              }
            : null,
        }));
      }
    },

    async demoApproveKyc() {
      if(!isDemoMode() || !isMockKycProvider()) throw new Error('Demo approval unavailable');
      const state = get();
      const driverId = state.driver?.id ?? state.kycProfile.driver_id;
      const now = new Date().toISOString();
      const todayIso = now.slice(0, 10);
      const templateDocs = createInitialKycDocuments(driverId, true);
      const templateVehicle = createPreApprovedVehicle(driverId);

      const manual=state.kycDrafts.manualKyc;
      const nextDocs: KycDocumentRecord[] = manual?.submittedAt ? state.kycDocuments.map(d=>({...d,status:'VERIFIED' as const,reject_reason:undefined,verified_at:now,updated_at:now})) : KYC_STAGE_ORDER.map((type) => {
        const existing = state.kycDocuments.find((d) => d.type === type);
        const fallback = templateDocs.find((d) => d.type === type)!;
        const preserveExisting =
          existing &&
          (existing.status === 'VERIFIED'||existing.status==='RE_SUBMITTED') &&
          (!existing.expiry_date || existing.expiry_date > todayIso);

        return {
          ...fallback,
          ...(preserveExisting ? existing : {}),
          id: existing?.id ?? fallback.id,
          driver_id: driverId,
          type,
          status: 'VERIFIED',
          reject_reason: undefined,
          attempt_count: Math.max(existing?.attempt_count ?? 0, 1),
          verified_at: existing?.verified_at ?? now,
          updated_at: now,
        };
      });

      const pickValidExpiry = (current: string | undefined, fallback: string | undefined) =>
        current && current > todayIso ? current : fallback;

      const update=state.kycDocuments.find(d=>(d.type==='VEHICLE'||d.type==='PHOTOS')&&d.status==='RE_SUBMITTED'&&d.extracted_data?.year)?.extracted_data;
      const nextVehicle: KycVehicleDetails = state.kycVehicle
        ? {
            ...state.kycVehicle,
            driver_id: driverId,
            ...(update && (update.type==='bike'||update.type==='cab'||update.type==='auto') && typeof update.make==='string' && typeof update.model==='string' && typeof update.colour==='string' && typeof update.year==='number'?{type:update.type,make:update.make,model:update.model,colour:update.colour,year:update.year}:{}),
            ...(isKycFuelType(update?.fuel) ? { fuel: update.fuel } : {}),
            rc_status: 'ACTIVE',
            declaration_accepted_at: state.kycVehicle.declaration_accepted_at ?? now,
            fitness_exp: pickValidExpiry(state.kycVehicle.fitness_exp, templateVehicle.fitness_exp),
            insurance_exp: pickValidExpiry(state.kycVehicle.insurance_exp, templateVehicle.insurance_exp),
            permit_exp: pickValidExpiry(state.kycVehicle.permit_exp, templateVehicle.permit_exp),
            puc_exp: pickValidExpiry(state.kycVehicle.puc_exp, templateVehicle.puc_exp),
          }
        : templateVehicle;

      set((s) => ({
        kycDocuments: nextDocs,
        kycVehicle: nextVehicle,
        kycDrafts:manual?.submittedAt?{...s.kycDrafts,manualKyc:{...manual,status:'APPROVED'}}:s.kycDrafts,
        documents: s.documents.map((d) => ({ ...d, status: 'verified' as const, otpVerified: true })),
        kycProfile: {
          ...s.kycProfile,
          driver_id: driverId,
          overall_status: 'APPROVED',
          vehicle_change_pending: false,
          submitted_at: s.kycProfile.submitted_at ?? now,
          decided_at: now,
          decided_by: 'Quick Approval',
          rejection_summary: undefined,
          declaration_accepted_at: s.kycProfile.declaration_accepted_at ?? now,
        },
        driver: s.driver
          ? {
              ...s.driver,
              kycStatus: 'APPROVED',
              kycRejectionReason: undefined,
              vehicle: {
                id: s.driver.vehicle?.id ?? `veh_${Date.now()}`,
                type: nextVehicle.type,
                registrationNumber: nextVehicle.reg_no,
                model: `${nextVehicle.make} ${nextVehicle.model}`,
                color: nextVehicle.colour,
              },
            }
          : null,
      }));

      pushAudit(driverId, 'AUTO_APPROVED', 'KYC_PROFILE', 'Approved via quick approval.');
    },

    async markDocumentResubmitted(docType, uploadedFiles, details) {
      const driverId = get().driver?.id ?? get().kycProfile.driver_id;
      const result = await kycService.resubmitDocument(driverId, docType, { ...uploadedFiles, ...details });
      if (!result.accepted) throw new Error('Document submission declined');
      const uploadedAt = new Date().toISOString();
      if ((docType === 'VEHICLE'||docType==='PHOTOS') && uploadedFiles) {
        await saveVehicleImages(driverId, uploadedAt, {
          front: uploadedFiles.front_uri, back: uploadedFiles.back_uri, extra: uploadedFiles.extra_uri,
        }).catch(() => undefined);
      }
      set((s) => ({
        kycDocuments: recordsForReplacement(s.kycDocuments,driverId,docType).map((d) =>
          d.type === docType
            ? {
                ...d,
                ...details,
                status: 'RE_SUBMITTED',
                reject_reason: undefined,
                uploaded_files: uploadedFiles
                  ? { ...d.uploaded_files, ...uploadedFiles, uploaded_at: uploadedAt }
                  : d.uploaded_files,
                updated_at: new Date().toISOString(),
              }
            : d,
        ),
      }));
    },

    async resubmitAfterFixes() {
      const state = get();
      const decision = evaluateDecisionEngine({
        profile: state.kycProfile,
        documents: state.kycDocuments,
        vehicle: state.kycVehicle ?? undefined,
        rcTally: state.rcTallyResult ?? undefined,
        attempts: state.kycAttempts,
      });

      const submitRes = await get().submitKycApplication(true);
      return {
        ...submitRes,
        forcedManualReview: decision.overallStatus === 'UNDER_REVIEW',
      };
    },

    async runOngoingComplianceCheck(): Promise<OngoingKycEvaluation> {
      const state = get();
      const evaluation = evaluateOngoingKycCompliance({
        documents: state.kycDocuments,
        vehicle: state.kycVehicle ?? undefined,
        vehicleChangePending: state.kycProfile.vehicle_change_pending,
      });

      const today = getIndiaDayKey();
      const nextLog = { ...state.kycReminderLog };
      const newNotifs: AppNotification[] = [];

      for (const rem of evaluation.reminders) {
        const logKey = `${rem.key}_${rem.threshold}_${today}`;
        if (!nextLog[logKey]) {
          nextLog[logKey] = today;
          const title = `${rem.label} expires in ${rem.daysLeft} day${rem.daysLeft === 1 ? '' : 's'}`;
          const body = `Renew your ${rem.label} before ${rem.expiryDate} to avoid ride acceptance interruption.`;
          newNotifs.push({
            id: `notif_exp_${logKey}_${Date.now()}`,
            title,
            body,
            category: 'kyc' as const,
            read: false,
            createdAt: new Date().toISOString(),
          });
          void notificationService.notifyLocal(title, body);
        }
      }

      if (newNotifs.length > 0) {
        set((s) => ({
          kycReminderLog: nextLog,
          notifications: [...newNotifs, ...s.notifications],
        }));
      }

      if (evaluation.blocked && state.driver?.isOnline) {
        if (state.kycVehicle?.reg_no && state.driver?.id) {
          await kycService.releaseVehicleOnlineLock(state.kycVehicle.reg_no, state.driver.id);
        }
        set((s) => ({
          driver: s.driver ? { ...s.driver, isOnline: false } : null,
        }));
      }

      return evaluation;
    },

    async runVahanResync() {
      if (!isMockKycProvider()) return null;
      const state = get();
      const regNo = state.kycVehicle?.reg_no ?? state.driver?.vehicle?.registrationNumber;
      if (!regNo) return null;
      const vahan = await kycService.vahanLookup({ regNo });
      const updatedVehicle: KycVehicleDetails | null = state.kycVehicle
        ? {
            ...state.kycVehicle,
            rc_status: vahan.rc_status,
            fitness_exp: vahan.fitness_exp,
            insurance_exp: vahan.insurance_exp,
            permit_exp: vahan.permit_exp,
            puc_exp: vahan.puc_exp,
          }
        : null;

      set({ vahanResult: vahan, kycVehicle: updatedVehicle });
      pushAudit('VAHAN_SYNC', 'VAHAN_RESYNC', regNo, `RC status: ${vahan.rc_status}`);

      if (vahan.rc_status !== 'ACTIVE') {
        set((s) => ({
          kycDocuments: s.kycDocuments.map((d) =>
            d.type === 'RC'
              ? {
                  ...d,
                  status: 'FAILED',
                  reject_reason: `VAHAN re-sync flagged RC as ${vahan.rc_status}.`,
                }
              : d,
          ),
          driver: s.driver ? { ...s.driver, isOnline: false } : null,
          notifications: [
            {
              id: createUniqueId('notif_vahan'),
              title: `RC ${vahan.rc_status} alert`,
              body: `VAHAN re-sync flagged ${regNo} as ${vahan.rc_status}. Ride acceptance paused.`,
              category: 'kyc',
              read: false,
              createdAt: new Date().toISOString(),
            },
            ...s.notifications,
          ],
        }));
      }
      return vahan;
    },

    startVehicleChangeFlow() {
      const state = get();
      if (state.kycVehicle?.reg_no && state.driver?.id) {
        void kycService.releaseVehicleOnlineLock(state.kycVehicle.reg_no, state.driver.id);
      }
      set((s) => ({
        kycProfile: {
          ...s.kycProfile,
          vehicle_change_pending: true,
          overall_status: 'INCOMPLETE',
        },
        kycDocuments: s.kycDocuments.map((d) =>
          d.type === 'VEHICLE' || d.type === 'RC' || d.type === 'PHOTOS'
            ? {
                ...d,
                status: 'NOT_STARTED',
                reject_reason: undefined,
                verified_at: undefined,
                uploaded_files: undefined,
              }
            : d,
        ),
        kycDrafts: {
          ...s.kycDrafts,
          rcFrontUri: undefined,
          rcBackUri: undefined,
        },
        rcOcrResult: null,
        vahanResult: null,
        rcTallyResult: null,
        vehiclePhotos: [],
        driver: s.driver ? { ...s.driver, isOnline: false } : null,
      }));
      pushAudit(state.driver?.id ?? 'driver', 'VEHICLE_CHANGED', 'STAGE_B', 'Started vehicle change re-verification');
    },

    clearVehiclePhotos(angle) {
      set((s) => {
        const nextPhotos = angle ? s.vehiclePhotos.filter((p) => p.angle !== angle) : [];
        return {
          vehiclePhotos: nextPhotos,
          kycDocuments: s.kycDocuments.map((d) =>
            d.type === 'PHOTOS'
              ? {
                  ...d,
                  status: nextPhotos.length === 0 ? 'NOT_STARTED' : 'IN_PROGRESS',
                  masked_number:
                    nextPhotos.length === 0
                      ? undefined
                      : `${nextPhotos.filter((p) => p.verified).length}/4 angles`,
                  reject_reason: undefined,
                  verified_at: undefined,
                }
              : d,
          ),
        };
      });
    },

    simulateExpiryForTesting(field: ExpiryFieldKey, daysLeft: number) {
      const targetIso = futureIso(daysLeft);
      const isExpired = daysLeft <= 0;
      set((s) => {
        const nextDocs = s.kycDocuments.map((d) => {
          if (field === 'DL' && d.type === 'DL') {
            return {
              ...d,
              expiry_date: targetIso,
              status: isExpired ? ('EXPIRED' as KycDocumentStatus) : d.status,
              reject_reason: isExpired ? 'Driving Licence expired.' : d.reject_reason,
            };
          }
          if (field !== 'DL' && d.type === 'RC' && isExpired) {
            return {
              ...d,
              expiry_date: targetIso,
              status: 'EXPIRED' as KycDocumentStatus,
              reject_reason: `${field} expired on ${targetIso}.`,
            };
          }
          return d;
        });

        const nextVehicle = s.kycVehicle
          ? {
              ...s.kycVehicle,
              ...(field === 'FITNESS' ? { fitness_exp: targetIso } : {}),
              ...(field === 'INSURANCE' ? { insurance_exp: targetIso } : {}),
              ...(field === 'PERMIT' ? { permit_exp: targetIso } : {}),
              ...(field === 'PUC' ? { puc_exp: targetIso } : {}),
            }
          : null;

        return {
          kycDocuments: nextDocs,
          kycVehicle: nextVehicle,
          driver: isExpired && s.driver ? { ...s.driver, isOnline: false } : s.driver,
        };
      });
      pushAudit('Simulator', 'DOC_EXPIRED', field, `Simulated ${daysLeft} days left (${targetIso})`);
    },

    simulateVahanBlacklist(blacklisted: boolean) {
      set((s) => ({
        kycVehicle: s.kycVehicle
          ? { ...s.kycVehicle, rc_status: blacklisted ? 'BLACKLISTED' : 'ACTIVE' }
          : null,
        kycDocuments: s.kycDocuments.map((d) =>
          d.type === 'RC'
            ? {
                ...d,
                status: blacklisted ? 'FAILED' : 'VERIFIED',
                reject_reason: blacklisted ? 'VAHAN re-sync: RC is BLACKLISTED.' : undefined,
              }
            : d,
        ),
        driver: blacklisted && s.driver ? { ...s.driver, isOnline: false } : s.driver,
      }));
    },

    setCoDriverOnlineMock(active: boolean) {
      const regNo = get().kycVehicle?.reg_no ?? get().driver?.vehicle?.registrationNumber ?? 'AP31EF4821';
      if (active) {
        void kycService.acquireVehicleOnlineLock(regNo, 'drv_codriver_999', 'Suresh Reddy');
      } else {
        void kycService.releaseVehicleOnlineLock(regNo, 'drv_codriver_999');
      }
      set({ coDriverOnlineMock: active });
    },

    async verifySelfieLiveness({ selfieUri, simulateFailure }) {
      if (!isMockKycProvider()) throw new Error('LEGACY_KYC_DISABLED');
      const driverId = get().driver?.id ?? get().kycProfile.driver_id;
      const result = await livenessProvider.verifySelfieLiveness({
        driverId,
        selfieUri,
        challenge: 'blink_and_smile',
        simulateFailure,
      });
      if (result.verified) {
        await get().uploadSelfie(selfieUri);
        get().saveKycDraft({
          selfieLivenessVerified: true,
          selfieLivenessRef: result.providerRef,
          selfieLivenessReason: undefined,
        });
        pushAudit(driverId, 'DOC_VERIFIED', 'SELFIE_LIVENESS', `Liveness passed (${result.providerRef})`);
      } else {
        get().saveKycDraft({
          selfieLivenessVerified: false,
          selfieLivenessRef: result.providerRef,
          selfieLivenessReason: result.failureReason,
        });
        pushAudit(driverId, 'DOC_FAILED', 'SELFIE_LIVENESS', result.failureReason);
      }
      return result;
    },
  };
};
