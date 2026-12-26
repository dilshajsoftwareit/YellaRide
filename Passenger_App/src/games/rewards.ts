import storage from '@react-native-async-storage/async-storage';
import type { RootStackParamList } from '../navigation/types';
import { catalog, chooseGame, type GameId } from './catalog';
import { completedCount, emptyBest, levelOrder, won, type Progress, type Round } from './merge';

const DAY = 86400000;
export const RETENTION = 30 * DAY;
type Rating = RootStackParamList['Rating'];
type Scores = Progress['best'];
type Highs = Partial<Record<GameId, number>>;
export type RideReward = {
  ride: string;
  game: GameId;
  rideAt: number;
  expires: number;
  status: 'active' | 'completed' | 'expired';
  statusAt?: number;
  score?: number;
  sequence: number;
  started?: number;
  invite?: boolean;
};
export type Attempt = { account: string; ride: string; game: GameId; sequence: number };
type Library = {
  issued: string[];
  pending: Rating[];
  rewards: RideReward[];
  last?: GameId;
  player: { best: Scores; completed: number };
  scores: Highs;
};
type Legacy = {
  rideId: string;
  passengerId: string;
  gameId?: GameId;
  pending?: Rating;
  awardedAt?: number;
  expiresAt?: number;
  completedAt?: number;
  failedAt?: number;
  progress?: Progress;
  invitePending?: boolean;
  showRewards?: boolean;
  shownAt?: number;
};

function improve(best: Scores, scores?: Scores) {
  for (const key of levelOrder) {
    const value = scores?.[key];
    if (typeof value === 'number' && Number.isFinite(value) && value > best[key]) best[key] = value;
  }
}

function addReward(lib: Library, ride: string, at: number, assigned?: GameId) {
  const game = assigned ?? chooseGame(catalog, lib.last)?.id;
  if (!game) throw Error('No game available');
  const row: RideReward = { ride, game, rideAt: at, expires: at + DAY, status: 'active', sequence: 0 };
  lib.rewards.unshift(row);
  lib.last = game;
  return row;
}

// Upgrade the previous phone cache once, retaining scores even when old
// history is past the retention deadline. Never restart a missing timer.
async function migrate(owner: string, entries: Legacy[]): Promise<Library> {
  const old = JSON.parse((await storage.getItem('yellaGames:2048:' + owner)) ?? '{}');
  const player = {
    best: { ...emptyBest },
    completed:
      Number.isInteger(old?.completed) && old.completed >= 0 && old.completed <= 3
        ? Number(old.completed)
        : 0,
  };
  improve(player.best, old);
  const lib: Library = {
    player,
    scores: JSON.parse((await storage.getItem('gameHighs:' + owner)) ?? '{}'),
    issued: [],
    pending: [],
    rewards: [],
  };
  const rides: { id: string; date: number; kind: string; status: string }[] = entries.length
    ? JSON.parse((await storage.getItem('history:' + owner)) ?? '[]')
    : [];
  for (const entry of [...entries].reverse()) {
    if (entry.passengerId !== owner || lib.issued.includes(entry.rideId)) continue;
    const ride = rides.find((item) => item.kind === 'ride' && item.id === entry.rideId);
    if (ride?.status === 'cancelled') continue;
    lib.issued.push(entry.rideId);
    if (entry.pending) lib.pending.unshift(entry.pending);
    const round = entry.progress?.round;
    if (entry.gameId === 'game-2048') {
      improve(player.best, entry.progress?.best);
      if (entry.completedAt != null) player.completed = completedCount(player.completed, round);
    }
    const at = entry.awardedAt ?? (ride?.status === 'completed' ? ride.date : undefined);
    if (at == null || !Number.isFinite(at)) continue;
    if (entry.gameId && String(entry.gameId) !== 'rock-paper-scissors' && !catalog.some((g) => g.id === entry.gameId)) continue;
    const row = addReward(lib, entry.rideId, at, entry.gameId);
    row.expires = entry.expiresAt ?? row.expires;
    row.invite = !!(entry.invitePending || entry.showRewards) && !entry.shownAt;
    if (entry.completedAt != null && !entry.failedAt && (!round?.result || won(round))) {
      row.status = 'completed';
      row.statusAt = entry.completedAt;
      row.score = round?.score;
    }
  }
  return lib;
}

function maintain(lib: Library, now: number) {
  for (const r of lib.rewards) {
    if (r.status === 'active' && now >= r.expires) {
      r.status = 'expired';
      r.statusAt = r.expires;
      // An unseen invitation can still open free play after reward expiry.
    } else if (r.status === 'active' && String(r.game) === 'rock-paper-scissors') {
      const replacement = chooseGame(catalog, lib.last);
      if (replacement) {
        r.game = replacement.id;
        lib.last = replacement.id;
        delete r.started;
      }
    }
  }
  lib.rewards = lib.rewards.filter((r) => r.statusAt == null || now < r.statusAt + RETENTION);
}

