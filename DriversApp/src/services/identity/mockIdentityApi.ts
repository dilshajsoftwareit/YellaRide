import { createUniqueId } from '../../utils/id';
import { getIndiaDayKey } from '../../utils/istDate';
import { DigitalIdTokenPayload, IdentityApi } from './types';

const TOKEN_TTL_MS = 5 * 60_000;

export function createMockIdentityApi(): IdentityApi {
  return {
    async issueVerificationToken(input): Promise<DigitalIdTokenPayload> {
      const nowMs = input.nowMs ?? Date.now();
      if (input.kycStatus !== 'APPROVED') {
        throw new Error('KYC verification must be approved before issuing Digital ID token.');
      }
      const tokenId = createUniqueId('did');
      const oneYearLaterMs = nowMs + 365 * 24 * 60 * 60 * 1000;
      const validUntil = input.simulateExpiredId
        ? getIndiaDayKey(nowMs - 24 * 60 * 60 * 1000)
        : getIndiaDayKey(oneYearLaterMs);
      const cardStatus = input.isSuspended
        ? 'SUSPENDED'
        : input.simulateExpiredId
          ? 'EXPIRED'
          : 'ACTIVE';

      // QR encodes ONLY an opaque verification token URL; never raw PII (Aadhaar/PAN/DL/mobile).
      return {
        tokenId,
        driverId: input.driverId,
        verificationUrl: `https://verify.yellaride.in/id?t=${tokenId}`,
        issuedAt: new Date(nowMs).toISOString(),
        expiresAtMs: nowMs + TOKEN_TTL_MS,
        memberSince: '2024-03-15',
        validUntil,
        kycStatus: input.kycStatus,
        cardStatus,
      };
    },
    resetForTests() {
      // Stateless token generator
    },
  };
}
