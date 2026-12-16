// Second pass: the last few Hyderabad leftovers. Run from the project folder: node vizag-fix2.js
const fs = require('fs');
const path = require('path');
const edits = [
  ['src/components/MockMap.tsx', "'HITEC City, Visakhapatnam'", "'Beach Road, Visakhapatnam'"],
  ['src/mock/wallet/disputesAndOps.ts', 'HITEC City -> Airport', 'Madhurawada -> Airport'],
  ['src/screens/wallet/W12AddPayoutMethodScreen.tsx', 'Jubilee Hills, Visakhapatnam', 'Siripuram, Visakhapatnam'],
  ['src/screens/wallet/W12AddPayoutMethodScreen.tsx', 'Banjara Hills, Visakhapatnam', 'Dwaraka Nagar, Visakhapatnam'],
  ['src/store/walletPrototypeStore.ts', 'HITEC City -> Gachibowli', 'Madhurawada -> Rushikonda'],
  ['src/__tests__/kycFlow.test.ts', "toContain('Madhapur')", "toContain('MVP Colony')"],
];
for (const [file, from, to] of edits) {
  const p = path.join(process.cwd(), file);
  if (!fs.existsSync(p)) { console.log('missing  ', file); continue; }
  const s = fs.readFileSync(p, 'utf8');
  if (!s.includes(from)) { console.log('not found', file, '->', from); continue; }
  fs.writeFileSync(p, s.split(from).join(to));
  console.log('updated  ', file);
}
