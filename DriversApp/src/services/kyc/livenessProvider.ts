/* eslint-disable @typescript-eslint/no-require-imports */
export interface LivenessCheckInput {
  driverId: string;
  selfieUri: string;
  challenge?: 'blink_and_smile' | 'turn_head';
  simulateFailure?: boolean;
}

export interface LivenessCheckResult {
  verified: boolean;
  confidenceScore: number;
  providerRef: string;
  checkedAt: string;
  failureReason?: string;
  nextStep?: string;
  unavailable?: boolean;
}

export interface LivenessProvider {
  providerId: string;
  mode: 'mock' | 'real';
  /** TODO(backend): replace mock adapter with HyperVerge / Digio passive+active liveness API. */
  verifySelfieLiveness(input: LivenessCheckInput): Promise<LivenessCheckResult>;
}

export type LivenessApi = LivenessProvider;

function createUnconfiguredLivenessProvider(): LivenessProvider {
  return {
    providerId: 'unconfigured-liveness',
    mode: 'real',
    async verifySelfieLiveness(): Promise<LivenessCheckResult> {
      return {
        verified: false,
        confidenceScore: 0,
        providerRef: 'liveness_unavailable',
        checkedAt: new Date().toISOString(),
        unavailable: true,
        failureReason: 'Photo update unavailable until liveness verification service is connected.',
      };
    },
  };
}

const mockLivenessMod =
  process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
    ? (require('./mockLivenessAdapter') as typeof import('./mockLivenessAdapter'))
    : null;

export const createMockLivenessProvider =
  mockLivenessMod?.createMockLivenessProvider ?? createUnconfiguredLivenessProvider;

export const livenessProvider: LivenessProvider = mockLivenessMod
  ? mockLivenessMod.createMockLivenessProvider()
  : createUnconfiguredLivenessProvider();

export const livenessApi: LivenessApi = livenessProvider;
