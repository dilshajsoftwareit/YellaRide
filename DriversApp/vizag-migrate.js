// Converts the Hyderabad mock data in src/ to Visakhapatnam (Vizag).
// Usage (from the project folder):  node vizag-migrate.js
// Commit or back up first. Re-running is safe: it finds nothing left to change.
const fs = require('fs');
const path = require('path');

const SRC = path.join(process.cwd(), 'src');

// [oldLat, oldLng, newLat, newLng, optional file filter]
const COORDS = [
  [17.4435, 78.3772, 17.7119, 83.3014, /locationService/], // default driver location = Vizag centre
  [17.4435, 78.3772, 17.789, 83.379],
  [17.445, 78.381, 17.789, 83.379],
  [17.443, 78.377, 17.7885, 83.3785],
  [17.441, 78.374, 17.786, 83.377],
  [17.417, 78.438, 17.72, 83.304],
  [17.434, 78.386, 17.7425, 83.3332],
  [17.437, 78.448, 17.7425, 83.3332],
  [17.462, 78.352, 17.7475, 83.3425],
  [17.452, 78.395, 17.7475, 83.3425],
  [17.429, 78.412, 17.726, 83.313],
  [17.425, 78.415, 17.7255, 83.314],
  [17.414, 78.463, 17.726, 83.313],
  [17.452, 78.368, 17.764, 83.34],
  [17.444, 78.366, 17.764, 83.34],
  [17.44, 78.348, 17.803, 83.36],
  [17.4401, 78.3489, 17.803, 83.36],
  [17.442, 78.356, 17.78, 83.377],
  [17.441, 78.392, 17.766, 83.359],
  [17.438, 78.394, 17.766, 83.359],
  [17.431, 78.404, 17.743, 83.339],
  [17.434, 78.401, 17.743, 83.339],
  [17.422, 78.445, 17.728, 83.305],
  [17.412, 78.448, 17.728, 83.305],
  [17.419, 78.444, 17.728, 83.305],
  [17.385, 78.486, 17.7217, 83.2897],
  [17.429, 78.452, 17.7388, 83.3118],
  [17.406, 78.472, 17.7335, 83.305],
  [17.4156, 78.4482, 17.728, 83.305],
  [17.4319, 78.4072, 17.726, 83.313],
  [17.4156, 78.4347, 17.728, 83.305],
  [17.4126, 78.4482, 17.726, 83.313],
  [17.4344, 78.5013, 17.7217, 83.2897],
  [17.2403, 78.4294, 17.7212, 83.2245],
  [17.4209, 78.3426, 17.803, 83.36],
  [17.4292, 78.4125, 17.7425, 83.3332],
];

