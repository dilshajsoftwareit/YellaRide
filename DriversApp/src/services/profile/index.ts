/* eslint-disable @typescript-eslint/no-require-imports */
import { ProfileApi } from './types';

function createUnconfiguredProfileApi(): ProfileApi {
  const unavailable = () => Promise.reject(new Error('PROFILE_SERVICE_NOT_CONFIGURED'));
  return {
    updateProfile: unavailable,
    requestPhoneChange: unavailable,
    confirmPhoneChange: unavailable,
    uploadProfilePhoto: unavailable,
  };
}

const mockProfileMod =
  process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
    ? (require('./mockProfileApi') as typeof import('./mockProfileApi'))
    : null;

export const profileApi: ProfileApi = mockProfileMod
  ? mockProfileMod.createMockProfileApi()
  : createUnconfiguredProfileApi();

export * from './types';
