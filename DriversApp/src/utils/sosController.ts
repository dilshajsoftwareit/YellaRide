import { SUPPORT_CONTACTS } from '../config/policy';

export type SosDispatchStatus = 'idle' | 'sending' | 'sent' | 'failed';

export interface SosDispatchResult {
  status: 'sent' | 'failed';
  holding: false;
  incidentId?: string;
  errorMessage?: string;
}

export async function dispatchSosAlert(input: {
  rideId?: string;
  coords: { latitude: number; longitude: number };
  triggerSos: (
    rideId: string | undefined,
    coords: { latitude: number; longitude: number },
  ) => Promise<{ incidentId: string }>;
}): Promise<SosDispatchResult> {
  try {
    const res = await input.triggerSos(input.rideId, input.coords);
    if (!res || !res.incidentId) {
      return {
        status: 'failed',
        holding: false,
        errorMessage: 'Emergency service did not return an incident confirmation ID.',
      };
    }
    return {
      status: 'sent',
      holding: false,
      incidentId: res.incidentId,
    };
  } catch (err) {
    return {
      status: 'failed',
      holding: false,
      errorMessage:
        err instanceof Error && err.message
          ? err.message
          : 'Could not reach the SOS backend. Call 112 directly or retry.',
    };
  }
}

export interface SosLocationSharePayload {
  isLiveTripLink: boolean;
  labelKey: 'safety.shareLiveTrip' | 'safety.shareStaticSnapshot';
  message: string;
  url: string;
}

export async function buildSosSharePayload(input: {
  rideId?: string;
  coords: { latitude: number; longitude: number };
  shareLiveTrip: (rideId: string) => Promise<{ shareUrl: string }>;
}): Promise<SosLocationSharePayload> {
  if (input.rideId) {
    try {
      const res = await input.shareLiveTrip(input.rideId);
      if (res?.shareUrl) {
        return {
          isLiveTripLink: true,
          labelKey: 'safety.shareLiveTrip',
          url: res.shareUrl,
          message: `EMERGENCY: Track my active YellaRide trip live: ${res.shareUrl} (or dial ${SUPPORT_CONTACTS.sosEmergencyNumber})`,
        };
      }
    } catch {
      // Fall back honestly to static coordinates if live share API fails.
    }
  }

  const staticUrl = `https://maps.google.com/?q=${input.coords.latitude},${input.coords.longitude}`;
  return {
    isLiveTripLink: false,
    labelKey: 'safety.shareStaticSnapshot',
    url: staticUrl,
    message: `EMERGENCY: My last recorded GPS snapshot (static map link, not live tracking): ${staticUrl}`,
  };
}
