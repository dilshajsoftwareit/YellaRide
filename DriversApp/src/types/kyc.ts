import { VehicleType } from './index';

export const GENDER_OPTIONS: readonly string[] = ['Male', 'Female', 'LGBTQ'];

export type KycDocumentType = 'AADHAAR' | 'PAN' | 'DL' | 'VEHICLE' | 'RC' | 'PHOTOS' | 'FITNESS' | 'INSURANCE' | 'PUC' | 'PERMIT';

export type KycDocumentStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'VERIFIED'
  | 'FAILED'
  | 'NEEDS_REVIEW'
  | 'RE_SUBMITTED'
  | 'EXPIRED';

export type KycOverallStatus =
  'INCOMPLETE' | 'SUBMITTED' | 'AUTO_APPROVED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';

export type ManualKycStatus =
  | 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'UNDER_REVIEW'
  | 'APPROVED' | 'CORRECTION_REQUIRED' | 'REJECTED';

export interface ManualKycDraft {
 identityType?: 'PAN' | 'AADHAAR'; panMaskedNumber?: string; panFrontUri?: string; rcFrontUri?: string; rcBackUri?: string;
  fullName: string; dateOfBirth: string; gender: string; email: string; mobileNumber: string;
  aadhaarMaskedNumber: string; aadhaarFrontUri?: string; aadhaarBackUri?: string;
  licenseNumber: string; licenseIssuedDate: string; licenseExpiryDate: string;
  licenseFrontUri?: string; licenseBackUri?: string;
  vehicleCategory: 'auto' | 'bike' | 'car' | ''; vehicleBrand: string; vehicleModel: string; vehicleColor: string; vehicleFuel?: KycFuelType | ''; registrationNumber: string;
  productionYear: number | null; numberPlateUri?: string; fullBikeUri?: string;
  fitnessUri?: string; insuranceUri?: string; pucUri?: string; permitUri?: string;
  sideViewUri?: string; frontViewUri?: string; rearViewUri?: string; leftViewUri?: string; rightViewUri?: string;
  declarationAccepted: boolean; status: ManualKycStatus; submittedAt: string | null;
}

export const KYC_FUEL_TYPES = ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'] as const;
export type KycFuelType = (typeof KYC_FUEL_TYPES)[number];
export function isKycFuelType(value: unknown): value is KycFuelType {
  return KYC_FUEL_TYPES.some((fuel) => fuel === value);
}

export type VehicleOwnership = 'OWN' | 'BORROWED';

export type VehiclePhotoAngle = 'front' | 'back' | 'left' | 'right';

export type RcComplianceStatus = 'ACTIVE' | 'BLACKLISTED' | 'CANCELLED' | 'STOLEN' | 'EXPIRED';

export type RcTallyOutcome = 'ALL_MATCH' | 'MINOR_MISMATCH' | 'HARD_FAIL';

export interface KycProfile {
  driver_id: string;
  overall_status: KycOverallStatus;
  submitted_at?: string;
  decided_at?: string;
  decided_by?: string;
  rejection_summary?: string;
  request_more_info_note?: string;
  declaration_accepted_at?: string;
  vehicle_change_pending?: boolean;
}

export interface AadhaarExtractedData {
  name: string;
  dob: string;
  gender: string;
  masked_aadhaar: string;
  address_summary: string;
  source: 'OTP' | 'DIGILOCKER' | 'MANUAL_UPLOAD';
  front_uri?: string;
  back_uri?: string;
}

export interface PanExtractedData {
  pan_status: 'VALID' | 'INVALID';
  registered_name: string;
  dob: string;
  masked_pan: string;
  name_match: boolean;
  match_score: number;
  source: 'MANUAL' | 'DIGILOCKER' | 'MANUAL_UPLOAD';
  front_uri?: string;
}

export interface DlExtractedData {
  dl_number_masked: string;
  holder_name: string;
  dob: string;
  issuing_rto: string;
  issue_date?: string;
  expiry_date: string;
  allowed_classes: string[];
  validity_status: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
  days_to_expiry: number;
  name_match: boolean;
  match_score: number;
  source: 'MANUAL' | 'DIGILOCKER' | 'MANUAL_UPLOAD';
  front_uri?: string;
  back_uri?: string;
}

export interface KycVehicleDetails {
  driver_id: string;
  type: VehicleType;
  reg_no: string;
  make: string;
  model: string;
  year: number;
  fuel: KycFuelType;
  colour: string;
  ownership: VehicleOwnership;
  owner_mobile?: string;
  owner_consent_verified?: boolean;
  declaration_accepted_at: string;
  rc_status?: RcComplianceStatus;
  fitness_exp?: string;
  insurance_exp?: string;
  permit_exp?: string;
  puc_exp?: string;
}

