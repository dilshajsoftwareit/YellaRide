import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { rewardStore } from './rewards.mjs';
import { profileApi } from './profileApi.mjs';

const day = 86400000;
const start = Date.parse('2026-01-01T00:00:00+05:30');
function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let now = start;
  const store = rewardStore(db, () => now);
  const at = (n, offset = 0) => { now = start + (n - 1) * day + offset; };
  const ride = (n, status = 'completed', id = String(n)) => {
    at(n);
    return store.recordRide({ userId: 'a', rideId: id, status, completedAt: now });
  };
  return { db, store, at, ride, clock: () => now };
}

const counts = progress => progress.weeks.map(w => w.days.filter(d => d === 'completed').length);

test('one completed ride fills dot one, duplicate rides and cancellations do not add dots', t => {
  const { store, at, ride } = fixture(t);
  const check = () => store.progress('a');
  ride(1, 'cancelled');
  assert.deepEqual(counts(check()), [0, 0, 0, 0]);
  ride(2);
  assert.deepEqual(check().weeks[0].days, ['completed', ...Array(6).fill('pending')]);
  ride(2, 'completed', 'extra');
  at(2, day - 1);
  assert.equal(check().refreshInMs, 1);
  assert.deepEqual(counts(check()), [1, 0, 0, 0]);
  assert.equal(ride(3, 'completed', '2'), false);
  ride(3);
  assert.deepEqual(counts(check()), [2, 0, 0, 0]);
});

test('days 1-3 stay filled during day 4 and reset on day 5 even after a cold start', t => {
  const { db, clock, at, ride } = fixture(t);
  for (let i = 1; i <= 3; i++) ride(i);
  at(4, day - 1);
  const restarted = rewardStore(db, clock);
  assert.deepEqual(counts(restarted.progress('a')), [3, 0, 0, 0]);
  at(5);
  assert.deepEqual(counts(restarted.progress('a')), [0, 0, 0, 0]);
  ride(5);
  assert.deepEqual(counts(restarted.progress('a')), [1, 0, 0, 0]);
});

test('a missed day in week 2 resets only week 2, week 1 remains paid exactly once', t => {
  const { store, ride, at } = fixture(t);
  for (let n = 1; n <= 7; n++) ride(n);
  ride(7, 'completed', 'again');
  assert.deepEqual(counts(store.progress('a')), [7, 0, 0, 0]);
  assert.equal(store.wallet('a').balance, 25);
  assert.equal(store.wallet('a').transactions.length, 1);
  ride(8);
  ride(9);
  ride(10, 'cancelled');
  at(11);
  assert.deepEqual(counts(store.progress('a')), [7, 0, 0, 0]);
  assert.equal(store.wallet('a').balance, 25);
  ride(11);
  assert.deepEqual(counts(store.progress('a')), [7, 1, 0, 0]);
  at(60);
  assert.equal(store.wallet('a').balance, 25);
  assert.equal(store.progress('a').expiry, null);
  assert.equal(store.wallet('b').balance, 0);
});

test('delayed week 4 sets the deadline seven days after completion, not day 35', t => {
  const { store, ride, at } = fixture(t);
  for (let n = 1; n <= 10; n++) ride(n);
  for (let n = 20; n <= 40; n++) ride(n);
  const state = store.progress('a');
  assert.deepEqual(counts(state), [7, 7, 7, 7]);
  assert.equal(state.earned, 100);
  assert.match(state.expiry, /16 Feb 2026/);
  at(47, day - 1);
  assert.equal(store.wallet('a').balance, 100);
  at(48);
  assert.equal(store.wallet('a').balance, 0);
  ride(48);
  assert.deepEqual(counts(store.progress('a')), [1, 0, 0, 0]);
});

test('automatic credit, partial spending, exact IST expiry, restart only on completion', t => {
  const { db, store, at, ride } = fixture(t);
  for (let n = 1; n <= 28; n++) ride(n);
  // No progress or wallet request is needed to issue the credits.
  assert.equal(db.prepare('SELECT count(*) AS n FROM reward_wallet').get().n, 4);
  assert.equal(store.progress('a').earned, 100);
  assert.equal(store.progress('a').completedDays, 28);
  assert.match(store.progress('a').expiry, /4 Feb 2026/);
  assert.equal(store.spend('a', 'r1', 35).balance, 65);
  assert.equal(store.spend('a', 'r1', 35).balance, 65);
  assert.equal(store.spend('a', 'r2', 66).ok, false);
  assert.throws(() => store.spend('a', 'r3', -10));
  ride(29);
  ride(35);
  at(35, day - 1);
  assert.equal(store.wallet('a').balance, 65);
  at(36);
  assert.equal(store.spend('a', 'r2', 1).ok, false);
  assert.equal(store.wallet('a').balance, 0);
  assert.equal(store.wallet('a').transactions.filter(tx => tx.amount === -65).length, 1);
  ride(40, 'cancelled');
  assert.ok(store.progress('a').weeks.flatMap(w => w.days).every(d => d === 'pending'));
  for (let n = 45; n <= 51; n++) ride(n);
  assert.equal(store.wallet('a').balance, 25);
});

