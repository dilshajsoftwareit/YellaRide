import {
  loadProgress,
  loadLibrary,
  startAttempt,
  finishAttempt,
  maintainGames,
  speedScore,
  RETENTION,
  localHighs,
  recordHigh,
  saveFreeScores,
  recordPaidRide,
  claimInvitation,
  pendingRating,
  ratingTransition,
} from './rewards';
import { catalog, chooseGame } from './registry';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';

import { range, solution, clues } from './logic';
const db = vi.hoisted(() => new Map<string, string>());
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: (k: string) => db.get(k), setItem: (k: string, v: string) => db.set(k, v) },
}));
vi.mock('./Numbers', () => ({ Numbers: vi.fn() }));
vi.mock('./Games', () => ({
  Puzzle: vi.fn(),
  Sudoku: vi.fn(),
  Memory: vi.fn(),
  QuickTap: vi.fn(),
}));
const ride = (rideId: string) =>
  ({ rideId, driver: { name: 'Driver' }, ride: {} }) as Parameters<typeof recordPaidRide>[0];
beforeEach(() => {
  db.clear();
  db.set('userPhone', 'one');
  vi.useFakeTimers();
  vi.setSystemTime(10000);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('checks all sudoku groups and givens', () => {
  const check = (ids: number[]) =>
    expect(
      ids
        .map((i) => solution[i])
        .sort()
        .join(''),
    ).toBe('1234');
  for (const i of range(4)) {
    check(range(4).map((j) => 4 * i + j));
    check(range(4).map((j) => 4 * j + i));
    check(range(4).map((j) => 8 * Math.floor(i / 2) + (i % 2) * 2 + 4 * Math.floor(j / 2) + (j % 2)));
  }
  expect([...clues].every((c, i) => c === '0' || solution[i] === c)).toBe(true);
});
it('replaces a retired game without extending the ride deadline', async () => {
  const reward = await paid('existing');
  const key = 'rideGames:v1:one';
  const saved = JSON.parse(db.get(key)!);
  saved.rewards[0].game = 'rock-paper-scissors';
  db.set(key, JSON.stringify(saved));
  vi.advanceTimersByTime(5000);
  const [updated] = (await loadLibrary()).rewards;
  expect(catalog.some((game) => game.id === updated.game)).toBe(true);
  expect(updated.expires).toBe(reward.expires);
  expect((await loadLibrary()).rewards).toEqual([updated]);
});

it('waits for confirmation, blocks repeat taps and allows retry after failure', async () => {
  await recordPaidRide(ride('retry'));
  const finish = ratingTransition('retry');
  await expect(
    finish(async () => {
      throw Error('offline');
    }),
  ).rejects.toThrow('offline');
  expect(await claimInvitation()).toBeUndefined();
  let confirm!: () => void;
  const submit = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        confirm = resolve;
      }),
  );
  const first = finish(submit);
  expect(await finish(submit)).toBeUndefined();
  expect(await finish()).toBeUndefined();
  expect(await claimInvitation()).toBeUndefined();
  confirm();
  expect(await first).toBe('submitted');
  expect(submit).toHaveBeenCalledTimes(1);
  expect(await claimInvitation()).toBeDefined();
});
it('skips once without sending a rating', async () => {
  await recordPaidRide(ride('skip'));
  const finish = ratingTransition('skip');
  const submit = vi.fn();
  expect(await finish()).toBe('skipped');
  await finish(submit);
  expect(submit).not.toHaveBeenCalled();
  expect(await claimInvitation()).toBeDefined();
});

it('retains unlocks independently from best scores after restart and account changes', async () => {
  const scores = { Easy: 100, Medium: 200, Hard: 764 };
  await saveFreeScores(scores);
  expect((await loadProgress()).completed).toBe(0);
  const easy = {
    level: 'Easy' as const,
    initial: [16, 16],
    board: [0, 32],
    score: 32,
    elapsed: 1000,
    started: true,
  };
  await saveFreeScores(scores, { ...easy, result: "Time's up!" });
  expect((await loadProgress()).completed).toBe(0);
  await saveFreeScores(scores, { ...easy, result: 'You won!' });
  vi.resetModules();
  const restarted = await import('./rewards');
  expect(await restarted.loadProgress()).toEqual({ best: scores, completed: 1 });
  db.set('userPhone', 'two');
  expect((await restarted.loadProgress()).completed).toBe(0);
  db.set('userPhone', 'one');
  await restarted.saveFreeScores(scores, { ...easy, level: 'Medium', board: [128], result: 'You won!' });
  expect((await restarted.loadProgress()).completed).toBe(2);
});

