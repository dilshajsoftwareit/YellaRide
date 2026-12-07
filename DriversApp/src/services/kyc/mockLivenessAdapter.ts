import { createUniqueId } from '../../utils/id';
import type { LivenessCheckInput, LivenessCheckResult, LivenessProvider } from './livenessProvider';

export function createMockLivenessProvider(): LivenessProvider {
  return {
    providerId: 'mock-liveness',
    mode: 'mock',
    async verifySelfieLiveness(input: LivenessCheckInput): Promise<LivenessCheckResult> {
      if (process.env.NODE_ENV !== 'test') {
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
      if (input.simulateFailure || !input.selfieUri.trim()) {
        return {
          verified: false,
          confidenceScore: 0.34,
          providerRef: createUniqueId('liveness'),
          checkedAt: new Date().toISOString(),
          failureReason: 'Face liveness check could not confirm a clear live selfie.',
          nextStep:
            'Remove sunglasses or cap, look straight into the camera in bright light, and retake.',
        };
      }
      return {
        verified: true,
        confidenceScore: 0.96,
        providerRef: createUniqueId('liveness'),
        checkedAt: new Date().toISOString(),
      };
    },
  };
}
