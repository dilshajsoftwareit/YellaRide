import {
  KycDocumentType,
  KycOverallStatus,
  KycVehicleDetails,
  RcOcrData,
  RcTallyResult,
  VahanRecord,
} from '../../types';
import { HttpClient } from '../api/httpClient';
import { kycConfig } from './kycConfig';
import {
  AadhaarInitResult,
  AadhaarVerifyOtpResult,
  DigiLockerBundleResult,
  DigiLockerCallbackResult,
  DigiLockerStartResult,
  DlVerifyResult,
  KycProviderAdapter,
  KycProviderId,
  KycStatusResponse,
  KycSubmitResult,
  ManualIdentityUploadResult,
  PanVerifyResult,
  PlateOcrResult,
  VehicleOnlineLockResult,
} from './types';

function providerHeaders(providerId: KycProviderId): Record<string, string> {
  return {
    'X-KYC-Provider': providerId,
  };
}

export function createRealKycAdapter(providerId: Exclude<KycProviderId, 'mock'>): KycProviderAdapter {
  // All real KYC calls go through the authenticated backend gateway; third-party secrets live server-side.
  const baseUrl = kycConfig.apiBaseUrl;

  const http = new HttpClient(baseUrl);
  const extraHeaders = providerHeaders(providerId);

  return {
    providerId,
    mode: 'real',

    aadhaarInit: (input) =>
      http.request<AadhaarInitResult>('/kyc/aadhaar/init', {
        method: 'POST',
        headers: extraHeaders,
        body: {
          driverId: input.driverId,
          aadhaarNumber: input.aadhaarNumber,
          name: input.name,
          consent: input.consent,
        },
      }),

    aadhaarVerifyOtp: (input) =>
      http.request<AadhaarVerifyOtpResult>('/kyc/aadhaar/verify-otp', {
        method: 'POST',
        headers: extraHeaders,
        body: {
          requestId: input.requestId,
          otp: input.otp,
          enteredName: input.enteredName,
        },
      }),

    panVerify: (input) =>
      http.request<PanVerifyResult>('/kyc/pan/verify', {
        method: 'POST',
        headers: extraHeaders,
        body: input,
      }),

    dlVerify: (input) =>
      http.request<DlVerifyResult>('/kyc/dl/verify', {
        method: 'POST',
        headers: extraHeaders,
        body: input,
      }),

    submitManualIdentityDocs: (input) =>
      http.request<ManualIdentityUploadResult>('/kyc/identity/manual-upload', {
        method: 'POST',
        headers: extraHeaders,
        body: input,
      }),

    digilockerStart: (input) =>
      http.request<DigiLockerStartResult>(
        `/kyc/digilocker/start?docType=${encodeURIComponent(input.docType)}&driverId=${encodeURIComponent(input.driverId)}`,
        {
          method: 'GET',
          headers: extraHeaders,
        },
      ),

    digilockerCallback: (input) =>
      http.request<DigiLockerCallbackResult>(
        `/kyc/digilocker/callback?sessionId=${encodeURIComponent(input.sessionId)}&docType=${encodeURIComponent(input.docType)}&approved=${String(input.approved)}`,
        {
          method: 'GET',
          headers: extraHeaders,
        },
      ),

    // Server-side OAuth exchange + PAN/Aadhaar/DL bundle verification (no client secrets in bundle).
    digilockerFetchBundle: (input) =>
      http.request<DigiLockerBundleResult>('/kyc/digilocker/bundle', {
        method: 'POST',
        headers: extraHeaders,
        body: { driverId: input.driverId, approved: input.approved },
      }),

    vahanLookup: (input) =>
      http.request<VahanRecord>('/kyc/rc/verify', {
        method: 'POST',
        headers: extraHeaders,
        body: { regNo: input.regNo, mode: 'vahan_lookup' },
      }),

    rcOcr: (input) =>
      http.request<RcOcrData>('/kyc/rc/upload', {
        method: 'POST',
        headers: extraHeaders,
        body: input,
      }),

    plateOcr: (input) =>
      http.request<PlateOcrResult>('/kyc/photos', {
        method: 'POST',
        headers: extraHeaders,
        body: { mode: 'plate_ocr', ...input },
      }),

    submitVehicleDetails: (vehicle) =>
      http.request<KycVehicleDetails>('/kyc/vehicle', {
        method: 'POST',
        headers: extraHeaders,
        body: vehicle,
      }),

    verifyRcTally: (input) =>
      http.request<RcTallyResult>('/kyc/rc/verify', {
        method: 'POST',
        headers: extraHeaders,
        body: input,
      }),

    uploadVehiclePhotos: (driverId, photos) =>
      http.request<{ verified: boolean }>('/kyc/photos', {
        method: 'POST',
        headers: extraHeaders,
        body: { driverId, photos },
      }),

    submitKyc: (input) =>
      http.request<KycSubmitResult>('/kyc/submit', {
        method: 'POST',
        headers: extraHeaders,
        body: input,
      }),

    getKycStatus: (driverId) =>
      http.request<KycStatusResponse>(`/kyc/status?driverId=${encodeURIComponent(driverId)}`, {
        method: 'GET',
        headers: extraHeaders,
      }),

    resubmitDocument: (driverId, documentType: KycDocumentType, payload) =>
      http.request<{ accepted: boolean; overallStatus: KycOverallStatus }>(
        `/kyc/resubmit/${encodeURIComponent(documentType)}`,
        {
          method: 'POST',
          headers: extraHeaders,
          body: { driverId, ...payload },
        },
      ),

    acquireVehicleOnlineLock: (regNo, driverId, driverName) =>
      http.request<VehicleOnlineLockResult>('/kyc/vehicle/online-lock', {
        method: 'POST',
        headers: extraHeaders,
        body: { regNo, driverId, driverName },
      }),

    releaseVehicleOnlineLock: (regNo, driverId) =>
      http.request<void>('/kyc/vehicle/online-unlock', {
        method: 'POST',
        headers: extraHeaders,
        body: { regNo, driverId },
      }),

    checkVehicleOnlineLock: (regNo, driverId) =>
      http.request<VehicleOnlineLockResult>(
        `/kyc/vehicle/online-lock?regNo=${encodeURIComponent(regNo)}&driverId=${encodeURIComponent(driverId)}`,
        {
          method: 'GET',
          headers: extraHeaders,
        },
      ),
  };
}
