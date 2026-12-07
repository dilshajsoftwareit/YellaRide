import { AppLanguage, AuthTokens, Driver } from '../../types';
import { OtpChallengeResult } from '../wallet/apiTypes';

export interface ProfileUpdateInput {
  driverId: string;
  name: string;
  email?: string;
  emergencyContactPhone?: string;
  language: AppLanguage;
}

export interface ProfileUpdateResult {
  name: string;
  email?: string;
  emergencyContactPhone?: string;
  language: AppLanguage;
  updatedAt: string;
}

export interface RequestPhoneChangeInput {
  driverId: string;
  currentMobile: string;
  newMobile: string;
  reauthMode: 'PIN' | 'OLD_OTP';
  pin?: string;
  oldChallengeId?: string;
  oldOtp?: string;
  nowMs?: number;
}

export interface RequestPhoneChangeResult {
  ok: boolean;
  newPhoneChallenge?: OtpChallengeResult;
  errorCode?:
    | 'INVALID_MOBILE'
    | 'SAME_NUMBER'
    | 'DUPLICATE_MOBILE'
    | 'REAUTH_FAILED'
    | 'REAUTH_LOCKED';
  errorReason?: string;
}

export interface ConfirmPhoneChangeInput {
  driverId: string;
  currentMobile: string;
  newMobile: string;
  newChallengeId: string;
  newOtp: string;
  nowMs?: number;
}

export interface ConfirmPhoneChangeResult {
  ok: boolean;
  updatedMobile?: string;
  refreshedTokens?: AuthTokens;
  attemptsRemaining?: number;
  lockedUntilMs?: number | null;
  errorReason?: string;
}

export interface UploadProfilePhotoInput {
  driverId: string;
  photoUri: string;
  livenessSessionId: string;
  width?: number;
  height?: number;
  locationStripped: boolean;
}

export interface UploadProfilePhotoResult {
  ok: boolean;
  photoId: string;
  pendingUri: string;
  status: 'PENDING_REVIEW';
  submittedAt: string;
  errorReason?: string;
}

export interface ProfileApi {
  /** TODO(backend): replace mock profile update with authenticated PATCH /driver/profile endpoint. */
  updateProfile(input: ProfileUpdateInput): Promise<ProfileUpdateResult>;
  /** TODO(backend): replace mock phone-change initiation with server SMS OTP + collision check. */
  requestPhoneChange(input: RequestPhoneChangeInput): Promise<RequestPhoneChangeResult>;
  /** TODO(backend): replace mock phone-change confirmation with atomic server session rotation. */
  confirmPhoneChange(input: ConfirmPhoneChangeInput): Promise<ConfirmPhoneChangeResult>;
  /** TODO(backend): replace mock photo upload with pre-signed S3 upload + Ops review webhook. */
  uploadProfilePhoto(input: UploadProfilePhotoInput): Promise<UploadProfilePhotoResult>;
  /** Registers or inspects simulated existing mobile numbers (demo/test use only). */
  registerSimulatedMobile?(mobile: string): void;
  resetForTests?(): void;
}

export function isProfileEditableAfterKyc(field: 'name' | 'email' | 'emergencyContact' | 'language' | 'legalName' | 'dob' | 'pan' | 'aadhaar' | 'licence', driver: Driver | null): boolean {
  if (field === 'name' || field === 'email' || field === 'emergencyContact' || field === 'language') {
    return true;
  }
  return driver?.kycStatus !== 'APPROVED';
}
