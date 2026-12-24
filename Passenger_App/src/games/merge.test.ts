import { it, expect, vi } from 'vitest';
import {
  generate,
  lockMessage,
  completedCount,
  nextGame,
  scheduleNextGame,
  levels,
  combine,
  solvable,
  move,
  undo,
  advance,
  reset,
  type Level,
  type Round,
} from './merge';

for (const level of Object.keys(levels) as Level[]) {
  it(level + ' generates fresh solvable boards with the exact target and circle count', () => {
    const { n, count, target } = levels[level];
    let previous: number[] | undefined;
    for (let i = 0; i < 250; i++) {
      const { board } = generate(level, previous);
      expect(board).not.toEqual(previous);
      expect(board).toHaveLength(n * n);
      expect(board.filter(Boolean)).toHaveLength(count);
      expect(board.every((v) => !v || (v >= 2 && Number.isInteger(Math.log2(v))))).toBe(true);
      expect(board.reduce((a, b) => a + b, 0)).toBe(target);
      expect(solvable(board)).toBe(true);
      previous = board;
    }
  });
  it(level + ' times out exactly at the deadline and only after a move', () => {
    const r = generate(level);
    expect(advance(r, 123456)).toBe(r);
    const limit = levels[level].seconds * 1000;
    const running = advance({ ...r, started: true }, limit - 1);
    expect(running.result).toBeUndefined();
    const end = advance(running, 1);
    expect(end.result).toBe("Time's up!");
    expect(move(end, 0, 1)).toBe(end);
    expect(reset(end)).toBe(end);
  });
}
const board = [4, 4, 8, 0, 0, 8, 0, 0, 8];
const start: Round = { level: 'Easy', board, initial: board, score: 0, elapsed: 0, started: false };
it('merges into the second cell only and rejects diagonal, empty, mismatched and wrapped pairs', () => {
  expect(combine(board, 0, 1)).toEqual([0, 8, 8, 0, 0, 8, 0, 0, 8]);
  expect(combine(board, 1, 0)).toEqual([8, 0, 8, 0, 0, 8, 0, 0, 8]);
  expect(combine(board, 5, 2)).toEqual([4, 4, 16, 0, 0, 0, 0, 0, 8]);
  expect(combine(board, 2, 5)).toEqual([4, 4, 0, 0, 0, 16, 0, 0, 8]);
  for (const [i, j] of [
    [1, 2],
    [2, 8],
    [3, 4],
    [0, 0],
  ])
    expect(move(start, i, j)).toBe(start);
  for (const [i, j] of [
    [2, 3],
    [0, 4],
  ])
    expect(combine(Array(9).fill(2), i, j)).toBeUndefined();
});
it('scores the doubled values, locks the board on victory', () => {
  const first = move(start, 0, 1);
  expect(first.started).toBe(true);
  const win = move(move(move(first, 1, 2), 8, 5), 2, 5);
  expect(win.result).toBe('You won!');
  expect(win.score).toBe(8 + 16 + 16 + 32);
  expect(win.board.filter(Boolean)).toEqual([32]);
  expect(reset(win)).toBe(win);
  expect(undo(win)).toBe(win);
  expect(advance(win, 5000)).toBe(win);
});
it('skips unsolvable intermediate boards on undo without adding time', () => {
  const good = advance(move(start, 0, 1), 2000);
  const trapped = move(good, 2, 1);
  expect(solvable(trapped.board)).toBe(false);
  expect(trapped.result).toBeUndefined();
  const loss = move(advance(trapped, 700), 5, 8);
  expect(loss.result).toBe('No more merges');
  expect(undo(loss)).toBe(loss);
  expect(reset(loss)).toBe(loss);
  const restored = undo(advance(trapped, 700));
  expect(restored.board).toEqual(good.board);
  expect(restored.score).toBe(good.score);
  expect(restored.elapsed).toBe(2700);
  expect(restored.result).toBeUndefined();
});

it('keeps the original board on reset and waits for a new move', () => {
  const resetRound = reset(advance(move(start, 0, 1), 9400));
  expect(resetRound).toEqual(start);
  expect(advance(resetRound, 20000)).toBe(resetRound);
});
it('opens levels only in sequence and only for a sole target', () => {
  expect([levels.Easy.seconds, levels.Medium.seconds, levels.Hard.seconds]).toEqual([10, 20, 30]);
  expect(lockMessage('Easy', 0)).toBeUndefined();
  expect(lockMessage('Medium', 0)).toBe('Complete Easy to unlock');
  expect(lockMessage('Hard', 1)).toBe('Complete Medium to unlock');
  let completed = 0;
  for (const level of ['Easy', 'Medium', 'Hard'] as const) {
    const win: Round = { ...generate(level), board: [levels[level].target], result: 'You won!' };
    expect(lockMessage(level, completed)).toBeUndefined();
    expect(completedCount(completed, { ...win, board: [2] })).toBe(completed);
    expect(completedCount(completed, { ...win, board: [...win.board, 2] })).toBe(completed);
    if (level !== 'Easy') expect(completedCount(0, win)).toBe(0);
    expect(completedCount(completed, win)).toBe(completed + 1);
    completed++;
    expect(completedCount(completed, win)).toBe(completed);
    const next = level === 'Easy' ? 'Medium' : 'Hard';
    expect(nextGame(win)).toEqual({
      level: next,
      message: level === 'Hard' ? 'You completed all levels!' : 'Level complete! ' + next + ' unlocked',
    });
    for (const result of ["Time's up!", 'No more merges'] as const) {
      const loss = { ...win, result };
      expect(completedCount(0, loss)).toBe(0);
      expect(nextGame(loss)).toEqual({ level, message: result });
    }
  }
});
it('starts a fresh game at three seconds and cancels it when leaving', () => {
  vi.useFakeTimers();
  try {
    const launch = vi.fn();
    const win: Round = { ...start, board: [32], result: 'You won!' };
    scheduleNextGame(win, launch);
    vi.advanceTimersByTime(2999);
    expect(launch).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(launch).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'Medium', score: 0, started: false }),
    );
    const cancel = scheduleNextGame(win, launch);
    cancel();
    vi.advanceTimersByTime(3000);
    expect(launch).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it('repeats Hard on victory and the current difficulty on both loss types', () => {
  vi.useFakeTimers();
  try {
    const previous = generate('Hard');
    const launch = vi.fn();
    scheduleNextGame({ ...previous, board: [256], result: 'You won!' }, launch);
    scheduleNextGame({ ...previous, result: 'No more merges' }, launch);
    scheduleNextGame({ ...previous, result: "Time's up!" }, launch);
    vi.advanceTimersByTime(3000);
    expect(launch).toHaveBeenCalledTimes(3);
    for (const [round] of launch.mock.calls) {
      expect(round.level).toBe('Hard');
      expect(round.board).not.toEqual(previous.initial);
      expect(round.elapsed).toBe(0);
      expect(round.started).toBe(false);
      expect(solvable(round.board)).toBe(true);
    }
  } finally {
    vi.useRealTimers();
  }
});
