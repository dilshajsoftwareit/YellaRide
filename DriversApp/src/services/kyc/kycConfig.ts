import { KycProviderId } from './types';

/**
 * Client-side KYC configuration.
 * All third-party provider secrets (Surepass tokens, Signzy/IDfy/Vahan keys, DigiLocker client secrets)
 * live strictly on the backend gateway (`EXPO_PUBLIC_API_URL`) and are NEVER read from `EXPO_PUBLIC_*`.
 */
export interface KycProviderConfig {
  activeProvider: KycProviderId;
  apiBaseUrl: string;
  digilocker: {
    redirectUri: string;
  };
}

const rawProvider = (process.env.EXPO_PUBLIC_KYC_PROVIDER ?? 'mock').trim().toLowerCase();
const validProviders: KycProviderId[] = [
  'mock',
  'digilocker',
  'surepass',
  'signzy',
  'idfy',
  'vahan',
];

export const kycConfig: KycProviderConfig = {
  activeProvider: validProviders.includes(rawProvider as KycProviderId)
    ? (rawProvider as KycProviderId)
    : 'mock',
  apiBaseUrl: process.env.EXPO_PUBLIC_API_URL?.trim() ?? '',
  digilocker: {
    redirectUri:
      process.env.EXPO_PUBLIC_DIGILOCKER_REDIRECT_URI?.trim() ??
      'yellaride://kyc/digilocker/callback',
  },
};
