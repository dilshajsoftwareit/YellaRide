import { canEnterDriverHome } from '../navigation/driverEntryGate';

describe('driver onboarding gate', () => {
  it('keeps unauthenticated users out', () => {
    expect(canEnterDriverHome(false, { kycStatus: 'APPROVED', trainingCompleted: true })).toBe(false);
  });
  it('keeps new, under-review and rejected drivers out', () => {
    for (const kycStatus of ['NOT_STARTED', 'IN_PROGRESS', 'PENDING_REVIEW', 'REJECTED']) {
      expect(canEnterDriverHome(true, { kycStatus, trainingCompleted: true })).toBe(false);
    }
  });
  it('requires activation and confirmed training', () => {
    expect(canEnterDriverHome(true, { kycStatus: 'APPROVED', trainingCompleted: false }, 'APPROVED')).toBe(false);
    for (const status of ['AUTO_APPROVED', 'UNDER_REVIEW', 'INCOMPLETE', 'REJECTED', undefined]) {
      expect(canEnterDriverHome(true, { kycStatus: 'APPROVED', trainingCompleted: true }, status)).toBe(false);
    }
    expect(canEnterDriverHome(true, { kycStatus: 'APPROVED', trainingCompleted: true }, 'APPROVED')).toBe(true);
  });
});
