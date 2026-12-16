import { verifyRcWithVahan } from '../services/kyc/verifyRcWithVahan';
import { kycService } from '../services/kyc';
import { secureStorage } from '../services/storage/secureStorage';
jest.mock('../services/kyc', () => ({
  isMockKycProvider: () => true,
  kycService: { vahanLookup: jest.fn() },
}));
jest.mock('../services/storage/secureStorage', () => ({
  secureStorage: { getItem: jest.fn(async () => JSON.stringify({ accessToken: 'test-token' })) },
}));
const entered = {
  reg_no: 'AP31EF4821',
  owner_name: 'Registered Owner',
  make: 'Maruti Suzuki',
  model: 'Dzire Tour S',
  variant: 'Tour S',
  colour: 'White',
  registration_date: '2022-01-15',
  year: '2022',
  fuel: 'Petrol',
  chassis_partial: 'E4821',
  engine_partial: 'M4821',
  fitness_exp: '2028-01-01',
  insurance_exp: '2027-01-01',
};
const record = {
  ...entered,
  chassis_partial: 'MA3E4821',
  engine_partial: 'K12M4821',
  rc_status: 'ACTIVE',
};
const originalFetch = globalThis.fetch;
beforeEach(() => {
  jest.clearAllMocks();
  delete process.env.EXPO_PUBLIC_VAHAN_BACKEND_URL;
  process.env.EXPO_PUBLIC_DEMO_MODE = 'true';
  (kycService.vahanLookup as jest.Mock).mockResolvedValue(record);
});
afterAll(() => {
  globalThis.fetch = originalFetch;
  delete process.env.EXPO_PUBLIC_VAHAN_BACKEND_URL;
});
it('compares independent demo records, including last-five identifiers', async () => {
  const result = await verifyRcWithVahan(entered);
  expect(result.status).toBe('verified');
  expect(result.source).toBe('demo');
  expect(result.rows.length).toBe(11);
});
it('reports a field mismatch rather than approving entered values', async () => {
  const result = await verifyRcWithVahan({ ...entered, owner_name: 'Someone Else' });
  expect(result.status).toBe('mismatch');
  expect(result.rows.find((r) => r.key === 'owner_name')?.match).toBe(false);
});
it('does not approve inactive registration records', async () => {
  (kycService.vahanLookup as jest.Mock).mockResolvedValue({ ...record, rc_status: 'BLACKLISTED' });
  expect((await verifyRcWithVahan(entered)).status).toBe('mismatch');
});
it('returns unavailable if provider errors', async () => {
  (kycService.vahanLookup as jest.Mock).mockRejectedValue(new Error('offline'));
  expect((await verifyRcWithVahan(entered)).status).toBe('unavailable');
});
it('does not fall back to demo after a configured backend failure', async () => {
  process.env.EXPO_PUBLIC_VAHAN_BACKEND_URL = 'https://backend.invalid/rc';
  globalThis.fetch = jest.fn(async () => ({ ok: false })) as unknown as typeof fetch;
  expect((await verifyRcWithVahan(entered)).status).toBe('unavailable');
  expect(secureStorage.getItem).toHaveBeenCalled();
  expect(kycService.vahanLookup).not.toHaveBeenCalled();
});
