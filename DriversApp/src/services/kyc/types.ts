import {
  AadhaarExtractedData,
  DlExtractedData,
  KycDocumentRecord,
  KycDocumentType,
  KycOverallStatus,
  KycProfile,
  KycVehicleDetails,
  PanExtractedData,
  RcOcrData,
  RcTallyResult,
  VahanRecord,
  VehiclePhotoAngle,
  VehiclePhotoEntry,
  VehicleType,
} from '../../types';

export type KycProviderId = 'manual' | 'mock' | 'digilocker' | 'surepass' | 'signzy' | 'idfy' | 'vahan';

export interface AadhaarInitInput {
  driverId: string;
  aadhaarNumber: string;
  name: string;
  consent: boolean;
}

export interface AadhaarInitResult {
  requestId: string;
  maskedAadhaar: string;
  maskedMobile: string;
  resendAfterSec: number;
  providerRef: string;
}

export interface AadhaarVerifyOtpInput {
  requestId: string;
  otp: string;
  enteredName: string;
}

export interface AadhaarVerifyOtpResult {
  verified: boolean;
  nameMatch: boolean;
  matchScore: number;
  providerRef: string;
  maskedAadhaar: string;
  profile?: AadhaarExtractedData;
  failureReason?: string;
  attemptsRemaining?: number;
  lockedUntil?: string;
}

export interface PanVerifyInput {
  panNumber: string;
  name: string;
  dob: string;
  aadhaarName?: string;
}

export interface PanVerifyResult {
  valid: boolean;
  providerRef: string;
  maskedPan: string;
  data?: PanExtractedData;
  failureReason?: string;
}

export interface DlVerifyInput {
  dlNumber: string;
  dob: string;
  name: string;
  aadhaarName?: string;
}

export interface DlVerifyResult {
  valid: boolean;
  providerRef: string;
  maskedDl: string;
  data?: DlExtractedData;
  failureReason?: string;
}

export interface ManualIdentityUploadInput {
  driverId: string;
  name: string;
  dob: string;
  aadhaarNumber: string;
  panNumber: string;
  dlNumber: string;
  addressSummary?: string;
  aadhaarFrontUri: string;
  aadhaarBackUri: string;
  panFrontUri: string;
  dlFrontUri: string;
  dlBackUri: string;
  consent: boolean;
}

export interface ManualIdentityUploadResult {
  submitted: boolean;
  providerRef: string;
  maskedAadhaar: string;
  maskedPan: string;
  maskedDl: string;
  aadhaarData?: AadhaarExtractedData;
  panData?: PanExtractedData;
  dlData?: DlExtractedData;
  failureReason?: string;
}

export type DigiLockerBundleScenario =
  | 'valid'
  | 'auth_failed'
  | 'doc_not_found'
  | 'expired_dl'
  | 'name_dob_mismatch';

export interface DigiLockerBundleInput {
  driverId: string;
  driverName?: string;
  maskedIdentifier?: string;
  approved: boolean;
  mockScenario?: DigiLockerBundleScenario;
}

export interface DigiLockerBundleResult {
  verified: boolean;
  providerRef: string;
  aadhaarData?: AadhaarExtractedData;
  panData?: PanExtractedData;
  dlData?: DlExtractedData;
  nameAndDobMatch: boolean;
  missingDocs?: ('PAN' | 'AADHAAR' | 'DL')[];
  errorCode?: 'AUTH_FAILED' | 'DOC_NOT_FOUND' | 'EXPIRED_DL' | 'NAME_DOB_MISMATCH';
  failureReason?: string;
}

export interface DigiLockerStartInput {
  docType: KycDocumentType;
  driverId: string;
}

export interface DigiLockerStartResult {
  sessionId: string;
  authUrl: string;
  consentScope: string[];
  expiresAt: string;
}

export interface DigiLockerCallbackInput {
  sessionId: string;
  docType: KycDocumentType;
  approved: boolean;
  aadhaarName?: string;
  mockScenario?: 'valid' | 'name_mismatch' | 'expired' | 'blacklisted';
}

export interface DigiLockerCallbackResult {
  verified: boolean;
  docType: KycDocumentType;
  providerRef: string;
  maskedNumber?: string;
  aadhaarData?: AadhaarExtractedData;
  panData?: PanExtractedData;
  dlData?: DlExtractedData;
  rcData?: RcOcrData;
  failureReason?: string;
}

