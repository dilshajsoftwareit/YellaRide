import { StreakDayRecord } from '../../types';
import {
  getDaysInIndiaMonth,
  getStreakHistoryBounds,
  shiftIndiaYearMonth,
  toIndiaDay,
} from '../../utils/streak';
import { StreakApi, StreakMonthSummary } from './types';

const DEFAULT_MONTHLY_TRIP_TARGET = 45;

function computeMonthStats(
  yearMonth: string,
  days: StreakDayRecord[],
  todayIst: string,
): Pick<
  StreakMonthSummary,
  | 'daysInMonth'
  | 'daysCompleted'
  | 'daysMissed'
  | 'daysProtected'
  | 'currentStreakInMonth'
  | 'longestStreakInMonth'
  | 'tripsCompleted'
  | 'targetTrips'
  | 'targetAchieved'
  | 'bonusEarnedPaise'
  | 'isEmpty'
> {
  const daysInMonth = getDaysInIndiaMonth(yearMonth);
  const byDate = new Map(days.map((d) => [d.date, d]));
  let daysCompleted = 0;
  let daysMissed = 0;
  let daysProtected = 0;
  let tripsCompleted = 0;
  let longest = 0;
  let running = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${yearMonth}-${String(day).padStart(2, '0')}`;
    if (iso > todayIst) break;
    const rec = byDate.get(iso);
    if (rec?.qualified) {
      daysCompleted += 1;
      tripsCompleted += rec.ridesCompleted;
      running += 1;
      if (running > longest) longest = running;
    } else if (rec?.protectedDay) {
      daysProtected += 1;
    } else if (rec && !rec.qualified) {
      daysMissed += 1;
      running = 0;
    } else {
      daysMissed += 1;
      running = 0;
    }
  }

  const targetAchieved = longest >= 10 || tripsCompleted >= DEFAULT_MONTHLY_TRIP_TARGET;
  const bonusEarnedPaise =
    longest >= 30 ? 100_000 : longest >= 20 ? 60_000 : longest >= 10 ? 30_000 : 0;

  return {
    daysInMonth,
    daysCompleted,
    daysMissed,
    daysProtected,
    currentStreakInMonth: running,
    longestStreakInMonth: longest,
    tripsCompleted,
    targetTrips: DEFAULT_MONTHLY_TRIP_TARGET,
    targetAchieved,
    bonusEarnedPaise,
    isEmpty: tripsCompleted === 0,
  };
}

function buildDeterministicMonthDays(
  yearMonth: string,
  monthsBack: number,
  todayIst: string,
): StreakDayRecord[] {
  // Make 3 months ago deterministically empty so drivers/QA can verify empty-month state cleanly.
  if (monthsBack === 3 || monthsBack > 11) {
    return [];
  }
  const daysInMonth = getDaysInIndiaMonth(yearMonth);
  const activeCount = Math.max(4, Math.min(daysInMonth, 22 - monthsBack * 2));
  const out: StreakDayRecord[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${yearMonth}-${String(day).padStart(2, '0')}`;
    if (iso > todayIst) break;
    const seed = (day + monthsBack * 5) % 9;
    const qualified = day <= activeCount && seed !== 0;
    const protectedDay = !qualified && seed === 0 && day < activeCount;
    out.push({
      date: iso,
      ridesCompleted: qualified ? (day % 3) + 2 : 0,
      qualified,
      protectedDay,
    });
  }
  return out;
}

export function createMockStreakApi(): StreakApi {
  return {
    async getMonth({
      yearMonth,
      currentStreakState,
      nowMs = Date.now(),
      simulateError = false,
    }): Promise<StreakMonthSummary> {
      if (simulateError) {
        throw new Error('Could not load streak history. Please retry.');
      }
      const { currentMonth, minMonth } = getStreakHistoryBounds(nowMs);
      if (yearMonth > currentMonth) {
        throw new Error('Future months are not available yet.');
      }
      if (yearMonth < minMonth) {
        throw new Error('Streak history is available for the last 12 months only.');
      }

      const todayIst = toIndiaDay(new Date(nowMs));
      const [cy, cm] = currentMonth.split('-').map(Number);
      const [ty, tm] = yearMonth.split('-').map(Number);
      const monthsBack = (cy - ty) * 12 + (cm - tm);

      const days =
        monthsBack === 0 && currentStreakState
          ? currentStreakState.history.filter((h) => h.date.startsWith(yearMonth))
          : buildDeterministicMonthDays(yearMonth, monthsBack, todayIst);

      const stats = computeMonthStats(yearMonth, days, todayIst);

      let previousMonthComparison: StreakMonthSummary['previousMonthComparison'] = null;
      const prevYm = shiftIndiaYearMonth(yearMonth, -1);
      if (prevYm >= minMonth) {
        const prevDays = buildDeterministicMonthDays(prevYm, monthsBack + 1, todayIst);
        const prevStats = computeMonthStats(prevYm, prevDays, todayIst);
        previousMonthComparison = {
          tripsDelta: stats.tripsCompleted - prevStats.tripsCompleted,
          streakDelta: stats.longestStreakInMonth - prevStats.longestStreakInMonth,
          bonusDeltaPaise: stats.bonusEarnedPaise - prevStats.bonusEarnedPaise,
        };
      }

      return {
        yearMonth,
        ...stats,
        days,
        previousMonthComparison,
      };
    },
    resetForTests() {
      // Deterministic stateless generator
    },
  };
}
