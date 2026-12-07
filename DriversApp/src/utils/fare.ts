import { SHARED_RIDE_POLICY } from '../config/policy';
import { DEFAULT_WALLET_CONFIG } from '../mock/wallet/config';
import { FareBreakdown, SharedVehicleType, VehicleType } from '../types';
import { calculateRideSettlement } from './walletCalculator';

export interface FareInput {
  vehicleType: VehicleType;
  distanceKm: number;
  durationMinutes: number;
  surgeMultiplier?: number;
  tipAmount?: number;
  commissionRate?: number;
  commissionDiscountPct?: number;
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
    commissionDiscountPct: input.commissionDiscountPct,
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

/**
 * Only auto and cab vehicles are eligible for shared rides. Bike never receives shared rides.
 */
export function isVehicleEligibleForShared(
  vehicleType?: VehicleType | null,
): vehicleType is SharedVehicleType {
  return vehicleType === 'auto' || vehicleType === 'cab';
}

/**
 * Splits an integer paise total across N equal parts or weighted parts with zero rounding loss.
 * Any remainder paise are distributed deterministically (+1 paise) starting at index 0.
 */
export function splitFarePaise(totalPaise: number, weightsOrCount: number | number[]): number[] {
  const safeTotal = Math.max(0, Math.round(totalPaise));
  const weights =
    typeof weightsOrCount === 'number'
      ? Array.from({ length: Math.max(0, Math.floor(weightsOrCount)) }, () => 1)
      : weightsOrCount.map((w) => Math.max(0, w));

  if (weights.length === 0) return [];
  const weightSum = weights.reduce((acc, w) => acc + w, 0);
  if (weightSum <= 0) {
    const equal = Math.floor(safeTotal / weights.length);
    const rem = safeTotal - equal * weights.length;
    return weights.map((_, idx) => equal + (idx < rem ? 1 : 0));
  }

  const shares = weights.map((w) => Math.floor((safeTotal * w) / weightSum));
  let remainder = safeTotal - shares.reduce((acc, v) => acc + v, 0);
  let idx = 0;
  while (remainder > 0) {
    shares[idx % shares.length] += 1;
    remainder -= 1;
    idx += 1;
  }
  return shares;
}

export interface SharedPassengerFareResult {
  grossBeforeDiscountPaise: number;
  discountedFarePaise: number;
  commissionPaise: number;
  gstPaise: number;
  tdsPaise: number;
  netPaise: number;
}

export interface SharedFareSummary {
  vehicleType: SharedVehicleType;
  sharedDiscountPercent: number;
  passengers: SharedPassengerFareResult[];
  totalFarePaise: number;
  totalCommissionPaise: number;
  totalGstPaise: number;
  totalTdsPaise: number;
  sharedBonusPaise: number;
  driverNetPaise: number;
}

/**
 * Computes per-passenger split fares after shared discount, applies commission/GST/TDS per passenger
 * using the central settlement formula, and adds optional DEMO shared bonus.
 */
export function calculateSharedFareBreakdown(input: {
  vehicleType: SharedVehicleType;
  passengerBaseGrossPaise: number[];
  sharedDiscountPercent?: number;
  commissionDiscountPct?: number;
  hasPan?: boolean;
  sharedBonusPaise?: number;
}): SharedFareSummary {
  const discountPct = Math.min(
    50,
    Math.max(0, input.sharedDiscountPercent ?? SHARED_RIDE_POLICY.sharedDiscountPercent),
  );
  const passengers: SharedPassengerFareResult[] = input.passengerBaseGrossPaise.map((raw) => {
    const grossBeforeDiscountPaise = Math.max(0, Math.round(raw));
    const discountedFarePaise = Math.round((grossBeforeDiscountPaise * (100 - discountPct)) / 100);
    const settlement = calculateRideSettlement({
      farePaise: discountedFarePaise,
      paymentMode: 'ONLINE',
      config: DEFAULT_WALLET_CONFIG,
      hasPan: input.hasPan ?? true,
      commissionDiscountPct: input.commissionDiscountPct,
    });
    return {
      grossBeforeDiscountPaise,
      discountedFarePaise,
      commissionPaise: settlement.commissionPaise,
      gstPaise: settlement.gstOnCommissionPaise,
      tdsPaise: settlement.tdsPaise,
      netPaise: settlement.netPaise,
    };
  });

  const totalFarePaise = passengers.reduce((s, p) => s + p.discountedFarePaise, 0);
  const totalCommissionPaise = passengers.reduce((s, p) => s + p.commissionPaise, 0);
  const totalGstPaise = passengers.reduce((s, p) => s + p.gstPaise, 0);
  const totalTdsPaise = passengers.reduce((s, p) => s + p.tdsPaise, 0);
  const baseNetPaise = passengers.reduce((s, p) => s + p.netPaise, 0);
  const extraCoRiders = Math.max(0, passengers.length - 1);
  const sharedBonusPaise =
    input.sharedBonusPaise ??
    extraCoRiders * SHARED_RIDE_POLICY.sharedDriverBonusPerExtraPassengerPaise;

  return {
    vehicleType: input.vehicleType,
    sharedDiscountPercent: discountPct,
    passengers,
    totalFarePaise,
    totalCommissionPaise,
    totalGstPaise,
    totalTdsPaise,
    sharedBonusPaise,
    driverNetPaise: baseNetPaise + sharedBonusPaise,
  };
}
