import { beforeEach, expect, it, vi } from 'vitest';
import { updateStreak } from './rideStreak';

const db = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => db.get(key) ?? null,
    setItem: async (key: string, value: string) => { db.set(key, value); },
  },
}));

beforeEach(() => {
  db.clear();
  db.set('userPhone', 'a');
});

const day = (n: number) => new Date(2026, 11, n, 0, 1);
const ride = (n: number) => updateStreak('completed', day(n));

it('starts empty and counts the first completed ride', async () => {
  expect(await updateStreak('check', day(1))).toMatchObject({ currentStreak: 0, lastCompletedDate: null });
  expect(await ride(1)).toMatchObject({ currentStreak: 1, lastCompletedDate: '2026-12-01' });
});

it('counts two simultaneous rides on the same day once', async () => {
  await Promise.all([ride(1), ride(1)]);
  expect((await updateStreak('check', day(1)))?.currentStreak).toBe(1);
});

it('keeps yesterday until local midnight and advances across a year boundary', async () => {
  await updateStreak('completed', new Date(2026, 11, 31, 23, 59));
  expect((await updateStreak('check', day(32)))?.currentStreak).toBe(1);
  expect((await ride(32))?.currentStreak).toBe(2);
});

it('resets after a full missed day, with or without opening the app', async () => {
  await ride(1);
  await ride(2);
  expect((await updateStreak('check', day(4)))?.currentStreak).toBe(0);
  expect((await ride(4))?.currentStreak).toBe(1);
  expect((await ride(6))?.currentStreak).toBe(1);
});

it('unlocks only on day 30, retains the reward after a gap and claims once', async () => {
  for (let i = 1; i < 30; i++) await ride(i);
  expect(await updateStreak('claim', day(29))).toMatchObject({ rewardUnlocked: false, rewardClaimed: false });
  expect(await ride(30)).toMatchObject({ currentStreak: 30, rewardUnlocked: true });
  expect((await ride(31))?.currentStreak).toBe(30);
  expect(await updateStreak('check', day(33))).toMatchObject({ currentStreak: 0, rewardUnlocked: true });
  const claimed = await updateStreak('claim', day(33));
  expect(claimed?.rewardClaimed).toBe(true);
  expect(await updateStreak('claim', day(33))).toEqual(claimed);
  expect((await ride(34))?.rewardClaimed).toBe(true);
});

it('separates accounts and does not save guest rides', async () => {
  await ride(1);
  db.set('userPhone', 'b');
  expect((await updateStreak('check', day(1)))?.currentStreak).toBe(0);
  db.delete('userPhone');
  expect(await ride(2)).toBeNull();
  db.set('userPhone', 'a');
  expect((await ride(2))?.currentStreak).toBe(2);
});
