import { SECURITY_POLICY } from '../config/policy';

/**
 * Normalizes pasted/typed Indian phone inputs such as "+91 98765-43210",
 * "0091 98765 43210", or "09876543210" into a 10-digit local number.
 */
export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 14 && digits.startsWith('0091')) {
    return digits.slice(4);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
}

export interface OtpAttemptState {
  failedAttempts: number;
  lockedUntilMs: number | null;
}

export function createOtpAttemptState(): OtpAttemptState {
  return { failedAttempts: 0, lockedUntilMs: null };
}

export function evaluateOtpAttempt(
  current: OtpAttemptState,
  success: boolean,
  nowMs: number = Date.now(),
  maxAttempts: number = SECURITY_POLICY.maxLoginOtpAttempts,
  lockoutMs: number = SECURITY_POLICY.loginOtpLockoutMs,
): {
  nextState: OtpAttemptState;
  locked: boolean;
  attemptsRemaining: number;
  lockedRemainingSeconds: number;
} {
  if (current.lockedUntilMs !== null && nowMs < current.lockedUntilMs) {
    return {
      nextState: current,
      locked: true,
      attemptsRemaining: 0,
      lockedRemainingSeconds: Math.max(1, Math.ceil((current.lockedUntilMs - nowMs) / 1000)),
    };
  }

  const baseAttempts =
    current.lockedUntilMs !== null && nowMs >= current.lockedUntilMs ? 0 : current.failedAttempts;

  if (success) {
    return {
      nextState: { failedAttempts: 0, lockedUntilMs: null },
      locked: false,
      attemptsRemaining: maxAttempts,
      lockedRemainingSeconds: 0,
    };
  }

  const failedAttempts = baseAttempts + 1;
  if (failedAttempts >= maxAttempts) {
    const lockedUntilMs = nowMs + lockoutMs;
    return {
      nextState: { failedAttempts, lockedUntilMs },
      locked: true,
      attemptsRemaining: 0,
      lockedRemainingSeconds: Math.max(1, Math.ceil(lockoutMs / 1000)),
    };
  }

  return {
    nextState: { failedAttempts, lockedUntilMs: null },
    locked: false,
    attemptsRemaining: maxAttempts - failedAttempts,
    lockedRemainingSeconds: 0,
  };
}