it('shows only one invitation for a paid and rated ride across retries and restarts', async () => {
  expect(await claimInvitation()).toBeUndefined();
  await expect(ratingTransition('cancelled')()).rejects.toThrow('Missing paid ride');
  await Promise.all([recordPaidRide(ride('a')), recordPaidRide(ride('a'))]);
  expect(await pendingRating()).toEqual(ride('a'));
  expect(await claimInvitation()).toBeUndefined();
  await ratingTransition('a')();
  expect(await pendingRating()).toBeUndefined();
  vi.resetModules();
  const reloaded = await import('./rewards');
  const claims = await Promise.all([reloaded.claimInvitation(), reloaded.claimInvitation()]);
  expect(claims.filter(Boolean)).toHaveLength(1);
  await reloaded.recordPaidRide(ride('a'));
  await reloaded.ratingTransition('a')();
  expect(await reloaded.claimInvitation()).toBeUndefined();
});
it('uses the catalog, including single-game and empty configurations', () => {
  expect(chooseGame([])).toBeUndefined();
  expect(chooseGame([catalog[0]], catalog[0].id)).toBe(catalog[0]);
  const random = vi.spyOn(Math, 'random');
  for (const [i, game] of catalog.entries()) {
    random.mockReturnValue((i + 0.5) / catalog.length);
    expect(chooseGame(catalog)).toBe(game);
  }
});
it('excludes the prior selection even after relaunch and isolates accounts', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  async function invite(id: string) {
    await recordPaidRide(ride(id));
    await ratingTransition(id)();
    return (await claimInvitation())?.id;
  }
  expect(await invite('a')).toBe(catalog[0].id);
  db.set('userPhone', 'two');
  expect(await invite('a')).toBe(catalog[0].id);
  db.set('userPhone', 'one');
  vi.resetModules();
  const restarted = await import('./rewards');
  await restarted.recordPaidRide(ride('b'));
  await restarted.ratingTransition('b')();
  expect((await restarted.claimInvitation())?.id).toBe(catalog[1].id);
  expect(await invite('c')).toBe(catalog[0].id);
});
it('preserves older reward scores and wins without inviting historical rides', async () => {
  db.set(
    'rideGames:v1:one',
    JSON.stringify([
      {
        rideId: 'old',
        passengerId: 'one',
        gameId: 'game-2048',
        outcome: 'submitted',
        completedAt: 100,
        progress: {
          best: { Easy: 80, Hard: 764 },
          round: { board: [32], level: 'Easy', result: 'You won!' },
        },
      },
    ]),
  );
  expect(await loadProgress()).toEqual({ best: { Easy: 80, Medium: 0, Hard: 764 }, completed: 1 });
  expect(await claimInvitation()).toBeUndefined();
});

it('keeps the best non-merge score across refresh and never lowers it', async () => {
  await recordHigh('mini-sudoku', 85);
  await recordHigh('mini-sudoku', 47);
  expect((await localHighs())['mini-sudoku']).toBe(85);
  await recordHigh('mini-sudoku', 130);
  expect((await localHighs())['mini-sudoku']).toBe(130);
  db.set('userPhone', 'two');
  expect(await localHighs()).toEqual({});
});