// [old text, new text] - longest / most specific first.
const TEXT = [
  // scheduled rides
  ['HITEC City Mindspace Gate 2, Hyderabad', 'Rushikonda IT Park Gate 2, Visakhapatnam'],
  ['RGIA Shamshabad Terminal, Hyderabad', 'Visakhapatnam Airport Terminal, Visakhapatnam'],
  ['Banjara Hills Road No 12, Hyderabad', 'Siripuram Junction, Visakhapatnam'],
  ['Secunderabad Railway Station, Hyderabad', 'Visakhapatnam Railway Station, Visakhapatnam'],
  ['Gachibowli Financial District, Hyderabad', 'Madhurawada Junction, Visakhapatnam'],
  ['Jubilee Hills Checkpost, Hyderabad', 'MVP Colony Double Road, Visakhapatnam'],
  ['Opposite KBR Park Entrance', 'Opposite Siripuram Bus Stop'],
  ['Wipro Circle East Gate', 'Near Madhurawada Bus Stop'],
  ['distanceKm: 31.4', 'distanceKm: 17.6'],
  ['durationMinutes: 46', 'durationMinutes: 38'],
  ['distanceKm: 11.2', 'distanceKm: 6.8'],
  ['durationMinutes: 28', 'durationMinutes: 22'],
  ['distanceKm: 13.8', 'distanceKm: 8.9'],
  // next-ride preview
  ['Jubilee Hills Check Post, Hyderabad', 'Siripuram Junction, Visakhapatnam'],
  ['Banjara Hills Road No. 12, Hyderabad', 'Dwaraka Nagar Main Road, Visakhapatnam'],
  // landmarks
  ['Near Metro Pillar C1748', 'Near APIIC Bus Stop'],
  ['Near Metro Pillar 1732', 'Near APIIC Bus Stop'],
  ['Metro Pillar C1748', 'APIIC Bus Stop'],
  ["landmark: 'East Gate'", "landmark: 'Ropeway Entrance'"],
  ["landmark: 'Valet Bay 1'", "landmark: 'Near Rythu Bazaar'"],
  ["landmark: 'Exit B'", "landmark: 'Near Bus Stop'"],
  ["landmark: 'Apollo Bus Stop'", "landmark: 'Hanumanthawaka Bus Stop'"],
  // ride places
  ['Mindspace Building 9, HITEC City', 'Rushikonda IT Park Block 3, Madhurawada'],
  ['Cyber Towers Gate 2, HITEC City', 'Rushikonda IT Park Gate 2, Madhurawada'],
  ['Cyber Towers, HITEC City', 'Rushikonda IT Park, Madhurawada'],
  ['GVK One Mall, Banjara Hills', 'CMR Central Mall, Maharanipeta'],
  ['Inorbit Mall Entrance, Madhapur', 'MVP Double Road Entrance, MVP Colony'],
  ['Kondapur Botanical Garden Gate', 'Kailasagiri Hill Park Gate'],
  ['Jubilee Hills Check Post', 'Siripuram Junction'],
  ['Jubilee Hills Rd 36', 'Siripuram Main Road'],
  ['Jubilee Hills Rd 10', 'Hanumanthawaka Junction'],
  ['Kothaguda X Roads', 'Yendada Junction'],
  ['Financial District Waverock', 'Madhurawada Junction'],
  ['Panjagutta Metro Station', 'Dwaraka Nagar Main Road'],
  ['Abids GPO Circle', 'Visakhapatnam Railway Station'],
  ['Madhapur Metro Station', 'Sagar Nagar Junction'],
  ['Banjara Hills Rd 1', 'Maharanipeta Main Road'],
  ['Peddamma Gudi Temple', 'Hanumanthawaka Junction'],
  ['Panjagutta Circle', 'Dwaraka Nagar Main Road'],
  ['Ameerpet X Roads', 'MVP Colony Double Road'],
  ['Khairatabad Metro', 'Siripuram Junction'],
  ['Panjagutta Central', 'Seethammadhara Junction'],
  ['Lakdikapul Junction', 'Asilmetta Junction'],
  ['Gachibowli Circle', 'Madhurawada Junction'],
  ['Durgam Cheruvu Metro', 'Yendada Junction'],
  ['Mindspace Gate 1', 'IT Park Gate 1'],
  ['IIIT Hyderabad Gate', 'GITAM University Gate'],
  ['Inorbit Mall', 'MVP Double Road'],
  ['Jubilee Enclave', 'Kailasagiri Hill Park Gate'],
  // hotspots, wallet and notifications
  ['HITEC City Mindspace', 'Madhurawada IT Park'],
  ['Banjara Hills Rd 12', 'Dwaraka Nagar'],
  ['HITEC/Gachibowli', 'Madhurawada/Rushikonda'],
  ['Peak surge active in HITEC City', 'Peak surge active in Madhurawada'],
  ['near Mindspace & Cyber Towers', 'near Rushikonda IT Park & Beach Road'],
  ['Waiting near Metro Pillar C1748.', 'Waiting near the IT Park bus stop.'],
  ['Ride #901 • Jubilee Hills', 'Ride #901 • Siripuram'],
  ['Ride #900 • Waverock', 'Ride #900 • Madhurawada'],
  ['ORR toll', 'NH-16 toll'],
  ['Outer Ring Road toll verified by Ops', 'NH-16 toll verified by Ops'],
  ['Madhapur HITEC City', 'MVP Colony'],
  // wallet routes
  ['HITEC City -> RGIA Airport', 'Madhurawada -> Vizag Airport'],
  ['Madhapur -> Jubilee Hills', 'Rushikonda -> Siripuram'],
  ['Gachibowli -> Banjara Hills', 'MVP Colony -> Dwaraka Nagar'],
  ['Kondapur -> Begumpet', 'Sagar Nagar -> Maharanipeta'],
  ['Kukatpally -> Secunderabad Stn', 'Gajuwaka -> Railway Station'],
  ['Ameerpet -> Charminar', 'Seethammadhara -> RK Beach'],
  ['Financial Dist -> Mindspace', 'Yendada -> Rushikonda IT Park'],
  ['Miyapur -> Somajiguda', 'NAD Junction -> Siripuram'],
  ['LB Nagar -> Uppal X Roads', 'Gopalapatnam -> Simhachalam'],
  ['Dilsukhnagar -> Panjagutta', 'Pendurthi -> Asilmetta'],
  // KYC mock addresses
  ['Madhapur, HITEC City, Hyderabad, Telangana - 500081', 'MVP Colony, Visakhapatnam, Andhra Pradesh - 530017'],
  ['Madhapur, HITEC City, Hyderabad - 500081', 'MVP Colony, Visakhapatnam - 530017'],
  ['RTA Khairatabad', 'RTA Visakhapatnam'],
  // code names, plates and city (last)
  ['DEFAULT_HYDERABAD_COORDS', 'DEFAULT_VIZAG_COORDS'],
  ['TS09', 'AP31'],
  ['Hyderabad', 'Visakhapatnam'],
];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'node_modules') walk(p, out);
    } else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const num = (n) => String(n).replace('.', '\\.');
let changedFiles = 0;
for (const file of walk(SRC)) {
  let s = fs.readFileSync(file, 'utf8');
  const before = s;
  for (const [oLat, oLng, nLat, nLng, only] of COORDS) {
    if (only && !only.test(file)) continue;
    const re = new RegExp(
      `latitude:\\s*${num(oLat)},(\\s*)longitude:\\s*${num(oLng)}(?![0-9])`,
      'g',
    );
    s = s.replace(re, `latitude: ${nLat},$1longitude: ${nLng}`);
  }
  for (const [a, b] of TEXT) s = s.split(a).join(b);
  if (s !== before) {
    fs.writeFileSync(file, s);
    changedFiles++;
    console.log('updated', path.relative(process.cwd(), file));
  }
}
console.log(`\nDone. ${changedFiles} file(s) updated.`);
console.log('Still mentioning old Hyderabad places? Run:');
console.log('  findstr /s /i /n "hitec gachibowli banjara madhapur jubilee secunderabad 78\\.[34]" src\\*.ts src\\*.tsx');
