import { DEFAULT_WALLET_CONFIG } from '../mock/wallet/config';
import { FareBreakdown, VehicleType } from '../types';
import { calculateRideSettlement } from './walletCalculator';

export interface FareInput {
  vehicleType: VehicleType;
  distanceKm: number;
  durationMinutes: number;
  surgeMultiplier?: number;
  tipAmount?: number;
  commissionRate?: number;
  hasPan?: boolean;
}

const VEHICLE_RATES: Record<
  VehicleType,
  { baseFare: number; perKm: number; perMin: number; minFare: number }
> = {
  bike: { baseFare: 20, perKm: 7, perMin: 1, minFare: 30 },
  auto: { baseFare: 30, perKm: 12, perMin: 1.5, minFare: 45 },
  cab: { baseFare: 50, perKm: 16, perMin: 2, minFare: 80 },
};

export function calculateFareBreakdown(input: FareInput): FareBreakdown {
  const rates = VEHICLE_RATES[input.vehicleType];
  const distanceKm = Math.max(0, input.distanceKm);
  const durationMinutes = Math.max(0, input.durationMinutes);
  const surgeMultiplier = Math.max(1, input.surgeMultiplier ?? 1);
  const tipAmount = Math.max(0, Math.round(input.tipAmount ?? 0));

  const baseFare = rates.baseFare;
  const distanceFare = Math.round(distanceKm * rates.perKm);
  const timeFare = Math.round(durationMinutes * rates.perMin);
  const subtotal = Math.max(rates.minFare, baseFare + distanceFare + timeFare);
  const surgeAmount = surgeMultiplier > 1 ? Math.round(subtotal * (surgeMultiplier - 1)) : 0;
  const grossBeforeTip = subtotal + surgeAmount;
  const grossTotal = grossBeforeTip + tipAmount;

  // When explicit commissionRate is passed (custom overrides/tests), preserve direct percentage math.
  if (input.commissionRate !== undefined) {
    const commissionRate = Math.min(0.4, Math.max(0, input.commissionRate));
    const platformCommission = Math.round(grossBeforeTip * commissionRate);
    const netEarnings = grossTotal - platformCommission;
    return {
      baseFare,
      distanceFare,
      timeFare,
      surgeAmount,
      tipAmount,
      platformCommission,
      gstOnCommission: 0,
      tdsAmount: 0,
      netEarnings,
      grossTotal,
      grossPaise: grossTotal * 100,
      commissionPaise: platformCommission * 100,
      gstPaise: 0,
      tdsPaise: 0,
      netPaise: netEarnings * 100,
    };
  }

  // Standard path: derive commission + GST + TDS + net from ONE policy & paise settlement formula.
  const settlement = calculateRideSettlement({
    farePaise: Math.round(grossTotal * 100),
    paymentMode: 'ONLINE',
    config: DEFAULT_WALLET_CONFIG,
    hasPan: input.hasPan ?? true,
  });

  return {
    baseFare,
    distanceFare,
    timeFare,
    surgeAmount,
    tipAmount,
    platformCommission: settlement.commissionPaise / 100,
    gstOnCommission: settlement.gstOnCommissionPaise / 100,
    tdsAmount: settlement.tdsPaise / 100,
    netEarnings: settlement.netPaise / 100,
    grossTotal,
    grossPaise: settlement.farePaise,
    commissionPaise: settlement.commissionPaise,
    gstPaise: settlement.gstOnCommissionPaise,
    tdsPaise: settlement.tdsPaise,
    netPaise: settlement.netPaise,
  };
}
