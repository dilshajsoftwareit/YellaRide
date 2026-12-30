import type { KycProviderId } from './types';

/** Manual admin review in production; mock KYC only in explicit demo mode. */
export interface KycProviderConfig {
  activeProvider: Extract<KycProviderId, 'mock' | 'manual'>;
  apiBaseUrl: string;
}

const demoMode = process.env.EXPO_PUBLIC_DEMO_MODE === 'true';
const rawProvider = (process.env.EXPO_PUBLIC_KYC_PROVIDER ?? 'manual').trim().toLowerCase();

export const kycConfig: KycProviderConfig = {
  activeProvider: demoMode && rawProvider === 'mock' ? 'mock' : 'manual',
  apiBaseUrl: process.env.EXPO_PUBLIC_API_URL?.trim() ?? '',
};
