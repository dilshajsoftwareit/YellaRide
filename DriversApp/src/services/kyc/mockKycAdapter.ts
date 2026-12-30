import {
  KycDocumentRecord,
  KycDocumentType,
  KycFuelType,
  KycVehicleDetails,
  VahanRecord,
  VehicleType,
} from '../../types';
import {
  computeRcTally,
  daysUntilExpiry,
  evaluateDecisionEngine,
  fuzzyNameMatch,
} from '../../utils/kycStateMachine';
import { getIndiaDayKey } from '../../utils/istDate';
import {
  isValidAadhaar,
  isValidDlNumber,
  isValidDob,
  isValidPan,
  isValidVehicleReg,
  maskAadhaarNumber,
  maskDlNumber,
  maskPanNumber,
  normalizeVehicleReg,
} from '../../utils/validators';
import {
  AadhaarInitInput,
  AadhaarVerifyOtpInput,
  DigiLockerBundleInput,
  DigiLockerBundleResult,
  DigiLockerBundleScenario,
  DigiLockerCallbackInput,
  DigiLockerStartInput,
  DlVerifyInput,
  KycProviderAdapter,
  KycSubmitInput,
  ManualIdentityUploadInput,
  PanVerifyInput,
  PlateOcrInput,
  RcOcrInput,
  VehicleOnlineLockResult,
} from './types';

export const MOCK_AADHAAR_OTP = '123456';

/** Single scenario constant driving all DigiLocker edge/error states for static QA testing. */
export const MOCK_DIGILOCKER_SCENARIO: DigiLockerBundleScenario = 'valid';

