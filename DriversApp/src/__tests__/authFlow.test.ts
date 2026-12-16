import { DEMO_MOBILE, DEMO_OTP } from '../mocks/data';
import { createMockAdapter } from '../services/api/mockAdapter';

describe('mock authentication flows', () => {
  test('existing demo driver reaches the home-ready state after phone OTP login', async () => {
    const adapter = createMockAdapter();

    await adapter.auth.sendOtp(DEMO_MOBILE);
    const result = await adapter.auth.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    const documents = await adapter.driver.getDocuments();

    expect(result.isNewUser).toBe(false);
    expect(result.driver.kycStatus).toBe('APPROVED');
    expect(result.driver.trainingCompleted).toBe(true);
    expect(documents.every((document) => document.status === 'verified')).toBe(true);
  });

  test('new-driver registration stays on the onboarding path, even with the demo number', async () => {
    const adapter = createMockAdapter();

    await adapter.auth.register({
      name: 'New Driver',
      mobile: DEMO_MOBILE,
      city: 'Visakhapatnam',
      language: 'en',
    });
    const result = await adapter.auth.verifyOtp(DEMO_MOBILE, DEMO_OTP);
    const documents = await adapter.driver.getDocuments();

    expect(result.isNewUser).toBe(true);
    expect(result.driver.kycStatus).toBe('NOT_STARTED');
    expect(result.driver.trainingCompleted).toBe(false);
    expect(documents.every((document) => document.status === 'not_uploaded')).toBe(true);
  });
});
