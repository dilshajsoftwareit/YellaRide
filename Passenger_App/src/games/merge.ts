import { pick, range } from './logic';

export const levels = {
  Easy: { n: 3, count: 5, target: 32, seconds: 10 },
  Medium: { n: 4, count: 8, target: 128, seconds: 20 },
  Hard: { n: 5, count: 12, target: 256, seconds: 30 },
};
export type Level = keyof typeof levels;
type Position = { board: number[]; score: number };
export type Round = Position & {
  level: Level;
  initial: number[];
  good?: Position;
  elapsed: number;
  started: boolean;
  result?: 'You won!' | 'No more merges' | "Time's up!";
};
export type Progress = { best: Record<Level, number>; round?: Round; completed?: number };
export const emptyBest = { Easy: 0, Medium: 0, Hard: 0 };

export const levelOrder: Level[] = ['Easy', 'Medium', 'Hard'];
export function lockMessage(level: Level, completed: number) {
  const index = levelOrder.indexOf(level);
  return index > completed ? 'Complete ' + levelOrder[index - 1] + ' to unlock' : undefined;
}
export function won(round: Round) {
  const remaining = round.board.filter(Boolean);
  return (
    round.result === 'You won!' && remaining.length === 1 && remaining[0] === levels[round.level].target
  );
}
export function completedCount(completed: number, round?: Round) {
  if (!round || !won(round) || lockMessage(round.level, completed)) return completed;
  return Math.max(completed, levelOrder.indexOf(round.level) + 1);
}
export function nextGame(round: Round) {
  if (!won(round)) return { level: round.level, message: round.result };
  if (round.level === 'Hard') return { level: round.level, message: 'You completed all levels!' };
  const level: Level = round.level === 'Easy' ? 'Medium' : 'Hard';
  return { level, message: 'Level complete! ' + level + ' unlocked' };
}
export function scheduleNextGame(result: Round, start: (round: Round) => void) {
  const timer = setTimeout(() => start(generate(nextGame(result).level, result.initial)), 3000);
  return () => clearTimeout(timer);
}
function neighbors(i: number, n: number) {
  const cells: number[] = [];
  if (i >= n) cells.push(i - n);
  if (i + n < n * n) cells.push(i + n);
  if (i % n > 0) cells.push(i - 1);
  if (i % n < n - 1) cells.push(i + 1);
  return cells;
}
export function generate(level: Level, previous?: number[]): Round {
  const { n, count, target } = levels[level];
  const ids = range(n * n);
  // Reversing the splits gives a legal winning sequence. Retry a trapped layout.
  for (;;) {
    const board = ids.map(() => 0);
    board[pick(ids)] = target;
    let total = 1;
    while (total < count) {
      const choices = ids.filter((i) => board[i] > 2 && neighbors(i, n).some((j) => !board[j]));
      if (!choices.length) break;
      const i = pick(choices);
      const j = pick(neighbors(i, n).filter((k) => !board[k]));
      board[i] /= 2;
      board[j] = board[i];
      total++;
    }
    if (total === count && board.join() !== previous?.join())
      return { level, initial: board, board, score: 0, elapsed: 0, started: false };
  }
}
export function combine(board: number[], from: number, to: number) {
  if (
    !board[from] ||
    board[from] !== board[to] ||
    !neighbors(from, Math.sqrt(board.length)).includes(to)
  )
    return;
  const next = board.slice();
  next[to] *= 2;
  next[from] = 0;
  return next;
}
export function solvable(board: number[], seen = new Set<string>()): boolean {
  const occupied = board.filter(Boolean);
  if (occupied.length === 1) return true;
  const key = board.join();
  if (seen.has(key)) return false;
  seen.add(key);
  // A smallest tile must pair with another existing minimum. Other merges
  // cannot create or move a minimum, so this pair can always be taken first.
  const i = board.indexOf(Math.min(...occupied));
  for (const j of neighbors(i, Math.sqrt(board.length))) {
    if (board[j] !== board[i]) continue;
    if (solvable(combine(board, i, j)!, seen) || solvable(combine(board, j, i)!, seen)) return true;
  }
  return false;
}
export function move(r: Round, from: number, to: number): Round {
  if (r.result) return r;
  const board = combine(r.board, from, to);
  if (!board) return r;
  const n = levels[r.level].n;
  const any = board.some((v, i) => v && neighbors(i, n).some((j) => board[j] === v));
  return {
    ...r,
    board,
    started: true,
    score: r.score + board[to],
    good: solvable(r.board) ? { board: r.board, score: r.score } : r.good,
    result:
      board[to] === levels[r.level].target && board.filter(Boolean).length === 1
        ? 'You won!'
        : any
          ? undefined
          : 'No more merges',
  };
}
export function undo(r: Round): Round {
  if (!r.good || r.result) return r;
  return { ...r, ...r.good, good: undefined, result: undefined };
}
export function reset(r: Round): Round {
  if (r.result) return r;
  return { level: r.level, board: r.initial, initial: r.initial, score: 0, elapsed: 0, started: false };
}
export function advance(r: Round, ms: number): Round {
  if (!r.started || r.result || ms <= 0) return r;
  const limit = levels[r.level].seconds * 1000;
  const elapsed = Math.min(limit, r.elapsed + ms);
  return { ...r, elapsed, result: elapsed >= limit ? "Time's up!" : undefined };
}
