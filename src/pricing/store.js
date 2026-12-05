export const KEY = 'yellaride_pricing';
export const VEHICLES = ['Bike', 'Auto', 'Car'];

const rate = (base, km, min, minFare, cancel) => ({
  base, km, min, minFare, cancel, wait: 1,
  night: 1.25, nightStart: '22:00', nightEnd: '06:00', surge: 1,
});

export const newCity = () => ({
  rates: {
    Bike: rate(20, 7, 0.5, 30, 10),
    Auto: rate(30, 12, 1, 50, 20),
    Car: rate(50, 16, 2, 100, 40),
  },
  plan: { model: 'commission', value: 15 },
});

export const defaults = {
  cities: {
    Visakhapatnam: { ...newCity(), plan: { model: 'pass', value: 29 } },
    Hyderabad: newCity(),
  },
  promos: [
    { code: 'WELCOME50', percent: 50, max: 60, city: 'All', expiry: '2026-12-31', limit: 1, active: true },
  ],
  incentives: [
    { name: '10 rides bonus', type: 'Driver incentive', target: '10 rides in a day', reward: 100, active: true },
    { name: 'Refer a driver', type: 'Referral bonus', target: 'Friend completes 5 rides', reward: 200, active: true },
  ],
  history: [],
};

export function load() {
  try {
    const data = { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) };
    // Pricing saved earlier used the name "Cab"
    Object.values(data.cities).forEach(({ rates }) => {
      if (rates.Cab) {
        rates.Car = rates.Cab;
        delete rates.Cab;
      }
    });
    return data;
  } catch {
    return defaults;
  }
}

export const today = () => new Date().toLocaleDateString('en-CA');

export const isNight = (time, r) =>
  r.nightStart > r.nightEnd
    ? time >= r.nightStart || time < r.nightEnd
    : time >= r.nightStart && time < r.nightEnd;

// The higher of night or demand surge applies (they do not stack)
export function calcFare(r, { km, mins, waiting, time, toll }, promo) {
  const subtotal = r.base + km * r.km + mins * r.min + waiting * r.wait;
  const multiplier = Math.max(isNight(time, r) ? r.night : 1, r.surge);
  const fare = Math.max(r.minFare, subtotal * multiplier);
  const discount = promo ? Math.min((fare * promo.percent) / 100, promo.max) : 0;
  return { fare, multiplier, discount, total: fare - discount + toll };
}
