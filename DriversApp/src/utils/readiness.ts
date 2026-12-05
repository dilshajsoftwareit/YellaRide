export interface ReadinessInput {
  gpsEnabled: boolean;
  permissionGranted: boolean;
  online: boolean;
}

export interface ReadinessRowResult {
  ok: boolean;
  reason?: 'gps_off' | 'permission_denied' | 'no_internet';
}

export interface ReadinessEvaluation {
  gps: ReadinessRowResult;
  internet: ReadinessRowResult;
  canGoOnline: boolean;
}

export function evaluateGoOnlineReadiness(input: ReadinessInput): ReadinessEvaluation {
  const gps: ReadinessRowResult = !input.gpsEnabled
    ? { ok: false, reason: 'gps_off' }
    : !input.permissionGranted
      ? { ok: false, reason: 'permission_denied' }
      : { ok: true };

  const internet: ReadinessRowResult = input.online
    ? { ok: true }
    : { ok: false, reason: 'no_internet' };

  return {
    gps,
    internet,
    canGoOnline: gps.ok && internet.ok,
  };
}
