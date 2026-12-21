import { CoinState, RideStatus, StreakMilestone, StreakState } from '../types';

export const STREAK_MILESTONES: readonly StreakMilestone[] = [10, 20, 30];
export const STREAK_MILESTONE_BONUS_PAISE: Record<StreakMilestone, number> = {
  10: 30_000,
  20: 60_000,
  30: 100_000,
};
export const KM_PER_COIN = 10;
export const MAX_STREAK_HISTORY_MONTHS = 12;

export type MilestoneTrackStatus = 'locked' | 'in_progress' | 'reached' | 'claimed';

export interface MilestoneTrackItem {
  milestone: StreakMilestone;
  status: MilestoneTrackStatus;
  justReached: boolean;
  bonusPaise: number;
  progressRatio: number;
}

export function deriveMilestoneTrackItems(input: {
  milestones?: readonly StreakMilestone[];
  currentStreak: number;
  reachedMilestones: StreakMilestone[];
  nextMilestone: StreakMilestone | null;
  celebratedMilestones?: number[];
  claimedMilestones?: number[];
}): MilestoneTrackItem[] {
  const list = input.milestones ?? STREAK_MILESTONES;
  const celebrated = new Set(input.celebratedMilestones ?? []);
  const claimed = new Set(input.claimedMilestones ?? []);

  return list.map((milestone) => {
    const isReached =
      input.reachedMilestones.includes(milestone) || input.currentStreak >= milestone;
    const isClaimed = isReached && claimed.has(milestone);
    const status: MilestoneTrackStatus = isClaimed
      ? 'claimed'
      : isReached
        ? 'reached'
        : input.nextMilestone === milestone
          ? 'in_progress'
          : 'locked';

    return {
      milestone,
      status,
      justReached: isReached && !celebrated.has(milestone),
      bonusPaise: STREAK_MILESTONE_BONUS_PAISE[milestone] ?? 0,
      progressRatio: Math.min(1, Math.max(0, input.currentStreak / milestone)),
    };
  });
}