const day = 86400000;
async function paid(id: string) {
  await recordPaidRide(ride(id));
  await ratingTransition(id)();
  return (await loadLibrary()).rewards.find((row) => row.ride === id)!;
}
it('persists multiple rewards and exact expiry across restart, including skipped invitations', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const first = await paid('first');
  expect(first.game).toBe('game-2048');
  expect(first.expires - first.rideAt).toBe(day);
  await claimInvitation();
  vi.advanceTimersByTime(1000);
  await paid('second');
  await recordPaidRide(ride('first'));
  vi.resetModules();
  const restored = await import('./rewards');
  expect((await restored.loadLibrary()).rewards).toHaveLength(2);
  vi.setSystemTime(first.expires);
  await restored.maintainGames();
  const rows = (await restored.loadLibrary()).rewards;
  expect(rows[0]).toMatchObject({ ride: 'first', status: 'expired', statusAt: first.expires });
  expect(rows[1].status).toBe('active');
  await expect(restored.startAttempt(first.ride, first.game)).rejects.toThrow();
});
it('keeps free play independent, allows retries, and completes on one winning level', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const row = await paid('merge');
  const win = {
    level: 'Easy' as const,
    initial: [16, 16],
    board: [0, 32],
    score: 32,
    started: true,
    elapsed: 5000,
    result: 'You won!' as const,
  };
  await saveFreeScores({ Easy: 80, Medium: 0, Hard: 0 }, win);
  const failed = await startAttempt(row.ride, row.game);
  await finishAttempt(failed, { round: { ...win, result: "Time's up!" } });
  expect((await loadLibrary()).rewards[0].status).toBe('active');
  const retry = await startAttempt(row.ride, row.game);
  await expect(finishAttempt(failed, { round: win })).rejects.toThrow();
  await finishAttempt(retry, { round: win });
  expect((await loadLibrary()).rewards[0]).toMatchObject({ status: 'completed', score: 32 });
  await expect(startAttempt(row.ride, row.game)).rejects.toThrow();
  vi.advanceTimersByTime(RETENTION);
  await maintainGames();
  expect((await loadLibrary()).rewards).toEqual([]);
  expect((await loadProgress()).best.Easy).toBe(80);
  await recordPaidRide(ride('merge'));
  expect((await loadLibrary()).rewards).toEqual([]);
});
it('accepts only the admitted late finish, isolates users and retains speed scores', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.7);
  const r = await paid('late');
  vi.setSystemTime(r.expires - 1);
  const attempt = await startAttempt(r.ride, r.game);
  vi.advanceTimersByTime(2);
  await maintainGames();
  await expect(startAttempt(r.ride, r.game)).rejects.toThrow();
  db.set('userPhone', 'two');
  expect((await loadLibrary()).rewards).toEqual([]);
  await expect(finishAttempt(attempt, { failed: false, elapsed: 1000 })).rejects.toThrow();
  db.set('userPhone', 'one');
  await finishAttempt(attempt, { failed: false, elapsed: 1000 });
  expect(speedScore(1000)).toBeGreaterThan(speedScore(2000));
  expect((await loadLibrary()).rewards[0]).toMatchObject({
    status: 'completed',
    score: speedScore(1000),
    statusAt: r.expires + 1,
  });
  vi.advanceTimersByTime(RETENTION);
  await maintainGames();
  expect((await loadLibrary()).rewards).toEqual([]);
  expect((await localHighs())[r.game]).toBe(speedScore(1000));
});
it('removes expired history exactly 30 days after expiry and blocks retries after a late loss', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.6);
  const r = await paid('expired');
  const token = await startAttempt(r.ride, r.game);
  vi.setSystemTime(r.expires);
  await finishAttempt(token, { failed: true, elapsed: 3200 });
  await expect(startAttempt(r.ride, r.game)).rejects.toThrow();
  vi.advanceTimersByTime(RETENTION - 1);
  expect((await loadLibrary()).rewards[0].status).toBe('expired');
  vi.advanceTimersByTime(1);
  await maintainGames();
  expect((await loadLibrary()).rewards).toEqual([]);
});

it('reserves each invitation for its own displayed card across focus changes and restarts', async () => {
  await paid('first');
  const { pendingInvitation } = await import('./rewards');
  expect((await pendingInvitation())?.ride).toBe('first');
  await paid('second');
  vi.resetModules();
  const restart = await import('./rewards');
  expect((await restart.pendingInvitation())?.ride).toBe('second');
  const claims = await Promise.all([restart.claimInvitation('first'), restart.claimInvitation('first')]);
  expect(claims.filter(Boolean)).toHaveLength(1);
  expect((await restart.pendingInvitation())?.ride).toBe('second');
  await restart.claimInvitation('second');
  vi.resetModules();
  expect(await (await import('./rewards')).pendingInvitation()).toBeUndefined();
});

it('keeps an invited logo puzzle eligible for a scored attempt after presentation', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.25);
  const reward = await paid('logo');
  expect(reward.game).toBe('yellaride-logo-puzzle-18');
  await claimInvitation(reward.ride);
  const attempt = await startAttempt(reward.ride, reward.game);
  expect(attempt.ride).toBe('logo');
  expect(await claimInvitation(reward.ride)).toBeUndefined();
});

it('keeps unseen invitations across a late restart without extending scored play', async () => {
  const reward = await paid('late');
  vi.setSystemTime(reward.expires);
  vi.resetModules();
  const restart = await import('./rewards');
  expect(await restart.pendingInvitation()).toMatchObject({ ride: 'late', status: 'expired' });
  expect(await restart.claimInvitation('late')).toBeDefined();
  await expect(restart.startAttempt('late', reward.game)).rejects.toThrow();
  expect(await restart.pendingInvitation()).toBeUndefined();
});
