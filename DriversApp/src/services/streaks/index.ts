/* eslint-disable @typescript-eslint/no-require-imports */
import { StreakApi } from './types';

function createUnconfiguredStreakApi(): StreakApi {
  return {
    getMonth: () => Promise.reject(new Error('STREAK_SERVICE_NOT_CONFIGURED')),
  };
}

const mockStreakMod =
  process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
    ? (require('./mockStreakApi') as typeof import('./mockStreakApi'))
    : null;

export const streakApi: StreakApi = mockStreakMod
  ? mockStreakMod.createMockStreakApi()
  : createUnconfiguredStreakApi();

export * from './types';
