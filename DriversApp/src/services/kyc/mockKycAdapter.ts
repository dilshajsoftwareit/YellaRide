import {
  KycDocumentRecord,
  KycVehicleDetails,
} from '../../types';
import {
  daysUntilExpiry,
  evaluateDecisionEngine,
} from '../../utils/kycStateMachine';
import { getIndiaDayKey } from '../../utils/istDate';
import {
  isValidAadhaar,
  isValidDlNumber,
  isValidDob,
  isValidPan,
  maskAadhaarNumber,
  maskDlNumber,
  maskPanNumber,
  normalizeVehicleReg,
} from '../../utils/validators';
import {
  KycProviderAdapter,
  KycSubmitInput,
  ManualIdentityUploadInput,
  VehicleOnlineLockResult,
} from './types';

function mockDelay(ms = 140): Promise<void> {
  if (process.env.NODE_ENV === 'test') return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function futureIsoDate(daysAhead: number): string {
  return getIndiaDayKey(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

export function createMockKycAdapter(): KycProviderAdapter {
  const vehicleOnlineLocks = new Map<string, { driverId: string; driverName: string }>();
  const statusStore = new Map<string, { profile: KycSubmitInput['profile']; documents: KycDocumentRecord[]; vehicle?: KycVehicleDetails }>();

  return {
    providerId: 'mock',
    mode: 'mock',

    async submitManualIdentityDocs(input: ManualIdentityUploadInput) {
      await mockDelay(180);
      const cleanName = input.name.trim();
      const cleanDob = input.dob.trim();
      const cleanAadhaar = input.aadhaarNumber.replace(/\D/g, '');
      const cleanPan = input.panNumber.trim().toUpperCase();
      const cleanDl = input.dlNumber.trim().toUpperCase().replace(/[\s-]/g, '');
      const maskedAadhaar = maskAadhaarNumber(cleanAadhaar || '000000000000');
      const maskedPan = maskPanNumber(cleanPan || 'AAAAA0000A');
      const maskedDl = maskDlNumber(cleanDl || 'TS0000000000');

      if (!input.consent) {
        return {
          submitted: false,
          providerRef: 'MANUAL-NO-CONSENT',
          maskedAadhaar,
          maskedPan,
          maskedDl,
          failureReason: 'Please accept consent before submitting documents for manual review.',
        };
      }
      if (cleanName.length < 2) {
        return {
          submitted: false,
          providerRef: 'MANUAL-BAD-NAME',
          maskedAadhaar,
          maskedPan,
          maskedDl,
          failureReason: 'Enter full legal name as printed on your ID documents.',
        };
      }
      if (!isValidDob(cleanDob)) {
        return {
          submitted: false,
          providerRef: 'MANUAL-BAD-DOB',
          maskedAadhaar,
          maskedPan,
          maskedDl,
          failureReason: 'Enter a valid Date of Birth (YYYY-MM-DD or DD/MM/YYYY).',
        };
      }
      if (!isValidAadhaar(cleanAadhaar)) {
        return {
          submitted: false,
          providerRef: 'MANUAL-BAD-AADHAAR',
          maskedAadhaar,
          maskedPan,
          maskedDl,
          failureReason: 'Enter a valid 12-digit Aadhaar number.',
        };
      }
      if (!isValidPan(cleanPan)) {
        return {
          submitted: false,
          providerRef: 'MANUAL-BAD-PAN',
          maskedAadhaar,
          maskedPan,
          maskedDl,
          failureReason: 'Enter a valid 10-character PAN number.',
        };
      }
      if (!isValidDlNumber(cleanDl)) {
        return {
          submitted: false,
          providerRef: 'MANUAL-BAD-DL',
          maskedAadhaar,
          maskedPan,
          maskedDl,
          failureReason: 'Enter a valid Driving Licence number.',
        };
      }
      const uris = [
        input.aadhaarFrontUri,
        input.aadhaarBackUri,
        input.panFrontUri,
        input.dlFrontUri,
        input.dlBackUri,
      ];
      if (uris.some((u) => !u || !u.trim())) {
        return {
          submitted: false,
          providerRef: 'MANUAL-MISSING-FILES',
          maskedAadhaar,
          maskedPan,
          maskedDl,
          failureReason:
            'Upload Aadhaar (front & back), PAN (front), and Driving Licence (front & back) photos.',
        };
      }
      if (uris.some((u) => /blur|dark|corrupt/i.test(u))) {
        return {
          submitted: false,
          providerRef: 'MANUAL-BAD-QUALITY',
          maskedAadhaar,
          maskedPan,
          maskedDl,
          failureReason:
            'One or more uploaded document photos look blurry or unreadable. Please retake.',
        };
      }

      const ref = `MANUAL-UPLOAD-${Date.now().toString().slice(-6)}`;
      const expiryDate = futureIsoDate(760);
      const allowedClasses = cleanDl.includes('BIKE')
        ? ['MCWG']
        : cleanDl.includes('AUTO')
          ? ['3W']
          : ['LMV', 'MCWG'];

      return {
        submitted: true,
        providerRef: ref,
        maskedAadhaar,
        maskedPan,
        maskedDl,
        aadhaarData: {
          name: cleanName,
          dob: cleanDob,
          gender: 'Not specified',
          masked_aadhaar: maskedAadhaar,
          address_summary: input.addressSummary?.trim() || 'Submitted via manual document upload',
          source: 'MANUAL_UPLOAD',
          front_uri: input.aadhaarFrontUri,
          back_uri: input.aadhaarBackUri,
        },
        panData: {
          pan_status: 'VALID',
          registered_name: cleanName,
          dob: cleanDob,
          masked_pan: maskedPan,
          name_match: true,
          match_score: 100,
          source: 'MANUAL_UPLOAD',
          front_uri: input.panFrontUri,
        },
        dlData: {
          dl_number_masked: maskedDl,
          holder_name: cleanName,
          dob: cleanDob,
          issuing_rto: `${cleanDl.slice(0, 4)} RTA Office`,
          expiry_date: expiryDate,
          allowed_classes: allowedClasses,
          validity_status: 'VALID',
          days_to_expiry: daysUntilExpiry(expiryDate),
          name_match: true,
          match_score: 100,
          source: 'MANUAL_UPLOAD',
          front_uri: input.dlFrontUri,
          back_uri: input.dlBackUri,
        },
      };
    },

    async submitVehicleDetails(vehicle) {
      await mockDelay(80);
      return { ...vehicle };
    },

    async uploadVehiclePhotos(_driverId, photos) {
      await mockDelay(120);
      return { verified: photos.length === 4 && photos.every((p) => p.verified) };
    },

    async submitKyc(input: KycSubmitInput) {
      await mockDelay(160);
      const decision = evaluateDecisionEngine({
        profile: input.profile,
        documents: input.documents,
        vehicle: input.vehicle,
        attempts: [],
      });
      const now = new Date().toISOString();
      const nextProfile: KycSubmitInput['profile'] = {
        ...input.profile,
        overall_status: decision.overallStatus,
        submitted_at: now,
        decided_at: undefined,
        decided_by: undefined,
        rejection_summary: decision.reasonSummary,
        declaration_accepted_at: input.declarationAcceptedAt,
      };

      statusStore.set(input.driverId, {
        profile: nextProfile,
        documents: input.documents.map((d) => ({ ...d })),
        vehicle: input.vehicle ? { ...input.vehicle } : undefined,
      });

      return {
        overallStatus: decision.overallStatus,
        submittedAt: now,
        decidedAt: nextProfile.decided_at,
        decidedBy: nextProfile.decided_by,
        reasonSummary: decision.reasonSummary,
        riskFlags: decision.riskFlags,
      };
    },

    async getKycStatus(driverId) {
      await mockDelay(80);
      const found = statusStore.get(driverId);
      if (found) return found;
      return {
        profile: { driver_id: driverId, overall_status: 'INCOMPLETE' },
        documents: [],
      };
    },

    async resubmitDocument(driverId, documentType) {
      await mockDelay(120);
      const found = statusStore.get(driverId);
      if (found) {
        found.documents = found.documents.map((doc) =>
          doc.type === documentType
            ? { ...doc, status: 'RE_SUBMITTED', reject_reason: undefined, updated_at: new Date().toISOString() }
            : doc,
        );
        found.profile.overall_status = 'UNDER_REVIEW';
      }
      return { accepted: true, overallStatus: 'UNDER_REVIEW' };
    },

    async acquireVehicleOnlineLock(regNo, driverId, driverName): Promise<VehicleOnlineLockResult> {
      const clean = normalizeVehicleReg(regNo);
      const current = vehicleOnlineLocks.get(clean);
      if (current && current.driverId !== driverId) {
        return {
          ok: false,
          activeDriverId: current.driverId,
          activeDriverName: current.driverName,
          reason: `Vehicle ${clean} is currently online with ${current.driverName}. Only one driver can be online per vehicle at a time.`,
        };
      }
      vehicleOnlineLocks.set(clean, { driverId, driverName });
      return { ok: true };
    },

    async releaseVehicleOnlineLock(regNo, driverId) {
      const clean = normalizeVehicleReg(regNo);
      const current = vehicleOnlineLocks.get(clean);
      if (current && current.driverId === driverId) {
        vehicleOnlineLocks.delete(clean);
      }
    },

    async checkVehicleOnlineLock(regNo, driverId): Promise<VehicleOnlineLockResult> {
      const clean = normalizeVehicleReg(regNo);
      const current = vehicleOnlineLocks.get(clean);
      if (current && current.driverId !== driverId) {
        return {
          ok: false,
          activeDriverId: current.driverId,
          activeDriverName: current.driverName,
          reason: `Vehicle ${clean} is currently active with ${current.driverName}.`,
        };
      }
      return { ok: true };
    },
  };
}