export interface VahanLookupInput {
  regNo: string;
}

export interface RcOcrInput {
  frontUri: string;
  backUri?: string;
  regNoHint?: string;
  enteredVehicle?: Partial<KycVehicleDetails>;
}

export interface PlateOcrInput {
  angle: VehiclePhotoAngle;
  photoUri: string;
  expectedRegNo: string;
  expectedVehicleType: VehicleType;
}

export interface PlateOcrResult {
  angle: VehiclePhotoAngle;
  qualityOk: boolean;
  detectedPlate: string;
  plateMatches: boolean;
  detectedVehicleType: VehicleType;
  typeMatches: boolean;
  verified: boolean;
  failureReason?: string;
}

export interface KycSubmitInput {
  personalInfo?: { dateOfBirth: string; gender: string; email: string; selfieUri?: string; livenessRef?: string };
  driverId: string;
  driverName: string;
  driverMobile: string;
  city: string;
  profile: KycProfile;
  documents: KycDocumentRecord[];
  vehicle?: KycVehicleDetails;
  rcOcr?: RcOcrData;
  vahan?: VahanRecord;
  rcTally?: RcTallyResult;
  photos: VehiclePhotoEntry[];
  declarationAcceptedAt: string;
}

export interface KycSubmitResult {
  overallStatus: Extract<KycOverallStatus, 'AUTO_APPROVED' | 'UNDER_REVIEW'>;
  submittedAt: string;
  decidedAt?: string;
  decidedBy?: string;
  reasonSummary?: string;
  riskFlags: string[];
}

export interface KycStatusResponse {
  profile: KycProfile;
  documents: KycDocumentRecord[];
  vehicle?: KycVehicleDetails;
}

export interface VehicleOnlineLockResult {
  ok: boolean;
  activeDriverId?: string;
  activeDriverName?: string;
  reason?: string;
}

export interface KycProviderAdapter {
  providerId: KycProviderId;
  mode: 'mock' | 'real';
  aadhaarInit(input: AadhaarInitInput): Promise<AadhaarInitResult>;
  aadhaarVerifyOtp(input: AadhaarVerifyOtpInput): Promise<AadhaarVerifyOtpResult>;
  panVerify(input: PanVerifyInput): Promise<PanVerifyResult>;
  dlVerify(input: DlVerifyInput): Promise<DlVerifyResult>;
  submitManualIdentityDocs(input: ManualIdentityUploadInput): Promise<ManualIdentityUploadResult>;
  digilockerStart(input: DigiLockerStartInput): Promise<DigiLockerStartResult>;
  digilockerCallback(input: DigiLockerCallbackInput): Promise<DigiLockerCallbackResult>;
  digilockerFetchBundle(input: DigiLockerBundleInput): Promise<DigiLockerBundleResult>;
  vahanLookup(input: VahanLookupInput): Promise<VahanRecord>;
  rcOcr(input: RcOcrInput): Promise<RcOcrData>;
  plateOcr(input: PlateOcrInput): Promise<PlateOcrResult>;
  submitVehicleDetails(vehicle: KycVehicleDetails): Promise<KycVehicleDetails>;
  verifyRcTally(input: {
    vehicle: KycVehicleDetails;
    rcOcr: RcOcrData;
    vahan: VahanRecord;
  }): Promise<RcTallyResult>;
  uploadVehiclePhotos(driverId: string, photos: VehiclePhotoEntry[]): Promise<{ verified: boolean }>;
  submitKyc(input: KycSubmitInput): Promise<KycSubmitResult>;
  getKycStatus(driverId: string): Promise<KycStatusResponse>;
  resubmitDocument(
    driverId: string,
    documentType: KycDocumentType,
    payload: Record<string, unknown>,
  ): Promise<{ accepted: boolean; overallStatus: KycOverallStatus }>;
  acquireVehicleOnlineLock(
    regNo: string,
    driverId: string,
    driverName: string,
  ): Promise<VehicleOnlineLockResult>;
  releaseVehicleOnlineLock(regNo: string, driverId: string): Promise<void>;
  checkVehicleOnlineLock(regNo: string, driverId: string): Promise<VehicleOnlineLockResult>;
}