function mockDelay(ms = 140): Promise<void> {
  if (process.env.NODE_ENV === 'test') return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function futureIsoDate(daysAhead: number): string {
  return getIndiaDayKey(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

interface PendingOtpSession {
  requestId: string;
  maskedAadhaar: string;
  enteredName: string;
  wrongAttempts: number;
  lockedUntilMs?: number;
}

const DEFAULT_VAHAN_RECORDS: Record<string, Omit<VahanRecord, 'synced_at'>> = {
  AP31EF4821: {
    reg_no: 'AP31EF4821',
    make: 'Maruti Suzuki',
    model: 'Dzire Tour S',
    fuel: 'Petrol',
    year: 2022,
    vehicle_class: 'LMV-CAB',
    chassis_partial: 'MA3E••••4821',
    engine_partial: 'K12M••••9102',
    rc_status: 'ACTIVE',
    owner_name: 'Ramesh Kumar',
    fitness_exp: futureIsoDate(540),
    insurance_exp: futureIsoDate(210),
    permit_exp: futureIsoDate(380),
    puc_exp: futureIsoDate(110),
  },
  KA01AB1234: {
    reg_no: 'KA01AB1234',
    make: 'Maruti Suzuki',
    model: 'Dzire Tour S',
    fuel: 'CNG',
    year: 2023,
    vehicle_class: 'LMV-CAB',
    chassis_partial: 'MA3F••••1234',
    engine_partial: 'K12N••••4410',
    rc_status: 'ACTIVE',
    owner_name: 'Suresh Reddy Fleet', // Borrowed vehicle test case (owner != driver)
    fitness_exp: futureIsoDate(480),
    insurance_exp: futureIsoDate(180),
    permit_exp: futureIsoDate(320),
    puc_exp: futureIsoDate(95),
  },
  AP31BK2024: {
    reg_no: 'AP31BK2024',
    make: 'Honda',
    model: 'Activa 6G',
    fuel: 'Petrol',
    year: 2024,
    vehicle_class: '2W-MCWG',
    chassis_partial: 'ME4J••••2024',
    engine_partial: 'JF91••••7731',
    rc_status: 'ACTIVE',
    owner_name: 'Ramesh Kumar',
    fitness_exp: futureIsoDate(900),
    insurance_exp: futureIsoDate(280),
    permit_exp: futureIsoDate(900),
    puc_exp: futureIsoDate(150),
  },
  AP31AU3311: {
    reg_no: 'AP31AU3311',
    make: 'Bajaj',
    model: 'RE Compact',
    fuel: 'CNG',
    year: 2021,
    vehicle_class: '3W-AUTO',
    chassis_partial: 'MD2A••••3311',
    engine_partial: 'AZYW••••5501',
    rc_status: 'ACTIVE',
    owner_name: 'Lakshmi Auto Leasing',
    fitness_exp: futureIsoDate(300),
    insurance_exp: futureIsoDate(140),
    permit_exp: futureIsoDate(260),
    puc_exp: futureIsoDate(60),
  },
  AP31MM1111: {
    reg_no: 'AP31MM1111',
    make: 'Maruti Suzuki',
    model: 'WagonR LXi',
    fuel: 'CNG',
    year: 2021,
    vehicle_class: 'LMV-CAB',
    chassis_partial: 'MA3E••••1111',
    engine_partial: 'K10B••••1189',
    rc_status: 'ACTIVE',
    owner_name: 'Ramesh Kumar',
    fitness_exp: futureIsoDate(420),
    insurance_exp: futureIsoDate(190),
    permit_exp: futureIsoDate(300),
    puc_exp: futureIsoDate(90),
  },
  AP31BL0000: {
    reg_no: 'AP31BL0000',
    make: 'Hyundai',
    model: 'Aura S',
    fuel: 'CNG',
    year: 2020,
    vehicle_class: 'LMV-CAB',
    chassis_partial: 'MALB••••0000',
    engine_partial: 'G4LA••••0091',
    rc_status: 'BLACKLISTED',
    owner_name: 'Unknown Fleet',
    fitness_exp: futureIsoDate(120),
    insurance_exp: futureIsoDate(90),
    permit_exp: futureIsoDate(120),
    puc_exp: futureIsoDate(45),
  },
  AP31EI0000: {
    reg_no: 'AP31EI0000',
    make: 'Tata',
    model: 'Tigor Xpres-T',
    fuel: 'Electric',
    year: 2022,
    vehicle_class: 'LMV-CAB',
    chassis_partial: 'MAT6••••0000',
    engine_partial: 'EV99••••4421',
    rc_status: 'ACTIVE',
    owner_name: 'Ramesh Kumar',
    fitness_exp: futureIsoDate(-12),
    insurance_exp: futureIsoDate(-20),
    permit_exp: futureIsoDate(120),
    puc_exp: futureIsoDate(120),
  },
};

function inferClassForType(type?: VehicleType): string {
  if (type === 'bike') return '2W-MCWG';
  if (type === 'auto') return '3W-AUTO';
  return 'LMV-CAB';
}

export function createMockKycAdapter(): KycProviderAdapter {
  const otpSessions = new Map<string, PendingOtpSession>();
  const dlSessions = new Map<string, { docType: KycDocumentType; driverId: string }>();
  const vehicleOnlineLocks = new Map<string, { driverId: string; driverName: string }>();
  const statusStore = new Map<string, { profile: KycSubmitInput['profile']; documents: KycDocumentRecord[]; vehicle?: KycVehicleDetails }>();

  return {
    providerId: 'mock',
    mode: 'mock',

    async aadhaarInit(input: AadhaarInitInput) {
      await mockDelay(140);
      if (!input.consent) {
        throw new Error('AADHAAR_CONSENT_REQUIRED');
      }
      if (/network\s*error|service\s*error|timeout/i.test(input.name)) {
        throw new Error('AADHAAR_PROVIDER_TIMEOUT');
      }
      const digits = input.aadhaarNumber.replace(/\D/g, '');
      if (!isValidAadhaar(digits)) {
        throw new Error('INVALID_AADHAAR_CHECKSUM');
      }
      const requestId = `aad_req_${Date.now()}`;
      const maskedAadhaar = maskAadhaarNumber(digits);
      otpSessions.set(requestId, {
        requestId,
        maskedAadhaar,
        enteredName: input.name.trim(),
        wrongAttempts: 0,
      });
      return {
        requestId,
        maskedAadhaar,
        maskedMobile: '••••••3210',
        resendAfterSec: 30,
        providerRef: `UIDAI-INIT-${requestId.slice(-6)}`,
      };
    },

    async aadhaarVerifyOtp(input: AadhaarVerifyOtpInput) {
      await mockDelay(160);
      const session = otpSessions.get(input.requestId);
      if (!session) {
        return {
          verified: false,
          nameMatch: false,
          matchScore: 0,
          providerRef: 'UIDAI-ERR-EXPIRED',
          maskedAadhaar: 'XXXX XXXX XXXX',
          failureReason: 'OTP session expired. Please request a new OTP.',
        };
      }

      if (session.lockedUntilMs && Date.now() < session.lockedUntilMs) {
        return {
          verified: false,
          nameMatch: false,
          matchScore: 0,
          providerRef: 'UIDAI-LOCKED',
          maskedAadhaar: session.maskedAadhaar,
          failureReason: 'Too many wrong OTP attempts. Temporary lock active; try again shortly or use DigiLocker.',
          attemptsRemaining: 0,
          lockedUntil: new Date(session.lockedUntilMs).toISOString(),
        };
      }

      if (/network\s*error|service\s*error/i.test(input.enteredName)) {
        throw new Error('AADHAAR_PROVIDER_TIMEOUT');
      }

      if (input.otp.trim() !== MOCK_AADHAAR_OTP) {
        session.wrongAttempts += 1;
        const remaining = Math.max(0, 3 - session.wrongAttempts);
        if (session.wrongAttempts >= 3) {
          session.lockedUntilMs = Date.now() + 60 * 1000;
          return {
            verified: false,
            nameMatch: false,
            matchScore: 0,
            providerRef: 'UIDAI-LOCKED',
            maskedAadhaar: session.maskedAadhaar,
            failureReason: 'Wrong OTP entered 3 times. Locked for 60 seconds.',
            attemptsRemaining: 0,
            lockedUntil: new Date(session.lockedUntilMs).toISOString(),
          };
        }
        return {
          verified: false,
          nameMatch: false,
          matchScore: 0,
          providerRef: 'UIDAI-OTP-INVALID',
          maskedAadhaar: session.maskedAadhaar,
          failureReason: `Wrong OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining. (Demo OTP: ${MOCK_AADHAAR_OTP})`,
          attemptsRemaining: remaining,
        };
      }

      const enteredName = input.enteredName.trim() || session.enteredName;
      const isMismatchCase = /mismatch|wrong\s*name|fake/i.test(enteredName);
      const recordName = isMismatchCase ? 'Suresh Chandra Verma' : enteredName;
      const match = fuzzyNameMatch(enteredName, recordName);

      if (!match.matched) {
        return {
          verified: false,
          nameMatch: false,
          matchScore: match.score,
          providerRef: `UIDAI-MISMATCH-${Date.now().toString().slice(-6)}`,
          maskedAadhaar: session.maskedAadhaar,
          failureReason: `Name on Aadhaar ("${recordName}") does not match entered name ("${enteredName}").`,
        };
      }

      return {
        verified: true,
        nameMatch: true,
        matchScore: match.score,
        providerRef: `UIDAI-VER-${Date.now().toString().slice(-6)}`,
        maskedAadhaar: session.maskedAadhaar,
        profile: {
          name: recordName,
          dob: '1993-05-14',
          gender: 'Male',
          masked_aadhaar: session.maskedAadhaar,
          address_summary: 'MVP Colony, Visakhapatnam, Andhra Pradesh - 530017',
          source: 'OTP',
        },
      };
    },

    async panVerify(input: PanVerifyInput) {
      await mockDelay(140);
      const cleanPan = input.panNumber.trim().toUpperCase();
      if (!isValidPan(cleanPan)) {
        return {
          valid: false,
          providerRef: 'NSDL-INVALID-FMT',
          maskedPan: maskPanNumber(cleanPan),
          failureReason: 'Invalid PAN format. Expected 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F).',
        };
      }
      if (!isValidDob(input.dob)) {
        return {
          valid: false,
          providerRef: 'NSDL-INVALID-DOB',
          maskedPan: maskPanNumber(cleanPan),
          failureReason: 'Enter a valid Date of Birth (DD/MM/YYYY or YYYY-MM-DD).',
        };
      }
      if (cleanPan === 'INVAL0000X' || cleanPan === 'FAILP1234F') {
        return {
          valid: false,
          providerRef: `NSDL-INV-${Date.now().toString().slice(-5)}`,
          maskedPan: maskPanNumber(cleanPan),
          data: {
            pan_status: 'INVALID',
            registered_name: input.name.trim(),
            dob: input.dob.trim(),
            masked_pan: maskPanNumber(cleanPan),
            name_match: false,
            match_score: 0,
            source: 'MANUAL',
          },
          failureReason: 'PAN is inactive or invalid in Income Tax records.',
        };
      }

      const registeredName =
        cleanPan === 'MISMT1234F' || /mismatch|wrong/i.test(input.name)
          ? 'Arjun Deshmukh'
          : input.name.trim();
      const aadhaarRefName = input.aadhaarName?.trim() || input.name.trim();
      const match = fuzzyNameMatch(registeredName, aadhaarRefName);

      if (!match.matched) {
        return {
          valid: false,
          providerRef: `NSDL-MIS-${Date.now().toString().slice(-5)}`,
          maskedPan: maskPanNumber(cleanPan),
          data: {
            pan_status: 'VALID',
            registered_name: registeredName,
            dob: input.dob.trim(),
            masked_pan: maskPanNumber(cleanPan),
            name_match: false,
            match_score: match.score,
            source: 'MANUAL',
          },
          failureReason: `PAN name ("${registeredName}") does not match verified Aadhaar name ("${aadhaarRefName}").`,
        };
      }

      return {
        valid: true,
        providerRef: `NSDL-VER-${Date.now().toString().slice(-6)}`,
        maskedPan: maskPanNumber(cleanPan),
        data: {
          pan_status: 'VALID',
          registered_name: registeredName,
          dob: input.dob.trim(),
          masked_pan: maskPanNumber(cleanPan),
          name_match: true,
          match_score: match.score,
          source: 'MANUAL',
        },
      };
    },

    async dlVerify(input: DlVerifyInput) {
      await mockDelay(150);
      const cleanDl = input.dlNumber.trim().toUpperCase().replace(/[\s-]/g, '');
      if (!isValidDlNumber(cleanDl)) {
        return {
          valid: false,
          providerRef: 'SARATHI-INVALID-FMT',
          maskedDl: maskDlNumber(cleanDl),
          failureReason: 'Invalid Driving Licence format. Include 2-letter state, 2-digit RTO code, and number.',
        };
      }
      if (!isValidDob(input.dob)) {
        return {
          valid: false,
          providerRef: 'SARATHI-INVALID-DOB',
          maskedDl: maskDlNumber(cleanDl),
          failureReason: 'Enter a valid Date of Birth matching your licence.',
        };
      }

      let expiryDate = futureIsoDate(760);
      if (cleanDl.includes('EXP') || cleanDl === 'AP31EXP20180001') {
        expiryDate = futureIsoDate(-45);
      } else if (cleanDl.includes('SOON') || cleanDl === 'AP31SOON2020001') {
        expiryDate = futureIsoDate(18);
      }

      const days = daysUntilExpiry(expiryDate);
      const isExpired = days <= 0;
      const expiringSoon = days > 0 && days <= 30;

      let allowedClasses = ['LMV', 'MCWG'];
      if (cleanDl.includes('BIKE')) allowedClasses = ['MCWG'];
      else if (cleanDl.includes('AUTO')) allowedClasses = ['3W'];
      else if (cleanDl.includes('CAB')) allowedClasses = ['LMV'];

      const holderName =
        cleanDl.includes('MIS') || /mismatch|wrong/i.test(input.name)
          ? 'Karan Malhotra'
          : input.name.trim();
      const aadhaarRefName = input.aadhaarName?.trim() || input.name.trim();
      const match = fuzzyNameMatch(holderName, aadhaarRefName);

      const data = {
        dl_number_masked: maskDlNumber(cleanDl),
        holder_name: holderName,
        dob: input.dob.trim(),
        issuing_rto: `${cleanDl.slice(0, 4)} RTA Office`,
        issue_date: '2019-08-14',
        expiry_date: expiryDate,
        allowed_classes: allowedClasses,
        validity_status: isExpired
          ? ('EXPIRED' as const)
          : expiringSoon
            ? ('EXPIRING_SOON' as const)
            : ('VALID' as const),
        days_to_expiry: days,
        name_match: match.matched,
        match_score: match.score,
        source: 'MANUAL' as const,
      };

      if (isExpired) {
        return {
          valid: false,
          providerRef: `SARATHI-EXP-${Date.now().toString().slice(-6)}`,
          maskedDl: maskDlNumber(cleanDl),
          data,
          failureReason: `Driving Licence expired on ${expiryDate}. Renew your DL before verification.`,
        };
      }

      if (!match.matched) {
        return {
          valid: false,
          providerRef: `SARATHI-MIS-${Date.now().toString().slice(-6)}`,
          maskedDl: maskDlNumber(cleanDl),
          data,
          failureReason: `DL holder name ("${holderName}") does not match Aadhaar name ("${aadhaarRefName}").`,
        };
      }

      return {
        valid: true,
        providerRef: `SARATHI-VER-${Date.now().toString().slice(-6)}`,
        maskedDl: maskDlNumber(cleanDl),
        data,
      };
    },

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

    async digilockerStart(input: DigiLockerStartInput) {
      await mockDelay(120);
      const sessionId = `dl_${input.docType.toLowerCase()}_${Date.now()}`;
      dlSessions.set(sessionId, { docType: input.docType, driverId: input.driverId });
      const scopeMap: Record<KycDocumentType, string[]> = {
        AADHAAR: ['uidai.eaadhaar.read', 'profile.basic'],
        PAN: ['incometax.pan.read'],
        DL: ['morth.dl.read'],
        RC: ['morth.rc.read'],
        VEHICLE: ['morth.rc.read'],
        PHOTOS: [], FITNESS: [], INSURANCE: [], PUC: [], PERMIT: [],
      };
      return {
        sessionId,
        authUrl: `https://api.digitallocker.gov.in/public/oauth2/1/authorize?session=${sessionId}`,
        consentScope: scopeMap[input.docType],
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      };
    },

    async digilockerCallback(input: DigiLockerCallbackInput) {
      await mockDelay(180);
      if (!input.approved) {
        return {
          verified: false,
          docType: input.docType,
          providerRef: 'DL-USER-DENIED',
          failureReason: 'DigiLocker consent was cancelled by user.',
        };
      }

      const scenario = input.mockScenario ?? 'valid';
      const refName = input.aadhaarName?.trim() || 'Ramesh Kumar';
      const ref = `DIGILOCKER-${input.docType}-${Date.now().toString().slice(-6)}`;

      if (input.docType === 'AADHAAR') {
        const pulledName = scenario === 'name_mismatch' ? 'Suresh Chandra Verma' : refName;
        return {
          verified: scenario !== 'name_mismatch',
          docType: 'AADHAAR',
          providerRef: ref,
          maskedNumber: 'XXXX XXXX 3243',
          aadhaarData: {
            name: pulledName,
            dob: '1993-05-14',
            gender: 'Male',
            masked_aadhaar: 'XXXX XXXX 3243',
            address_summary: 'MVP Colony, Visakhapatnam, Andhra Pradesh - 530017',
            source: 'DIGILOCKER',
          },
          failureReason:
            scenario === 'name_mismatch'
              ? 'DigiLocker Aadhaar name does not match entered details.'
              : undefined,
        };
      }

      if (input.docType === 'PAN') {
        const regName = scenario === 'name_mismatch' ? 'Arjun Deshmukh' : refName;
        const match = fuzzyNameMatch(regName, refName);
        return {
          verified: match.matched,
          docType: 'PAN',
          providerRef: ref,
          maskedNumber: '•••••1234F',
          panData: {
            pan_status: 'VALID',
            registered_name: regName,
            dob: '1993-05-14',
            masked_pan: '•••••1234F',
            name_match: match.matched,
            match_score: match.score,
            source: 'DIGILOCKER',
          },
          failureReason: match.matched
            ? undefined
            : `PAN name ("${regName}") does not match Aadhaar ("${refName}").`,
        };
      }

      if (input.docType === 'DL') {
        const isExpired = scenario === 'expired';
        const expiryDate = isExpired ? futureIsoDate(-30) : futureIsoDate(760);
        const days = daysUntilExpiry(expiryDate);
        const holderName = scenario === 'name_mismatch' ? 'Karan Malhotra' : refName;
        const match = fuzzyNameMatch(holderName, refName);
        return {
          verified: !isExpired && match.matched,
          docType: 'DL',
          providerRef: ref,
          maskedNumber: 'AP31••••1822',
          dlData: {
            dl_number_masked: 'AP31••••1822',
            holder_name: holderName,
            dob: '1993-05-14',
            issuing_rto: 'AP31 RTA Visakhapatnam',
            issue_date: '2019-08-14',
            expiry_date: expiryDate,
            allowed_classes: ['LMV', 'MCWG'],
            validity_status: isExpired ? 'EXPIRED' : 'VALID',
            days_to_expiry: days,
            name_match: match.matched,
            match_score: match.score,
            source: 'DIGILOCKER',
          },
          failureReason: isExpired
            ? `DigiLocker DL expired on ${expiryDate}.`
            : !match.matched
              ? 'DL name mismatch against Aadhaar.'
              : undefined,
        };
      }

      // RC via DigiLocker
      const reg = scenario === 'blacklisted' ? 'AP31BL0000' : 'AP31EF4821';
      const vahan = await this.vahanLookup({ regNo: reg });
      return {
        verified: vahan.rc_status === 'ACTIVE',
        docType: 'RC',
        providerRef: ref,
        maskedNumber: vahan.reg_no,
        rcData: {
          front_uri: 'digilocker://rc-e-certificate.pdf',
          source: 'DIGILOCKER',
          quality_ok: true,
          quality_issues: [],
          reg_no: vahan.reg_no,
          make: vahan.make,
          model: vahan.model,
          fuel: vahan.fuel,
          year: vahan.year,
          vehicle_class: vahan.vehicle_class,
          chassis_partial: vahan.chassis_partial,
          engine_partial: vahan.engine_partial,
          rc_status: vahan.rc_status,
          owner_name: vahan.owner_name,
          fitness_exp: vahan.fitness_exp,
          insurance_exp: vahan.insurance_exp,
          permit_exp: vahan.permit_exp,
          puc_exp: vahan.puc_exp,
        },
        failureReason:
          vahan.rc_status !== 'ACTIVE' ? `RC status is ${vahan.rc_status}` : undefined,
      };
    },

    async digilockerFetchBundle(input: DigiLockerBundleInput): Promise<DigiLockerBundleResult> {
      // SECURITY: Production must perform the DigiLocker OAuth token exchange and document pull
      // strictly server-side via an authorized API Setu / KYC provider, keeping client secrets out of this app.
      await mockDelay(180);
      const scenario = input.mockScenario ?? MOCK_DIGILOCKER_SCENARIO;
      const ref = `DLOCKER-BUNDLE-${Date.now().toString().slice(-6)}`;
      const last4 = (input.maskedIdentifier ?? '7419').replace(/\D/g, '').slice(-4) || '7419';
      const maskedAadhaar = `XXXX XXXX ${last4}`;
      const holderName = (input.driverName || 'Ramesh Kumar').trim();
      const dob = '1993-05-14';

      if (!input.approved || scenario === 'auth_failed') {
        return {
          verified: false,
          providerRef: ref,
          nameAndDobMatch: false,
          errorCode: 'AUTH_FAILED',
          failureReason:
            'DigiLocker authorization failed or was cancelled. Please re-authorize and approve consent.',
        };
      }

      if (scenario === 'doc_not_found') {
        return {
          verified: false,
          providerRef: ref,
          nameAndDobMatch: false,
          missingDocs: ['DL'],
          errorCode: 'DOC_NOT_FOUND',
          failureReason:
            'Driving Licence was not found in your DigiLocker Issued Documents. Pull it inside DigiLocker and retry.',
        };
      }

      const aadhaarData = {
        name: holderName,
        dob,
        gender: 'Male',
        masked_aadhaar: maskedAadhaar,
        address_summary: 'MVP Colony, Visakhapatnam - 530017',
        source: 'DIGILOCKER' as const,
      };

      const mismatched = scenario === 'name_dob_mismatch';
      const panName = mismatched ? 'Rakesh Verma' : holderName;
      const panDob = mismatched ? '1991-11-02' : dob;
      const panData = {
        pan_status: 'VALID' as const,
        registered_name: panName,
        dob: panDob,
        masked_pan: '•••••1234F',
        name_match: !mismatched,
        match_score: mismatched ? 38 : 100,
        source: 'DIGILOCKER' as const,
      };

      const isExpiredDl = scenario === 'expired_dl';
      const dlExpiry = isExpiredDl ? futureIsoDate(-45) : futureIsoDate(760);
      const dlData = {
        dl_number_masked: 'AP31••••1822',
        holder_name: holderName,
        dob,
        issuing_rto: 'AP31 RTA Visakhapatnam',
        issue_date: '2019-08-14',
        expiry_date: dlExpiry,
        allowed_classes: ['LMV', 'MCWG'],
        validity_status: (isExpiredDl ? 'EXPIRED' : 'VALID') as 'EXPIRED' | 'VALID',
        days_to_expiry: daysUntilExpiry(dlExpiry),
        name_match: !mismatched,
        match_score: mismatched ? 38 : 100,
        source: 'DIGILOCKER' as const,
      };

      if (mismatched) {
        return {
          verified: false,
          providerRef: ref,
          aadhaarData,
          panData,
          dlData,
          nameAndDobMatch: false,
          errorCode: 'NAME_DOB_MISMATCH',
          failureReason:
            `PAN name/DOB (${panName}, ${panDob}) does not match Aadhaar (${holderName}, ${dob}). Sync updated DigiLocker issuer records and retry.`,
        };
      }

      if (isExpiredDl) {
        return {
          verified: false,
          providerRef: ref,
          aadhaarData,
          panData,
          dlData,
          nameAndDobMatch: true,
          errorCode: 'EXPIRED_DL',
          failureReason:
            `Your Driving Licence expired on ${dlExpiry}. Renew your DL in Parivahan / DigiLocker and retry.`,
        };
      }

      return {
        verified: true,
        providerRef: ref,
        aadhaarData,
        panData,
        dlData,
        nameAndDobMatch: true,
      };
    },

    async vahanLookup({ regNo }) {
      await mockDelay(140);
      const clean = normalizeVehicleReg(regNo);
      if (!isValidVehicleReg(clean)) {
        throw new Error('INVALID_REG_NO');
      }
      if (/NETWORK|TIMEOUT/i.test(clean)) {
        throw new Error('VAHAN_TIMEOUT');
      }
      const preset = DEFAULT_VAHAN_RECORDS[clean];
      if (preset) {
        return { ...preset, synced_at: new Date().toISOString() };
      }

      const isBlacklisted = clean.includes('BL');
      const isCancelled = clean.includes('CL');
      const isStolen = clean.includes('ST');
      const isExpired = clean.includes('EI');
      const rcStatus = isBlacklisted
        ? 'BLACKLISTED'
        : isCancelled
          ? 'CANCELLED'
          : isStolen
            ? 'STOLEN'
            : 'ACTIVE';

      return {
        reg_no: clean,
        make: 'Maruti Suzuki',
        model: 'Dzire Tour S',
        fuel: 'Petrol',
        year: 2022,
        vehicle_class: 'LMV-CAB',
        chassis_partial: `MA3E••••${clean.slice(-4)}`,
        engine_partial: `K12M••••${clean.slice(-4)}`,
        rc_status: rcStatus,
        owner_name: 'Registered Owner',
        fitness_exp: futureIsoDate(isExpired ? -10 : 500),
        insurance_exp: futureIsoDate(isExpired ? -5 : 220),
        permit_exp: futureIsoDate(360),
        puc_exp: futureIsoDate(120),
        synced_at: new Date().toISOString(),
      };
    },

    async rcOcr(input: RcOcrInput) {
      await mockDelay(160);
      const issues: string[] = [];
      const combined = `${input.frontUri} ${input.backUri ?? ''}`.toLowerCase();
      if (combined.includes('blur')) issues.push('Image is blurry — hold camera steady.');
      if (combined.includes('glare')) issues.push('Flash glare detected over registration text.');
      if (combined.includes('crop')) issues.push('RC edges are cropped — capture full card.');

      const reg = normalizeVehicleReg(
        input.regNoHint || input.enteredVehicle?.reg_no || 'AP31EF4821',
      );
      const preset = DEFAULT_VAHAN_RECORDS[reg];

      const make = preset?.make ?? input.enteredVehicle?.make ?? 'Maruti Suzuki';
      const model = preset?.model ?? input.enteredVehicle?.model ?? 'Dzire Tour S';
      const fuel: KycFuelType = preset?.fuel ?? input.enteredVehicle?.fuel ?? 'Petrol';
      const year = preset?.year ?? input.enteredVehicle?.year ?? 2022;
      const vehicleClass =
        preset?.vehicle_class ?? inferClassForType(input.enteredVehicle?.type);

      const tampered = combined.includes('fake') || combined.includes('tamper');

      return {
        front_uri: input.frontUri,
        back_uri: input.backUri,
        source: 'UPLOAD',
        quality_ok: issues.length === 0,
        quality_issues: issues,
        reg_no: reg,
        make,
        model,
        fuel,
        year,
        vehicle_class: vehicleClass,
        chassis_partial: tampered
          ? 'TAMPERED00'
          : (preset?.chassis_partial ?? `MA3E••••${reg.slice(-4)}`),
        engine_partial: preset?.engine_partial ?? `K12M••••${reg.slice(-4)}`,
        rc_status: preset?.rc_status ?? 'ACTIVE',
        owner_name: preset?.owner_name ?? 'Fleet Owner',
        fitness_exp: preset?.fitness_exp ?? futureIsoDate(500),
        insurance_exp: preset?.insurance_exp ?? futureIsoDate(220),
        permit_exp: preset?.permit_exp ?? futureIsoDate(360),
        puc_exp: preset?.puc_exp ?? futureIsoDate(120),
      };
    },

    async plateOcr(input: PlateOcrInput) {
      await mockDelay(140);
      const uriLower = input.photoUri.toLowerCase();
      if (uriLower.includes('blur') || uriLower.includes('dark')) {
        return {
          angle: input.angle,
          qualityOk: false,
          detectedPlate: '',
          plateMatches: false,
          detectedVehicleType: input.expectedVehicleType,
          typeMatches: true,
          verified: false,
          failureReason: 'Photo is too blurry or dark to read the vehicle clearly. Please retake.',
        };
      }

      const expectedClean = normalizeVehicleReg(input.expectedRegNo);
      const plateMismatch = uriLower.includes('mismatch') || uriLower.includes('wrong_plate');
      const typeMismatch = uriLower.includes('wrong_type');

      const detectedPlate = plateMismatch ? 'KA99ZZ9999' : expectedClean;
      const plateMatches =
        input.angle === 'left' || input.angle === 'right'
          ? !plateMismatch
          : detectedPlate === expectedClean;

      const detectedType: VehicleType = typeMismatch
        ? input.expectedVehicleType === 'bike'
          ? 'cab'
          : 'bike'
        : input.expectedVehicleType;
      const typeMatches = detectedType === input.expectedVehicleType;

      let failureReason: string | undefined;
      if (!plateMatches) {
        failureReason = `Number plate OCR (${detectedPlate}) does not match RC registration (${expectedClean}).`;
      } else if (!typeMatches) {
        failureReason = `Detected vehicle type (${detectedType.toUpperCase()}) does not match RC (${input.expectedVehicleType.toUpperCase()}).`;
      }

      return {
        angle: input.angle,
        qualityOk: true,
        detectedPlate,
        plateMatches,
        detectedVehicleType: detectedType,
        typeMatches,
        verified: plateMatches && typeMatches,
        failureReason,
      };
    },

    async submitVehicleDetails(vehicle) {
      await mockDelay(80);
      return { ...vehicle };
    },

    async verifyRcTally({ vehicle, rcOcr, vahan }) {
      await mockDelay(100);
      return computeRcTally(vehicle, rcOcr, vahan);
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
        rcTally: input.rcTally,
        attempts: [],
      });
      const now = new Date().toISOString();
      const nextProfile: KycSubmitInput['profile'] = {
        ...input.profile,
        overall_status: decision.overallStatus,
        submitted_at: now,
        decided_at: decision.overallStatus === 'AUTO_APPROVED' ? now : undefined,
        decided_by: decision.overallStatus === 'AUTO_APPROVED' ? 'DecisionEngine' : undefined,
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
