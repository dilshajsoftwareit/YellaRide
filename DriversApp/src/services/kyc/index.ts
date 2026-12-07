/* eslint-disable @typescript-eslint/no-require-imports */
import { kycConfig } from './kycConfig';
import type { LivenessProvider } from './livenessProvider';
import { createRealKycAdapter } from './realKycAdapter';
import { KycProviderAdapter, KycProviderId } from './types';

const activeProvider: KycProviderId = kycConfig.activeProvider;

export const kycService: KycProviderAdapter =
  activeProvider === 'mock' && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
    ? (require('./mockKycAdapter') as typeof import('./mockKycAdapter')).createMockKycAdapter()
    : createRealKycAdapter(activeProvider === 'mock' ? 'digilocker' : activeProvider);

export const livenessProvider: LivenessProvider =
  process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
    ? (require('./livenessProvider') as typeof import('./livenessProvider')).createMockLivenessProvider()
    : {
        providerId: 'unconfigured-liveness',
        mode: 'real',
        async verifySelfieLiveness() {
          return {
            verified: false,
            confidenceScore: 0,
            providerRef: 'LIVENESS_UNCONFIGURED',
            checkedAt: new Date().toISOString(),
            failureReason: 'Live selfie verification service is not configured for this build.',
            nextStep: 'Contact support or connect a backend liveness provider.',
          };
        },
      };

export function isMockKycProvider(): boolean {
  return kycService.mode === 'mock';
}

export function getActiveKycProvider(): KycProviderId {
  return kycService.providerId;
}

export type { KycProviderAdapter, KycProviderId } from './types';
export { kycConfig } from './kycConfig';
export { createRealKycAdapter } from './realKycAdapter';
export type { LivenessCheckInput, LivenessCheckResult, LivenessProvider } from './livenessProvider';
