import { isDemoMode } from '../../config/policy';
import { ScheduledRide } from '../../types';
import { isMockBackend } from '../api';
import { HttpClient } from '../api/httpClient';
import { createMockSchedulingApi } from './mockSchedulingApi';
import { SchedulingApi } from './types';

export * from './types';
export { createMockSchedulingApi } from './mockSchedulingApi';

export const mockSchedulingApi = createMockSchedulingApi({
  seedInitialDemoOffers: isDemoMode(),
});

function createRealSchedulingApi(): SchedulingApi {
  const httpClient = new HttpClient(process.env.EXPO_PUBLIC_API_URL ?? '');
  return {
    nowMs: () => Date.now(),
    listOffers: (input) => {
      const params = new URLSearchParams();
      if (input?.driverId) params.set('driverId', input.driverId);
      if (input?.vehicleType) params.set('vehicleType', input.vehicleType);
      const qs = params.toString();
      return httpClient.request<ScheduledRide[]>(
        `/driver/scheduled/offers${qs ? `?${qs}` : ''}`,
        { method: 'GET' },
      );
    },
    getRide: (rideId) =>
      httpClient.request<ScheduledRide | null>(`/driver/scheduled/${encodeURIComponent(rideId)}`),
    acceptRide: (input) =>
      httpClient.request<ScheduledRide>(
        `/driver/scheduled/${encodeURIComponent(input.rideId)}/accept`,
        {
          method: 'POST',
          body: { driverId: input.driverId, idempotencyKey: input.idempotencyKey },
        },
      ),
    releaseRide: (input) =>
      httpClient.request<ScheduledRide>(
        `/driver/scheduled/${encodeURIComponent(input.rideId)}/release`,
        {
          method: 'POST',
          body: {
            driverId: input.driverId,
            reason: input.reason,
            note: input.note,
            idempotencyKey: input.idempotencyKey,
          },
        },
      ),
    startHeading: (input) =>
      httpClient.request<ScheduledRide>(
        `/driver/scheduled/${encodeURIComponent(input.rideId)}/start-heading`,
        {
          method: 'POST',
          body: { driverId: input.driverId },
        },
      ),
    markArrived: (input) =>
      httpClient.request<ScheduledRide>(
        `/driver/scheduled/${encodeURIComponent(input.rideId)}/arrived`,
        {
          method: 'POST',
          body: { driverId: input.driverId },
        },
      ),
    completeRide: (input) =>
      httpClient.request<ScheduledRide>(
        `/driver/scheduled/${encodeURIComponent(input.rideId)}/complete`,
        {
          method: 'POST',
          body: { driverId: input.driverId, finalFarePaise: input.finalFarePaise },
        },
      ),
  };
}

export const schedulingApi: SchedulingApi = isMockBackend()
  ? mockSchedulingApi
  : createRealSchedulingApi();
