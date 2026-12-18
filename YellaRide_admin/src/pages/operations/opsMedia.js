// Deterministic profile photo helpers matching Admin Drivers & Passengers pages

const DRIVER_PORTRAITS = [11, 22, 33, 44, 55, 66, 32, 41, 52, 61, 71, 18, 29, 36, 48];
const PASSENGER_PORTRAITS = [
  { gender: 'women', num: 12 },
  { gender: 'men', num: 13 },
  { gender: 'women', num: 47 },
  { gender: 'men', num: 14 },
  { gender: 'women', num: 44 },
  { gender: 'men', num: 15 },
  { gender: 'women', num: 45 },
  { gender: 'men', num: 16 },
  { gender: 'women', num: 46 },
  { gender: 'men', num: 17 },
  { gender: 'women', num: 48 },
  { gender: 'men', num: 18 }
];

const FEMALE_NAMES = /priya|ananya|sneha|meghana|deepa|anitha|mounika|lavanya|divya|swetha|neha|swathi|pooja|meera|anjali/i;

function hashText(str = '') {
  let h = 7;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) % 997;
  }
  return Math.abs(h);
}

export function normalizeVehicleName(vehicle) {
  const raw = String(vehicle || '').trim();
  if (/^car$/i.test(raw) || /^cab$/i.test(raw) || /^sedan$/i.test(raw)) return 'Cab';
  if (/^auto/i.test(raw)) return 'Auto';
  if (/^bike/i.test(raw) || /^moto/i.test(raw)) return 'Bike';
  return raw || 'Cab';
}

export function personPhotoUrl(name, role = 'passenger', customPhoto) {
  if (customPhoto) return customPhoto;
  const key = String(name || 'User');
  const idx = hashText(key);
  if (role === 'driver') {
    const id = DRIVER_PORTRAITS[idx % DRIVER_PORTRAITS.length];
    return `https://randomuser.me/api/portraits/men/${id}.jpg`;
  }
  const slot = PASSENGER_PORTRAITS[idx % PASSENGER_PORTRAITS.length];
  const gender = FEMALE_NAMES.test(key) ? 'women' : slot.gender;
  return `https://randomuser.me/api/portraits/${gender}/${slot.num}.jpg`;
}

export function personInitials(name = '') {
  return (
    String(name)
      .split(/\s+/)
      .filter(Boolean)
      .map(w => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U'
  );
}
