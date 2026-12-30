import { checkedManualUploadBody } from './manualUpload';
import {
  KycDocumentType,
  KycOverallStatus,
  KycVehicleDetails,
} from '../../types';
import { HttpClient } from '../api/httpClient';
import { kycConfig } from './kycConfig';
import {
  KycProviderAdapter,
  KycProviderId,
  KycStatusResponse,
  KycSubmitResult,
  ManualIdentityUploadResult,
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

    submitManualIdentityDocs: (input) =>
      http.request<ManualIdentityUploadResult>('/kyc/identity/manual-upload', {
        method: 'POST',
        headers: extraHeaders,
        body: input,
      }),

    submitVehicleDetails: (vehicle) =>
      http.request<KycVehicleDetails>('/kyc/vehicle', {
        method: 'POST',
        headers: extraHeaders,
        body: vehicle,
      }),

    uploadVehiclePhotos: (driverId, photos) =>
      http.request<{ verified: boolean }>('/kyc/photos', {
        method: 'POST',
        headers: extraHeaders,
        body: { driverId, photos },
      }),

    submitKyc: async (input) => {
      const result = await http.request<KycSubmitResult>('/kyc/submit', {
        method: 'POST',
        headers: extraHeaders,
        body: await checkedManualUploadBody({ ...input, personalInfo: input.personalInfo ? { ...input.personalInfo, livenessRef: undefined } : undefined }),
      });
      if (result.overallStatus !== 'UNDER_REVIEW') throw new Error('MANUAL_REVIEW_REQUIRED');
      return result;
    },

    getKycStatus: (driverId) =>
      http.request<KycStatusResponse>(`/kyc/status?driverId=${encodeURIComponent(driverId)}`, {
        method: 'GET',
        headers: extraHeaders,
      }),

    resubmitDocument: async (driverId, documentType: KycDocumentType, payload) =>
      http.request<{ accepted: boolean; overallStatus: KycOverallStatus }>(
        `/kyc/resubmit/${encodeURIComponent(documentType)}`,
        {
          method: 'POST',
          headers: extraHeaders,
          body: await checkedManualUploadBody({ driverId, ...payload }),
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
