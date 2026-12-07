import { SECURITY_POLICY } from '../config/policy';

export interface PinLockoutState {
  failedAttempts: number;
  lockedUntilMs: number | null;
}

export function isPinLockedOut(lockedUntilMs: number | null, nowMs = Date.now()): boolean {
  return lockedUntilMs !== null && nowMs < lockedUntilMs;
}

export function recordFailedPinAttempt(
  state: PinLockoutState,
  nowMs = Date.now(),
  maxAttempts = SECURITY_POLICY.maxRidePinAttempts,
  lockoutMs = SECURITY_POLICY.pinLockoutMs,
): {
  nextState: PinLockoutState;
  locked: boolean;
  attemptsRemaining: number;
} {
  if (isPinLockedOut(state.lockedUntilMs, nowMs)) {
    return {
      nextState: state,
      locked: true,
      attemptsRemaining: 0,
    };
  }
  const activeFailures = state.lockedUntilMs !== null && nowMs >= state.lockedUntilMs
    ? 0
    : state.failedAttempts;
  const nextFailures = activeFailures + 1;
  const locked = nextFailures >= maxAttempts;
  return {
    nextState: {
      failedAttempts: nextFailures,
      lockedUntilMs: locked ? nowMs + lockoutMs : null,
    },
    locked,
    attemptsRemaining: Math.max(0, maxAttempts - nextFailures),
  };
}
