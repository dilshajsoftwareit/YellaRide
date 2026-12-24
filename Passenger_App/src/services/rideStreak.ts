import AsyncStorage from '@react-native-async-storage/async-storage';

export type RideStreak = {
  currentStreak: number;
  lastCompletedDate: string | null;
  rewardUnlocked: boolean;
  rewardClaimed: boolean;
};

const initial: RideStreak = {
  currentStreak: 0, lastCompletedDate: null, rewardUnlocked: false, rewardClaimed: false,
};

type Action = 'check' | 'completed' | 'claim';

function localDate(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function transition(state: RideStreak, action: Action, now: Date): RideStreak {
  const today = localDate(now);
  // Compare local calendar dates, including days with a daylight-saving change.
  const yesterday = localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const last = state.lastCompletedDate;
  let next = state;
  if (last && last < yesterday && state.currentStreak) {
    next = { ...state, currentStreak: 0 };
  }
  if (action === 'completed' && (!last || last < today)) {
    const currentStreak = Math.min(30, next.currentStreak + 1);
    return {
      ...next, currentStreak, lastCompletedDate: today,
      rewardUnlocked: next.rewardUnlocked || currentStreak === 30,
    };
  }
  if (action === 'claim' && next.rewardUnlocked && !next.rewardClaimed) {
    return { ...next, rewardClaimed: true };
  }
  return next;
}

// Serialize read-modify-write operations and pin the account for each write.
let queue = Promise.resolve();
export function updateStreak(action: Action = 'check', now = new Date()) {
  const account = AsyncStorage.getItem('userPhone');
  const operation = queue.then(async () => {
    const phone = await account;
    if (!phone) return null;
    const key = 'rideStreak:' + phone;
    const raw = await AsyncStorage.getItem(key);
    const state: RideStreak = raw ? JSON.parse(raw) : initial;
    const next = transition(state, action, now);
    if (!raw || next !== state) await AsyncStorage.setItem(key, JSON.stringify(next));
    return next;
  });
  queue = operation.then(() => undefined, () => undefined);
  return operation;
}
