import { DigitalIdTokenPayload } from '../services/identity/types';
import { Driver } from '../types';
import { getIndiaDayKey } from './istDate';
import { generateQrMatrix } from './qrGenerator';

export type DigitalIdDisplayState = 'KYC_REQUIRED' | 'SUSPENDED' | 'EXPIRED' | 'ACTIVE';

export function buildDigitalIdQrMatrix(verificationUrl: string): boolean[][] {
  if (!verificationUrl.trim()) {
    throw new Error('Verification token payload is empty.');
  }
  // Reuses local ISO-18004 capacity guard (F-24): throws if payload exceeds max capacity.
  return generateQrMatrix(verificationUrl);
}

export function resolveDigitalIdDisplayState(input: {
  driver: Driver | null;
  token: DigitalIdTokenPayload | null;
  nowMs?: number;
}): DigitalIdDisplayState {
  if (!input.driver || input.driver.kycStatus !== 'APPROVED') {
    return 'KYC_REQUIRED';
  }
  if (input.driver.isSuspended || input.token?.cardStatus === 'SUSPENDED') {
    return 'SUSPENDED';
  }
  const todayIst = getIndiaDayKey(input.nowMs ?? Date.now());
  if (
    input.token?.cardStatus === 'EXPIRED' ||
    (input.token?.validUntil && input.token.validUntil < todayIst)
  ) {
    return 'EXPIRED';
  }
  return 'ACTIVE';
}

export function isVerificationTokenExpired(
  token: DigitalIdTokenPayload | null,
  nowMs: number = Date.now(),
): boolean {
  if (!token) return true;
  return nowMs >= token.expiresAtMs;
}

export function formatTokenCountdown(expiresAtMs: number, nowMs: number = Date.now()): string {
  const remainingSec = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function qrPayloadContainsPii(payload: string, sensitiveValues: string[]): boolean {
  const normalized = payload.toLowerCase().replace(/\s+/g, '');
  return sensitiveValues
    .map((v) => v.trim().toLowerCase().replace(/\s+/g, ''))
    .filter((v) => v.length >= 4)
    .some((secret) => normalized.includes(secret));
}
