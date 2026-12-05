// src/config/pricing.js
// Fare settings shared by Pricing & Configuration and Payments & Earnings.
// BACKEND: GET /api/pricing and PUT /api/pricing replace getPricing() and savePricing().

const PRICING_KEY = 'yellaride_pricing';

export const VEHICLES = ['Bike', 'Auto', 'Car'];

export const DEFAULT_PRICING = {
  commission: 15, // percent kept by YellaRide
  vehicles: {
    Bike: { baseFare: 20, perKm: 8,  perMinute: 1,   minimumFare: 35 },
    Auto: { baseFare: 30, perKm: 12, perMinute: 2,   minimumFare: 50 },
    Car:  { baseFare: 50, perKm: 15, perMinute: 2.5, minimumFare: 80 }
  },
  updatedBy: null,
  updatedAt: null
};

export function getPricing() {
  try {
    const saved = JSON.parse(localStorage.getItem(PRICING_KEY));
    if (saved && saved.vehicles && typeof saved.commission === 'number') {
      return {
        ...DEFAULT_PRICING,
        ...saved,
        vehicles: { ...DEFAULT_PRICING.vehicles, ...saved.vehicles }
      };
    }
  } catch {
    // fall through to the defaults
  }
  return structuredClone(DEFAULT_PRICING);
}

export function savePricing(pricing) {
  localStorage.setItem(PRICING_KEY, JSON.stringify(pricing));
}

export function resetPricing() {
  localStorage.removeItem(PRICING_KEY);
}

const round2 = (n) => Math.round(n * 100) / 100;

// Fare for one trip, and how it is split between YellaRide and the driver
export function estimateFare(pricing, vehicle, km, minutes) {
  const v = pricing.vehicles[vehicle];
  const raw = v.baseFare + v.perKm * km + v.perMinute * minutes;
  const fare = round2(Math.max(v.minimumFare, raw));
  const commission = round2((fare * pricing.commission) / 100);

  return {
    fare,
    commission,
    driver: round2(fare - commission),
    minimumApplied: raw < v.minimumFare
  };
}