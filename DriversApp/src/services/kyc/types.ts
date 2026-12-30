import {
  AadhaarExtractedData,
  DriverGender,
  DlExtractedData,
  KycDocumentRecord,
  KycDocumentType,
  KycOverallStatus,
  KycProfile,
  KycVehicleDetails,
  PanExtractedData,
  VehiclePhotoEntry,
} from '../../types';

export type KycProviderId = 'manual' | 'mock';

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

export interface KycSubmitInput {
  personalInfo?: { dateOfBirth: string; gender: DriverGender; email: string; selfieUri?: string; livenessRef?: string };
  driverId: string;
  driverName: string;
  driverMobile: string;
  city: string;
  profile: KycProfile;
  documents: KycDocumentRecord[];
  vehicle?: KycVehicleDetails;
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
  submitManualIdentityDocs(input: ManualIdentityUploadInput): Promise<ManualIdentityUploadResult>;
  submitVehicleDetails(vehicle: KycVehicleDetails): Promise<KycVehicleDetails>;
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
