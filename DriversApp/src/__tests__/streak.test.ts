import { CoinState, RideStatus, StreakState } from '../types';
import { accrueCoins, applyCompletedRide, evaluateMissedDays, toIndiaDay } from '../utils/streak';

function makeBaseStreak(overrides: Partial<StreakState> = {}): StreakState {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastQualifyingDate: null,
    nextMilestone: 10,
    reachedMilestones: [],
    todayQualified: false,
    optedIn: true,
    history: [],
    ...overrides,
  };
}

describe('streak and distance coin rules', () => {
  test('same-day multiple rides count only once toward streak', () => {
    const s0 = makeBaseStreak();
    const s1 = applyCompletedRide(s0, {
      id: 'r1',
      status: RideStatus.COMPLETED,
      requestedAt: '2026-11-25T04:00:00.000Z',
      completedAt: '2026-11-25T04:30:00.000Z',
    });
    expect(s1.currentStreak).toBe(1);
    expect(s1.todayQualified).toBe(true);

    const s2 = applyCompletedRide(s1, {
      id: 'r2',
      status: RideStatus.COMPLETED,
      requestedAt: '2026-11-25T10:00:00.000Z',
      completedAt: '2026-11-25T10:25:00.000Z',
    });
    expect(s2.currentStreak).toBe(1);
    expect(s2.history.find((h) => h.date === '2026-11-25')?.ridesCompleted).toBe(2);
  });

  test('consecutive India days increment streak and missed day resets to 0', () => {
    let state = makeBaseStreak();
    state = applyCompletedRide(state, {
      id: 'r1',
      status: RideStatus.COMPLETED,
      requestedAt: '2026-11-20T09:00:00.000Z',
    });
    state = applyCompletedRide(state, {
      id: 'r2',
      status: RideStatus.COMPLETED,
      requestedAt: '2026-11-21T09:00:00.000Z',
    });
    expect(state.currentStreak).toBe(2);
    expect(state.longestStreak).toBe(2);

    const afterMissed = evaluateMissedDays(state, '2026-11-23');
    expect(afterMissed.currentStreak).toBe(0);
    expect(afterMissed.longestStreak).toBe(2);
    expect(afterMissed.lastResetReason).toBeTruthy();
  });

  test('protected day prevents streak reset across gap', () => {
    const state = makeBaseStreak({
      currentStreak: 6,
      longestStreak: 6,
      lastQualifyingDate: '2026-11-20',
      history: [
        { date: '2026-11-20', ridesCompleted: 2, qualified: true },
        { date: '2026-11-21', ridesCompleted: 0, qualified: false, protectedDay: true },
      ],
    });
    const next = applyCompletedRide(state, {
      id: 'r3',
      status: RideStatus.COMPLETED,
      requestedAt: '2026-11-22T09:00:00.000Z',
    });
    expect(next.currentStreak).toBe(7);
  });

  test('records milestones 10, 20, and 30 once without duplicates', () => {
    let state = makeBaseStreak({
      currentStreak: 9,
      longestStreak: 9,
      lastQualifyingDate: '2026-11-09',
    });
    state = applyCompletedRide(state, {
      id: 'r10',
      status: RideStatus.COMPLETED,
      requestedAt: '2026-11-10T09:00:00.000Z',
    });
    expect(state.currentStreak).toBe(10);
    expect(state.reachedMilestones).toEqual([10]);
    expect(state.nextMilestone).toBe(20);

    // Same day ride does not duplicate milestone 10
    state = applyCompletedRide(state, {
      id: 'r10b',
      status: RideStatus.COMPLETED,
      requestedAt: '2026-11-10T11:00:00.000Z',
    });
    expect(state.reachedMilestones).toEqual([10]);

    state = makeBaseStreak({
      currentStreak: 29,
      longestStreak: 29,
      lastQualifyingDate: '2026-11-29',
      reachedMilestones: [10, 20],
    });
    state = applyCompletedRide(state, {
      id: 'r30',
      status: RideStatus.COMPLETED,
      requestedAt: '2026-11-30T09:00:00.000Z',
    });
    expect(state.reachedMilestones).toEqual([10, 20, 30]);
    expect(state.nextMilestone).toBeNull();
  });

  test('accrues 1 coin per 10 km with remainder carried forward', () => {
    const empty: CoinState = { eligibleKm: 0, coinBalance: 0, ledger: [] };

    const res9 = accrueCoins(empty, 9, { tripId: 't1', date: '2026-11-25' });
    expect(res9.coinsEarned).toBe(0);
    expect(res9.coinState.coinBalance).toBe(0);
    expect(res9.coinState.eligibleKm).toBe(9);

    const res10 = accrueCoins(empty, 10, { tripId: 't2', date: '2026-11-25' });
    expect(res10.coinsEarned).toBe(1);
    expect(res10.coinState.coinBalance).toBe(1);
    expect(res10.coinState.eligibleKm).toBe(0);

    const res25 = accrueCoins(empty, 25, { tripId: 't3', date: '2026-11-25' });
    expect(res25.coinsEarned).toBe(2);
    expect(res25.coinState.coinBalance).toBe(2);
    expect(res25.coinState.eligibleKm).toBe(5);
  });

  test('converts UTC timestamps across Asia/Kolkata midnight boundary accurately', () => {
    // 18:29 UTC = 23:59 IST same calendar day
    expect(toIndiaDay('2026-11-24T18:29:00.000Z')).toBe('2026-11-24');
    // 18:30 UTC = 00:00 IST next calendar day
    expect(toIndiaDay('2026-11-24T18:30:00.000Z')).toBe('2026-11-25');
  });
});
