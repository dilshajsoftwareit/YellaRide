/* ==========================================================================
   YellaRide Live Pricing Store
   Reads the saved Pricing & Configuration (yellaride_pricing_configuration_v3)
   so newly simulated rides & parcels use live Admin-configured fares,
   commissions, GST, and parcel slabs while past completed records stay locked.
   ========================================================================== */

export const PRICING_STORAGE_KEY = 'yellaride_pricing_configuration_v3';

export const DEFAULT_PRICING = {
  city: 'Visakhapatnam',
  vehicles: {
    'Bike': { base: 25, km: 8, minute: 1, min: 25, cancel: 10, commission: 15 },
    'Bike Lite': { base: 20, km: 7, minute: 0.8, min: 20, cancel: 10, commission: 14 },
    'Auto': { base: 40, km: 12, minute: 1.5, min: 40, cancel: 15, commission: 15 },
    'Auto Priority': { base: 55, km: 14, minute: 1.5, min: 55, cancel: 20, commission: 16 },
    'Shared Autos': { base: 20, km: 6, minute: 0.5, min: 20, cancel: 10, commission: 12 },
    'Cab Premium': { base: 95, km: 20, minute: 2.5, min: 100, cancel: 30, commission: 18 }
  },
  parcels: {
    enabled: true,
    extraWaitPerMin: 2,
    bikeCancelFee: 20,
    autoCancelFee: 30,
    fragileFee: 15,
    slabs: {
      u2: { base: 35, km: 8, weightFee: 0, min: 40, freeWait: 5, commission: 15 },
      '2to5': { base: 45, km: 9, weightFee: 10, min: 55, freeWait: 5, commission: 15 },
      '5to10': { base: 55, km: 10, weightFee: 20, min: 70, freeWait: 5, commission: 15 },
      '10to30': { base: 80, km: 14, weightFee: 30, min: 100, freeWait: 10, commission: 12 }
    }
  },
  surge: { enabled: true, min: 1.1, max: 2.5 },
  other: { gst: 18 }
};

export function readActivePricing() {
  try {
    const raw = JSON.parse(localStorage.getItem(PRICING_STORAGE_KEY));
    if (!raw?.vehicles) return DEFAULT_PRICING;
    return {
      ...DEFAULT_PRICING,
      ...raw,
      vehicles: { ...DEFAULT_PRICING.vehicles, ...raw.vehicles },
      parcels: {
        ...DEFAULT_PRICING.parcels,
        ...(raw.parcels || {}),
        slabs: {
          ...DEFAULT_PRICING.parcels.slabs,
          ...(raw.parcels?.slabs || {})
        }
      },
      surge: { ...DEFAULT_PRICING.surge, ...(raw.surge || {}) },
      other: { ...DEFAULT_PRICING.other, ...(raw.other || {}) }
    };
  } catch {
    return DEFAULT_PRICING;
  }
}

export function slabKeyFromWeightLabel(weightSlab) {
  if (weightSlab === 'Up to 2 kg') return 'u2';
  if (weightSlab === '2 to 5 kg') return '2to5';
  if (weightSlab === '5 to 10 kg') return '5to10';
  return '10to30';
}

export function calculateLiveRideFare(vehicleName = 'Bike', distanceKm = 6, durationMin = 14) {
  const cfg = readActivePricing();
  const key = cfg.vehicles[vehicleName]
    ? vehicleName
    : vehicleName === 'Cab'
      ? 'Cab Premium'
      : 'Bike';
  const rate = cfg.vehicles[key] || DEFAULT_PRICING.vehicles.Bike;

  const base = Number(rate.base || 0);
  const distanceCharge = Math.round(distanceKm * Number(rate.km || 0) + durationMin * Number(rate.minute || 0));
  const taxableFare = Math.max(Number(rate.min || base), base + distanceCharge);
  const gstPct = Number(cfg.other?.gst ?? 18);
  const tax = Math.round(taxableFare * (gstPct / 100));
  const fare = taxableFare + tax;
  const commissionPct = Number(rate.commission ?? 15);
  const commission = Math.round(taxableFare * (commissionPct / 100));
  const earnings = Math.max(0, taxableFare - commission);

  return {
    vehicleKey: key,
    base,
    distance: distanceCharge,
    taxableFare,
    tax,
    gstPct,
    fare,
    commissionPct,
    commission,
    earnings
  };
}

export function calculateLiveParcelFare(weightSlab = 'Up to 2 kg', distanceKm = 5, fragile = false) {
  const cfg = readActivePricing();
  const slabKey = slabKeyFromWeightLabel(weightSlab);
  const slab = cfg.parcels.slabs[slabKey] || DEFAULT_PRICING.parcels.slabs.u2;

  const base = Number(slab.base || 0);
  const distCharge = Math.round(distanceKm * Number(slab.km || 0));
  const weightFee = Number(slab.weightFee || 0);
  const fragileAdd = fragile ? Number(cfg.parcels.fragileFee || 0) : 0;
  const subtotal = Math.max(Number(slab.min || base), base + distCharge + weightFee + fragileAdd);
  const gstPct = Number(cfg.other?.gst ?? 18);
  const tax = Math.round(subtotal * (gstPct / 100));
  const fare = subtotal + tax;
  const commissionPct = Number(slab.commission ?? 15);

  return {
    slabKey,
    subtotal,
    tax,
    gstPct,
    fare,
    commissionPct,
    commission: Math.round(subtotal * (commissionPct / 100)),
    driverShare: Math.max(0, subtotal - Math.round(subtotal * (commissionPct / 100)))
  };
}
