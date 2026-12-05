import { WALLET_POLICY } from '../config/policy';

export interface ArrivedWaitState {
  arrivedAtMs: number | null;
  elapsedSeconds: number;
  remainingSeconds: number;
  thresholdSeconds: number;
  feeRupees: number;
  canMarkNoShow: boolean;
}

export function computeArrivedWaitState(
  arrivedAtIso: string | undefined,
  nowMs: number = Date.now(),
  thresholdSeconds: number = WALLET_POLICY.noShowWaitSeconds,
): ArrivedWaitState {
  const safeThreshold = Math.max(1, Math.floor(thresholdSeconds));
  const parsed = arrivedAtIso ? Date.parse(arrivedAtIso) : Number.NaN;
  if (!Number.isFinite(parsed)) {
    return {
      arrivedAtMs: null,
      elapsedSeconds: 0,
      remainingSeconds: safeThreshold,
      thresholdSeconds: safeThreshold,
      feeRupees: WALLET_POLICY.noShowFeeRupees,
      canMarkNoShow: false,
    };
  }
  const elapsedSeconds = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  const remainingSeconds = Math.max(0, safeThreshold - elapsedSeconds);
  return {
    arrivedAtMs: parsed,
    elapsedSeconds,
    remainingSeconds,
    thresholdSeconds: safeThreshold,
    feeRupees: WALLET_POLICY.noShowFeeRupees,
    canMarkNoShow: elapsedSeconds >= safeThreshold,
  };
}

export function validateNoShowEligibility(
  arrivedAtIso: string | undefined,
  nowMs: number = Date.now(),
  thresholdSeconds: number = WALLET_POLICY.noShowWaitSeconds,
): { eligible: boolean; waitState: ArrivedWaitState; reason?: string } {
  const waitState = computeArrivedWaitState(arrivedAtIso, nowMs, thresholdSeconds);
  if (waitState.arrivedAtMs === null) {
    return {
      eligible: false,
      waitState,
      reason: 'Arrival timestamp not recorded on the server yet.',
    };
  }
  if (!waitState.canMarkNoShow) {
    return {
      eligible: false,
      waitState,
      reason: `Wait ${waitState.remainingSeconds}s longer before marking rider no-show.`,
    };
  }
  return { eligible: true, waitState };
}