const IST_OFFSET_MS = 330 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function toIndiaDay(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const shifted = new Date(d.getTime() + IST_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

export function toIndiaYearMonth(input: Date | string | number = new Date()): string {
  const d = typeof input === 'number' ? new Date(input) : input;
  return toIndiaDay(d).slice(0, 7);
}

export function getDaysInIndiaMonth(yearMonth: string): number {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    return 30;
  }
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function shiftIndiaYearMonth(yearMonth: string, deltaMonths: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const totalMonths = y * 12 + (m - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

export function getStreakHistoryBounds(nowMs: number = Date.now()): {
  currentMonth: string;
  minMonth: string;
} {
  const currentMonth = toIndiaYearMonth(nowMs);
  const minMonth = shiftIndiaYearMonth(currentMonth, -(MAX_STREAK_HISTORY_MONTHS - 1));
  return { currentMonth, minMonth };
}

export function formatIndiaYearMonthLabel(yearMonth: string, language = "en"): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const locale = language.startsWith('hi') ? 'hi-IN' : language.startsWith('te') ? 'te-IN' : null;
  if (locale && Number.isFinite(y) && m >= 1 && m <= 12) {
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
      month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
    });
  }
  const names = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const monthLabel = names[(m || 1) - 1] ?? 'Jan';
  return `${monthLabel} ${y}`;
}

export function diffIndiaDays(fromDay: string, toDay: string): number {
  const fromMs = Date.parse(`${fromDay}T00:00:00.000Z`);
  const toMs = Date.parse(`${toDay}T00:00:00.000Z`);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

export function addIndiaDays(day: string, delta: number): string {
  const baseMs = Date.parse(`${day}T00:00:00.000Z`);
  return new Date(baseMs + delta * MS_PER_DAY).toISOString().slice(0, 10);
}

export function getNextMilestone(currentStreak: number): StreakMilestone | null {
  for (const m of STREAK_MILESTONES) {
    if (currentStreak < m) {
      return m;
    }
  }
  return null;
}

export function evaluateMissedDays(state: StreakState, todayIndiaDay: string): StreakState {
  if (!state.lastQualifyingDate) {
    return {
      ...state,
      todayQualified: false,
      nextMilestone: getNextMilestone(state.currentStreak),
    };
  }

  const gap = diffIndiaDays(state.lastQualifyingDate, todayIndiaDay);
  if (gap <= 0) {
    return {
      ...state,
      todayQualified: true,
      nextMilestone: getNextMilestone(state.currentStreak),
    };
  }

  if (gap === 1) {
    return {
      ...state,
      todayQualified: false,
      nextMilestone: getNextMilestone(state.currentStreak),
    };
  }

  let allProtected = true;
  for (let i = 1; i < gap; i++) {
    const intermediate = addIndiaDays(state.lastQualifyingDate, i);
    const rec = state.history.find((h) => h.date === intermediate);
    if (!rec?.protectedDay) {
      allProtected = false;
      break;
    }
  }

  if (allProtected) {
    return {
      ...state,
      todayQualified: false,
      nextMilestone: getNextMilestone(state.currentStreak),
    };
  }

  return {
    ...state,
    currentStreak: 0,
    todayQualified: false,
    nextMilestone: 10,
    lastResetReason: 'A calendar day without a completed qualifying ride reset your streak.',
  };
}

export function applyCompletedRide(
  state: StreakState,
  ride: { id: string; status: RideStatus; completedAt?: string; requestedAt: string },
): StreakState {
  if (!state.optedIn) {
    return state;
  }

  if (ride.status !== RideStatus.COMPLETED) {
    return {
      ...state,
      lastExclusionReason:
        'Cancelled or incomplete trips do not count as qualifying rides (platform rule).',
    };
  }

  const rideDay = toIndiaDay(ride.completedAt ?? ride.requestedAt);
  const evaluated = evaluateMissedDays(state, rideDay);

  const existingRecord = evaluated.history.find((h) => h.date === rideDay);
  const alreadyQualifiedToday =
    evaluated.lastQualifyingDate === rideDay || Boolean(existingRecord?.qualified);

  const updatedHistory = existingRecord
    ? evaluated.history.map((h) =>
        h.date === rideDay ? { ...h, ridesCompleted: h.ridesCompleted + 1, qualified: true } : h,
      )
    : [...evaluated.history, { date: rideDay, ridesCompleted: 1, qualified: true }];

  if (alreadyQualifiedToday) {
    return {
      ...evaluated,
      todayQualified: true,
      lastExclusionReason: undefined,
      history: updatedHistory,
    };
  }

  const nextStreak = evaluated.currentStreak + 1;
  const nextLongest = Math.max(evaluated.longestStreak, nextStreak);
  const reachedSet = new Set<StreakMilestone>(evaluated.reachedMilestones);
  for (const milestone of STREAK_MILESTONES) {
    if (nextStreak >= milestone) {
      reachedSet.add(milestone);
    }
  }

  return {
    ...evaluated,
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastQualifyingDate: rideDay,
    todayQualified: true,
    nextMilestone: getNextMilestone(nextStreak),
    reachedMilestones: Array.from(reachedSet).sort((a, b) => a - b),
    lastExclusionReason: undefined,
    lastResetReason: undefined,
    history: updatedHistory,
  };
}

export function accrueCoins(
  coinState: CoinState,
  km: number,
  meta?: { tripId: string; date: string },
): { coinState: CoinState; coinsEarned: number } {
  const addedKm = Math.max(0, Number(km.toFixed(2)));
  const totalKm = Number((coinState.eligibleKm + addedKm).toFixed(2));
  const coinsEarned = Math.floor(totalKm / KM_PER_COIN);
  const remainingKm = Number((totalKm % KM_PER_COIN).toFixed(2));

  const nextLedger =
    meta && addedKm > 0
      ? [
          {
            id: `coin_${meta.tripId}_${Date.now()}`,
            date: meta.date,
            tripId: meta.tripId,
            km: addedKm,
            coins: coinsEarned,
          },
          ...coinState.ledger,
        ]
      : coinState.ledger;

  return {
    coinsEarned,
    coinState: {
      eligibleKm: remainingKm,
      coinBalance: coinState.coinBalance + coinsEarned,
      ledger: nextLedger,
    },
  };
}
