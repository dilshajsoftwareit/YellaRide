import { StreakDayRecord, StreakState } from '../../types';

export interface StreakMonthComparison {
  tripsDelta: number;
  streakDelta: number;
  bonusDeltaPaise: number;
}

export interface StreakMonthSummary {
  yearMonth: string;
  daysInMonth: number;
  daysCompleted: number;
  daysMissed: number;
  daysProtected: number;
  currentStreakInMonth: number;
  longestStreakInMonth: number;
  tripsCompleted: number;
  targetTrips: number;
  targetAchieved: boolean;
  bonusEarnedPaise: number;
  days: StreakDayRecord[];
  previousMonthComparison: StreakMonthComparison | null;
  isEmpty: boolean;
}

export interface StreakApi {
  /** TODO(backend): replace with authenticated GET /driver/streaks/months/:yearMonth endpoint. */
  getMonth(input: {
    driverId: string;
    yearMonth: string;
    currentStreakState?: StreakState;
    nowMs?: number;
    simulateError?: boolean;
  }): Promise<StreakMonthSummary>;
  resetForTests?(): void;
}
