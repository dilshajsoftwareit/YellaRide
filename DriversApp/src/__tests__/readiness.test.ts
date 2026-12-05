import { evaluateGoOnlineReadiness } from '../utils/readiness';

describe('evaluateGoOnlineReadiness', () => {
  test('allows going online only when GPS enabled, permission granted, and internet online', () => {
    expect(
      evaluateGoOnlineReadiness({ gpsEnabled: true, permissionGranted: true, online: true }),
    ).toEqual({
      gps: { ok: true },
      internet: { ok: true },
      canGoOnline: true,
    });
  });

  test('fails GPS check when location services are disabled', () => {
    const res = evaluateGoOnlineReadiness({
      gpsEnabled: false,
      permissionGranted: true,
      online: true,
    });
    expect(res.gps).toEqual({ ok: false, reason: 'gps_off' });
    expect(res.internet.ok).toBe(true);
    expect(res.canGoOnline).toBe(false);
  });

  test('fails GPS check when foreground location permission is denied', () => {
    const res = evaluateGoOnlineReadiness({
      gpsEnabled: true,
      permissionGranted: false,
      online: true,
    });
    expect(res.gps).toEqual({ ok: false, reason: 'permission_denied' });
    expect(res.canGoOnline).toBe(false);
  });

  test('fails internet check when offline', () => {
    const res = evaluateGoOnlineReadiness({
      gpsEnabled: true,
      permissionGranted: true,
      online: false,
    });
    expect(res.gps.ok).toBe(true);
    expect(res.internet).toEqual({ ok: false, reason: 'no_internet' });
    expect(res.canGoOnline).toBe(false);
  });
});
