import { calculateFareBreakdown } from '../utils/fare';

describe('calculateFareBreakdown', () => {
  test('calculates cab fare with surge, tip, commission, and net earnings', () => {
    const result = calculateFareBreakdown({
      vehicleType: 'cab',
      distanceKm: 10,
      durationMinutes: 20,
      surgeMultiplier: 1.2,
      tipAmount: 30,
      commissionRate: 0.15,
    });

    // base 50 + distance 160 + time 40 = 250; surge 20% = 50 -> grossBeforeTip 300
    expect(result.baseFare).toBe(50);
    expect(result.distanceFare).toBe(160);
    expect(result.timeFare).toBe(40);
    expect(result.surgeAmount).toBe(50);
    expect(result.tipAmount).toBe(30);
    expect(result.platformCommission).toBe(45);
    expect(result.grossTotal).toBe(330);
    expect(result.netEarnings).toBe(285);
  });

  test('enforces minimum fare for short bike trips matching commissionPolicy settlement', () => {
    const result = calculateFareBreakdown({
      vehicleType: 'bike',
      distanceKm: 0.5,
      durationMinutes: 2,
    });

    expect(result.grossTotal).toBeGreaterThanOrEqual(30);
    expect(result.netPaise).toBe(
      (result.grossPaise ?? 0) -
        (result.commissionPaise ?? 0) -
        (result.gstPaise ?? 0) -
        (result.tdsPaise ?? 0),
    );
    expect(result.netEarnings).toBe((result.netPaise ?? 0) / 100);
  });
});