// Serialize mutations and commit the reward and personal best in one write.
let tail = Promise.resolve();
function transact<T>(run: (lib: Library, owner: string, now: number) => T) {
  const task = tail.then(async () => {
    const owner = await storage.getItem('userPhone');
    if (!owner) throw Error('Sign in required');
    const key = 'rideGames:v1:' + owner;
    const raw = await storage.getItem(key);
    const data: Legacy[] | Library = JSON.parse(raw ?? '[]');
    const lib = Array.isArray(data) ? await migrate(owner, data) : data;
    const now = Date.now();
    maintain(lib, now);
    const cleaned = JSON.stringify(lib);
    if (raw !== cleaned) await storage.setItem(key, cleaned);
    const result = run(lib, owner, now);
    const next = JSON.stringify(lib);
    if (next !== cleaned) await storage.setItem(key, next);
    return result;
  });
  tail = task.then(
    () => {},
    () => {},
  );
  return task;
}
export async function maintainGames() {
  if (await storage.getItem('userPhone')) await transact(() => undefined);
}
export function recordPaidRide(params: Rating) {
  const at = Date.now();
  return transact((lib) => {
    if (!lib.issued.includes(params.rideId)) {
      addReward(lib, params.rideId, at);
      lib.issued.push(params.rideId);
      lib.pending.unshift(params);
    }
    return { pending: lib.pending.find((r) => r.rideId === params.rideId) };
  });
}
export const pendingRating = () => transact((lib) => lib.pending[0]);
export function ratingTransition(rideId: string) {
  let locked = false,
    submitted = false;
  return async (submit?: () => Promise<void>) => {
    if (locked) return;
    locked = true;
    try {
      if (submit && !submitted) {
        await submit();
        submitted = true;
      }
      await transact((lib) => {
        if (!lib.issued.includes(rideId)) throw Error('Missing paid ride');
        const index = lib.pending.findIndex((r) => r.rideId === rideId);
        if (index < 0) return;
        lib.pending.splice(index, 1);
        const row = lib.rewards.find((r) => r.ride === rideId);
        if (row && row.status !== 'completed') row.invite = true;
      });
      return submitted ? 'submitted' : 'skipped';
    } catch (e) {
      locked = false;
      throw e;
    }
  };
}
// Reading a pending invitation must not consume it if Home loses focus before presentation.
export const pendingInvitation = () =>
  transact(lib => lib.rewards.find(row => row.invite && row.status !== 'completed'));

export const claimInvitation = (rideId?: string) =>
  transact((lib) => {
    const row = lib.rewards.find((r) => r.invite && r.status !== 'completed' &&
      (rideId === undefined || r.ride === rideId));
    if (!row) return;
    const game = catalog.find((g) => g.id === row.game);
    delete row.invite;
    if (game) return { ...game, rideId: row.ride };
  });
export const loadLibrary = () =>
  transact((lib, _, now) => ({
    now,
    player: lib.player,
    scores: lib.scores,
    rewards: lib.rewards
      .filter((row) => !lib.pending.some((p) => p.rideId === row.ride))
      .sort((a, b) => (b.statusAt ?? b.rideAt) - (a.statusAt ?? a.rideAt)),
  }));
export const loadProgress = () => transact((lib) => lib.player);
export const localHighs = () => transact((lib) => lib.scores);
export const saveFreeScores = (best: Scores, round?: Round) =>
  transact((lib) => {
    improve(lib.player.best, best);
    lib.player.completed = completedCount(lib.player.completed, round);
  });
export function speedScore(elapsed: number) {
  return Math.max(1, Math.round(1000000 / (1000 + Math.max(0, elapsed))));
}
export const recordHigh = (game: GameId, score: number) =>
  transact((lib) => {
    if (score > (lib.scores[game] ?? 0)) lib.scores[game] = score;
  });
export function startAttempt(ride: string, game: GameId): Promise<Attempt> {
  return transact((lib, account, now) => {
    const row = lib.rewards.find((r) => r.ride === ride && r.game === game);
    if (!row || row.status !== 'active' || lib.pending.some((p) => p.rideId === ride))
      throw Error('Reward unavailable or expired.');
    row.started = now;
    row.sequence++;
    return { account, ride, game, sequence: row.sequence };
  });
}
type Result = { round: Round } | { failed: boolean; elapsed: number };
export function finishAttempt(attempt: Attempt, result: Result) {
  return transact((lib, owner, now) => {
    const row = lib.rewards.find((r) => r.ride === attempt.ride && r.game === attempt.game);
    if (owner !== attempt.account || !row || row.sequence !== attempt.sequence)
      throw Error('Invalid attempt');
    if (row.status === 'completed') return { score: row.score };
    // A previously admitted attempt may finish after expiry, but cannot restart.
    if (row.started == null || row.started >= row.expires) throw Error('Attempt already ended');
    delete row.started;
    let score: number;
    if ('round' in result) {
      if (row.game !== 'game-2048' || !result.round.result) throw Error('Invalid merge result');
      const round = result.round;
      improve(lib.player.best, { ...emptyBest, [round.level]: round.score });
      if (!won(round)) return {};
      lib.player.completed = completedCount(lib.player.completed, round);
      score = round.score;
    } else {
      if (row.game === 'game-2048') throw Error('Missing merge result');
      if (result.failed) return {};
      score = speedScore(result.elapsed);
      if (score > (lib.scores[row.game] ?? 0)) lib.scores[row.game] = score;
    }
    row.status = 'completed';
    row.statusAt = now;
    row.score = score;
    delete row.invite;
    return { score };
  });
}
