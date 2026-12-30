import { manualUploadBody } from '../services/kyc/manualUpload';
import { stagedUri, stageKycFile } from '../services/storage/kycFiles';
import { manualSteps } from '../utils/manualKyc';
import type { ManualKycDraft } from '../types/kyc';
test('requires both Aadhaar sides and PAN front', () => {
  const d = {fullName:'',identityType:'AADHAAR',aadhaarMaskedNumber:'XXXX1234',aadhaarFrontUri:'front.jpg'} as ManualKycDraft;
  expect(manualSteps(d,false)[1]).toBe(false);
  expect(manualSteps({...d,aadhaarBackUri:'back.jpg'},false)[1]).toBe(true);
  expect(manualSteps({...d,identityType:'PAN',panMaskedNumber:'XXXXX1234A'},false)[1]).toBe(false);
  expect(manualSteps({...d,identityType:'PAN',panMaskedNumber:'XXXXX1234A',panFrontUri:'pan.jpg'},false)[1]).toBe(true);
});
test('does not send device URIs as JSON without agreed upload contract', () => {
  expect(() => manualUploadBody({front_uri:'file:///private/front.jpg'},false)).toThrow('KYC_FILE_UPLOAD_NOT_CONFIGURED');
  expect(manualUploadBody({front_uri:'https://example.com/front.jpg'},false)).toEqual({front_uri:'https://example.com/front.jpg'});
});
test('only persists staged references belonging to current driver', () => {
  expect(stagedUri('file:///private/kyc-private-a/front.jpg','a')).toBeDefined();
  expect(stagedUri('file:///private/kyc-private-a/front.jpg','b')).toBeUndefined();
  expect(stagedUri('file:///cache/front.jpg','a')).toBeUndefined();
});

test('demo camera accepts a clear capture and rejects simulated blur', async () => {
  await expect(stageKycFile('a', 'camera://mock-valid-123.jpg')).resolves.toBe('camera://mock-valid-123.jpg');
  await expect(stageKycFile('a', 'camera://mock-blur-glare-123.jpg')).rejects.toThrow('blurry');
});