test('authenticated HTTP, trusted completions only, concurrent retries credit once per week', async t => {
  const { db, at, clock } = fixture(t);
  const api = profileApi(db, token => token === 'worker' ? { userId: 'worker', role: 'ride-service' }
    : token === 'rider' ? { userId: 'a', role: 'user' } : null, clock);
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => api.close());
  const request = (path, token, body) => fetch('http://127.0.0.1:' + api.address().port + path, {
    method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(body),
  });
  const forged = await request('/users/me/rewards/sync', 'rider', { rideId: 'fake', status: 'completed', completedAt: clock() });
  assert.equal(forged.status, 202);
  assert.equal((await forged.json()).confirmed, false);
  const path = '/internal/reward-rides';
  assert.equal((await request(path, 'rider', {})).status, 403);
  assert.equal((await request('/users/me/rewards', 'none')).status, 401);
  for (let n = 1; n <= 28; n++) {
    at(n);
    const res = await request(path, 'worker', { userId: 'a', rideId: String(n), status: 'completed', completedAt: clock() });
    assert.equal(res.status, 200);
  }
  assert.equal((await request('/users/me/rewards/withdraw', 'rider', {})).status, 404);
  await Promise.all(Array.from({ length: 8 }, (_, index) => request(path, 'worker', {
    userId: 'a', rideId: 'extra' + index, status: 'completed', completedAt: clock(),
  })));
  const result = await (await request('/users/me/rewards', 'rider')).json();
  assert.equal(result.earned, 100);
  assert.equal(result.completedDays, 28);
  const wallet = await (await request('/users/me/reward-wallet', 'rider')).json();
  assert.equal(wallet.balance, 100);
  assert.equal(wallet.transactions.length, 4);
});

test('an existing weekly credit survives migration without duplication and expires before rollover', t => {
  const { store, ride, db, clock } = fixture(t);
  for (let n = 1; n <= 6; n++) ride(n);
  const { start } = db.prepare('SELECT start FROM reward_cycles').get();
  db.prepare('INSERT INTO reward_wallet VALUES(?,?,?,?)').run('a', 'week:' + start + ':1', 25, clock());
  ride(7);
  assert.equal(store.wallet('a').balance, 25);
  for (let i = 8; i <= 28; i++) ride(i);
  assert.equal(ride(36, 'completed', '1'), false);
  ride(39);
  assert.equal(store.wallet('a').balance, 0);
  assert.equal(store.progress('a').completedDays, 1);
});

test('a fully spent week generates no expiry charge', t => {
  const { store, ride, at } = fixture(t);
  for (let n = 1; n <= 7; n++) ride(n);
  for (let n = 8; n <= 28; n++) ride(n);
  at(35, day - 1);
  assert.equal(store.spend('a', 'final', 100).ok, true);
  at(36);
  assert.equal(store.wallet('a').balance, 0);
  assert.equal(store.wallet('a').transactions.length, 5);
});

test('passenger sync uses only server-verified account, status and completion time', async t => {
  const { db, clock, at } = fixture(t);
  at(5);
  const api = profileApi(db, () => ({ userId: 'a', role: 'user' }), clock, async (account, rideId) => ({
    userId: rideId === 'foreign' ? 'b' : account,
    rideId, completedAt: clock(), status: rideId === 'cancelled' ? 'cancelled' : 'completed',
  }));
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => api.close());
  const url = 'http://127.0.0.1:' + api.address().port + '/users/me/rewards';
  const headers = { Authorization: 'Bearer rider' };
  const sync = async rideId => (await fetch(url + '/sync', {
    method: 'POST', headers, body: JSON.stringify({ rideId, completedAt: start, status: 'completed' }),
  })).json();
  assert.equal((await sync('foreign')).confirmed, false);
  assert.equal((await sync('cancelled')).confirmed, false);
  assert.equal((await sync('verified')).confirmed, true);
  assert.equal((await sync('verified')).confirmed, true);
  const state = await (await fetch(url, { headers })).json();
  assert.deepEqual(counts(state), [1, 0, 0, 0]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM reward_rides').get().n, 1);
});
