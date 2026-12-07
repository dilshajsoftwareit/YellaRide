import { KycStatus } from '../../types';

export type DigitalIdCardStatus = 'ACTIVE' | 'SUSPENDED' | 'EXPIRED';

export interface DigitalIdTokenPayload {
  tokenId: string;
  driverId: string;
  verificationUrl: string;
  issuedAt: string;
  expiresAtMs: number;
  memberSince: string;
  validUntil: string;
  kycStatus: KycStatus;
  cardStatus: DigitalIdCardStatus;
}

export interface IdentityApi {
  /** TODO(backend): replace with signed server endpoint issuing short-lived JWT verification URLs. */
  issueVerificationToken(input: {
    driverId: string;
    kycStatus: KycStatus;
    isSuspended: boolean;
    nowMs?: number;
    simulateExpiredId?: boolean;
  }): Promise<DigitalIdTokenPayload>;
  resetForTests?(): void;
}