export interface RcOcrData {
  front_uri: string;
  back_uri?: string;
  source: 'UPLOAD' | 'DIGILOCKER';
  quality_ok: boolean;
  quality_issues: string[];
  reg_no: string;
  make: string;
  model: string;
  fuel: KycFuelType;
  year: number;
  vehicle_class: string;
  chassis_partial: string;
  engine_partial: string;
  rc_status: RcComplianceStatus;
  owner_name?: string;
  fitness_exp: string;
  insurance_exp: string;
  permit_exp: string;
  puc_exp: string;
}

export interface VahanRecord {
  reg_no: string;
  make: string;
  model: string;
  fuel: KycFuelType;
  year: number;
  vehicle_class: string;
  chassis_partial: string;
  engine_partial: string;
  rc_status: RcComplianceStatus;
  owner_name?: string;
  fitness_exp: string;
  insurance_exp: string;
  permit_exp: string;
  puc_exp: string;
  synced_at: string;
}

export type TallyCellStatus = 'MATCH' | 'MINOR_MISMATCH' | 'HARD_FAIL' | 'INFO';

export interface RcTallyRow {
  key: string;
  label: string;
  entered: string;
  rc: string;
  vahan: string;
  status: TallyCellStatus;
  note?: string;
}

export interface RcTallyResult {
  outcome: RcTallyOutcome;
  rows: RcTallyRow[];
  minor_mismatch_fields: string[];
  hard_fail_reasons: string[];
  summary_reason?: string;
  evaluated_at: string;
}

export interface VehiclePhotoEntry {
  angle: VehiclePhotoAngle;
  uri: string;
  captured_at: string;
  plate_detected: string;
  plate_matches: boolean;
  vehicle_type_detected: VehicleType;
  vehicle_type_matches: boolean;
  quality_ok: boolean;
  failure_reason?: string;
  verified: boolean;
}

export interface KycDocumentRecord {
  id: string;
  driver_id: string;
  type: KycDocumentType;
  status: KycDocumentStatus;
  masked_number?: string;
  provider_ref?: string;
  extracted_data?: Record<string, unknown>;
  uploaded_files?: {
    front_uri?: string;
    back_uri?: string;
    extra_uri?: string;
    uploaded_at?: string;
  };
  reject_reason?: string;
  attempt_count: number;
  expiry_date?: string;
  verified_at?: string;
  updated_at?: string;
}

export interface KycAttemptRecord {
  id: string;
  document_id: string;
  document_type: KycDocumentType;
  attempted_at: string;
  result: 'SUCCESS' | 'FAILED' | 'NEEDS_REVIEW' | 'RE_SUBMITTED';
  reason?: string;
}

export interface KycAuditLogEntry {
  id: string;
  driver_id: string;
  actor: string;
  action:
    | 'DOC_VERIFIED'
    | 'DOC_FAILED'
    | 'DOC_REUPLOADED'
    | 'KYC_SUBMITTED'
    | 'AUTO_APPROVED'
    | 'QUEUED_FOR_REVIEW'
    | 'ADMIN_APPROVED'
    | 'ADMIN_REJECTED'
    | 'ADMIN_REQUESTED_INFO'
    | 'VAHAN_RESYNC'
    | 'DOC_EXPIRED'
    | 'VEHICLE_CHANGED';
  target: string;
  details?: string;
  timestamp: string;
}

export interface KycDrafts {
  manualKyc?: ManualKycDraft;
  identityWizard?: {
    document: number;
    phase: number;
    confirmed: number;
    values: Record<string, string>;
  };
  rcManual?: Record<string, string>;
  signupAddress?: Record<string, string>;

  aadhaarName?: string;
  aadhaarMaskedPreview?: string;
  aadhaarConsent?: boolean;
  aadhaarRequestId?: string;
  aadhaarMaskedMobile?: string;
  panNumber?: string;
  panName?: string;
  panDob?: string;
  dlNumber?: string;
  dlDob?: string;
  dlName?: string;
  manualAadhaarFrontUri?: string;
  manualAadhaarBackUri?: string;
  manualPanFrontUri?: string;
  manualDlFrontUri?: string;
  manualDlBackUri?: string;
  vehicleType?: VehicleType;
  vehicleRegNo?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  vehicleYear?: string;
  vehicleFuel?: KycFuelType;
  vehicleColour?: string;
  vehicleOwnership?: VehicleOwnership;
  vehicleOwnerMobile?: string;
  vehicleDeclarationAccepted?: boolean;
  rcFrontUri?: string;
  rcBackUri?: string;
  onboardingPermissionsDone?: boolean;
  manualSelfieUri?: string;
  selfieLivenessVerified?: boolean;
  selfieLivenessRef?: string;
  selfieLivenessReason?: string;
}
