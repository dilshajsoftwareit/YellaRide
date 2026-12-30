import { createRealKycAdapter } from '../services/kyc/realKycAdapter';
import { HttpClient } from '../services/api/httpClient';

afterEach(() => jest.restoreAllMocks());

test('manual production adapter never calls legacy verification endpoints', async () => {
  const request = jest.spyOn(HttpClient.prototype, 'request');
  const adapter = createRealKycAdapter('manual');
  for (const method of ['aadhaarInit', 'aadhaarVerifyOtp', 'panVerify', 'dlVerify', 'digilockerStart', 'digilockerCallback', 'digilockerFetchBundle', 'vahanLookup', 'rcOcr', 'plateOcr', 'verifyRcTally'] as const) {
    await expect(adapter[method]({} as never)).rejects.toThrow('LEGACY_KYC_DISABLED');
  }
  expect(request).not.toHaveBeenCalled();
});

test('manual production submission rejects automatic approval', async () => {
  jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue({ overallStatus: 'AUTO_APPROVED' });
  await expect(createRealKycAdapter('manual').submitKyc({} as never)).rejects.toThrow('MANUAL_REVIEW_REQUIRED');
});

test('manual production submission strips legacy verification metadata', async () => {
  const request = jest.spyOn(HttpClient.prototype, 'request').mockResolvedValue({ overallStatus: 'UNDER_REVIEW' });
  const input = { vahan: {}, rcOcr: {}, rcTally: {}, personalInfo: { selfieUri: 'photo.jpg', livenessRef: 'old' } };
  await createRealKycAdapter('manual').submitKyc(input as never);
  expect(request).toHaveBeenCalledWith('/kyc/submit', expect.objectContaining({ body: expect.objectContaining({ vahan: undefined, rcOcr: undefined, rcTally: undefined, personalInfo: { selfieUri: 'photo.jpg', livenessRef: undefined } }) }));
});
