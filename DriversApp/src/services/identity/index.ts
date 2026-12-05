/* eslint-disable @typescript-eslint/no-require-imports */
import { IdentityApi } from './types';

function createUnconfiguredIdentityApi(): IdentityApi {
  return {
    issueVerificationToken: () =>
      Promise.reject(new Error('IDENTITY_SERVICE_NOT_CONFIGURED')),
  };
}

const mockIdentityMod =
  process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
    ? (require('./mockIdentityApi') as typeof import('./mockIdentityApi'))
    : null;

export const identityApi: IdentityApi = mockIdentityMod
  ? mockIdentityMod.createMockIdentityApi()
  : createUnconfiguredIdentityApi();

export * from './types';
