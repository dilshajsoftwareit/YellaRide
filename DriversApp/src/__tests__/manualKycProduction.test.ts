import { createRealKycAdapter } from '../services/kyc/realKycAdapter';
import { HttpClient } from '../services/api/httpClient';

afterEach(() => jest.restoreAllMocks());

test('manual production adapter never calls legacy verification endpoints', async () => {
  const request = jest.spyOn(HttpClient.prototype, 'request');
  const adapter = createRealKycAdapter('manual');
  for (const method of ['aadhaarInit', 'aadhaarVerifyOtp', 'panVerify']) {
    expect(adapter).not.toHaveProperty(method);
  }
  for (const method of ['dlVerify', 'digilockerStart', 'digilockerCallback', 'digilockerFetchBundle', 'vahanLookup', 'rcOcr', 'plateOcr', 'verifyRcTally'] as const) {
    expect(adapter).not.toHaveProperty(method);
  }
  expect(request).not.toHaveBeenCalled();
});

test('manual production submission rejects automatic approval', async () => {
  jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue({ overallStatus: 'AUTO_APPROVED' });
  await expect(createRealKycAdapter('manual').submitKyc({} as never)).rejects.toThrow('MANUAL_REVIEW_REQUIRED');
});

test.each(['male', 'female', 'other', 'prefer_not_to_say'] as const)('manual submission forwards gender %s', async (gender) => {
  const request = jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue({ overallStatus: 'UNDER_REVIEW' });
  await createRealKycAdapter('manual').submitKyc({ personalInfo: { gender } } as never);
  expect(request).toHaveBeenCalledWith('/kyc/submit', expect.objectContaining({ body: expect.objectContaining({ personalInfo: expect.objectContaining({ gender }) }) }));
});
