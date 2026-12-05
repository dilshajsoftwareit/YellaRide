import { COMMISSION_POLICY, SECURITY_POLICY, WALLET_POLICY } from '../config/policy';
import { computePeriodMetrics } from '../store/walletPrototypeStore';
import { calculateFareBreakdown } from '../utils/fare';
import { getIndiaDayKey } from '../utils/istDate';
import { isValidDob, isValidUpiId, isValidVehicleReg } from '../utils/validators';
import { getDateGroupLabel } from '../utils/walletCalculator';

describe('Phase 0 Group A — config, dates, validators', () => {
  test('F-04/policy: central policy defaults match finance decisions', () => {
    expect(COMMISSION_POLICY.commissionPct).toBe(20);
    expect(COMMISSION_POLICY.commissionRate).toBe(0.2);
    expect(COMMISSION_POLICY.gstPct).toBe(18);
    expect(COMMISSION_POLICY.tdsWithPanPct).toBe(0.1);
    expect(COMMISSION_POLICY.tdsNoPanPct).toBe(5);
    expect(WALLET_POLICY.holdHours).toBe(0);
    expect(SECURITY_POLICY.maxRidePinAttempts).toBe(3);

    const defaultCab = calculateFareBreakdown({
      vehicleType: 'cab',
      distanceKm: 10,
      durationMinutes: 20,
    });
    // base 50 + dist 160 + time 40 = 250; default 20% = 50
    expect(defaultCab.platformCommission).toBe(50);
  });

  test('F-15: IST day boundaries treat 18:30Z+ as next calendar day in Asia/Kolkata', () => {
    const nowRef = new Date('2026-06-10T23:45:00.000Z'); // 2026-06-11 05:15 IST
    const istTodayEarlyMorning = '2026-06-10T18:45:00.000Z'; // 2026-06-11 00:15 IST
    const istYesterdayLateNight = '2026-06-10T18:20:00.000Z'; // 2026-06-10 23:50 IST

    expect(getIndiaDayKey(istTodayEarlyMorning)).toBe('2026-06-11');
    expect(getIndiaDayKey(istYesterdayLateNight)).toBe('2026-06-10');
    expect(getDateGroupLabel(istTodayEarlyMorning, nowRef)).toBe('Today');
    expect(getDateGroupLabel(istYesterdayLateNight, nowRef)).toBe('Yesterday');

    const metrics = computePeriodMetrics(
      [
        {
          id: 'r1',
          dateIso: istTodayEarlyMorning,
          routeShort: 'A -> B',
          paymentMode: 'ONLINE',
          farePaise: 10000,
          commissionPct: 20,
          commissionPaise: 2000,
          gstPct: 18,
          gstPaise: 360,
          tdsPct: 0.1,
          tdsPaise: 10,
          netEffectPaise: 7630,
          holdStatus: 'RELEASED',
          relatedLedgerIds: [],
        },
        {
          id: 'r2',
          dateIso: istYesterdayLateNight,
          routeShort: 'A -> C',
          paymentMode: 'ONLINE',
          farePaise: 20000,
          commissionPct: 20,
          commissionPaise: 4000,
          gstPct: 18,
          gstPaise: 720,
          tdsPct: 0.1,
          tdsPaise: 20,
          netEffectPaise: 15260,
          holdStatus: 'RELEASED',
          relatedLedgerIds: [],
        },
      ],
      [],
      1,
      nowRef.getTime(),
    );
    expect(metrics.rideCount).toBe(1);
    expect(metrics.earnedPaise).toBe(10000);
  });

  test('F-26: isValidDob enforces exact month/day for minimum age 18 and max age 90', () => {
    const refDate = new Date('2026-05-10T10:00:00.000Z'); // 10 May 2026 IST
    expect(isValidDob('2008-05-11', refDate)).toBe(false); // 17y 364d -> rejected
    expect(isValidDob('2008-12-31', refDate)).toBe(false); // same birth year, later month -> rejected
    expect(isValidDob('2008-05-10', refDate)).toBe(true); // turns 18 today -> accepted
    expect(isValidDob('10/05/2008', refDate)).toBe(true);
    expect(isValidDob('1936-05-10', refDate)).toBe(true); // exact 90 -> accepted
    expect(isValidDob('1935-05-09', refDate)).toBe(false); // 91 -> rejected
  });

  test('F-35: isValidVehicleReg accepts standard state plates and MoRTH BH-series plates', () => {
    expect(isValidVehicleReg('22BH1234AA')).toBe(true);
    expect(isValidVehicleReg('22 BH 1234 AA')).toBe(true);
    expect(isValidVehicleReg('23BH5678Z')).toBe(true);
    expect(isValidVehicleReg('TS09EF4821')).toBe(true);
    expect(isValidVehicleReg('22XY1234AA')).toBe(false);
    expect(isValidVehicleReg('22BH123AA')).toBe(false);
  });

  test('F-17: UPI validation accepts @axl/@upi/@apl and other valid handles', () => {
    expect(isValidUpiId('ramesh.driver@axl')).toBe(true);
    expect(isValidUpiId('ramesh.driver@upi')).toBe(true);
    expect(isValidUpiId('ramesh.driver@apl')).toBe(true);
    expect(isValidUpiId('ramesh.driver@ybl')).toBe(true);
    expect(isValidUpiId('ramesh.driver@okicici')).toBe(true);
    expect(isValidUpiId('a@upi')).toBe(false);
    expect(isValidUpiId('invalid-upi')).toBe(false);
  });
});
