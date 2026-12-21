/* eslint-disable @typescript-eslint/no-require-imports */
import { isDemoMode } from '../../config/policy';
import { createRealAdapter } from './realAdapter';
import { BackendAdapter } from './types';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

function createUnconfiguredBackend(): BackendAdapter {
  const rejectUnavailable = () => Promise.reject(new Error('API_BASE_URL_NOT_CONFIGURED'));
  const nsProxy = new Proxy(
    {},
    {
      get: () => rejectUnavailable,
    },
  );
  return {
    mode: 'real',
    auth: nsProxy as BackendAdapter['auth'],
    driver: nsProxy as BackendAdapter['driver'],
    rides: nsProxy as BackendAdapter['rides'],
    wallet: nsProxy as BackendAdapter['wallet'],
    rewards: nsProxy as BackendAdapter['rewards'],
    safety: nsProxy as BackendAdapter['safety'],
    support: nsProxy as BackendAdapter['support'],
    chat: nsProxy as BackendAdapter['chat'],
    notifications: nsProxy as BackendAdapter['notifications'],
  };
}

export const apiService: BackendAdapter = apiUrl
  ? createRealAdapter(apiUrl)
  : isDemoMode()
    ? (require('./mockAdapter') as typeof import('./mockAdapter')).createMockAdapter()
    : createUnconfiguredBackend();

export function isMockBackend(): boolean {
  return apiService.mode === 'mock';
}

export type { BackendAdapter } from './types';
