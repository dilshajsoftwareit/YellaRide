const DAY = 86400000;
// Asia/Kolkata is UTC+05:30 year-round for all supported ride dates.
const IST = 330 * 60000;
const indiaDay = ms => Math.floor((ms + IST) / DAY);
const dateLabel = day => new Date(day * DAY).toLocaleDateString('en-IN', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
});

export function rewardStore(db, clock = Date.now) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS reward_rides (
      ride TEXT PRIMARY KEY, account TEXT NOT NULL, day INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reward_by_day ON reward_rides(account, day);
    CREATE TABLE IF NOT EXISTS reward_cycles (
      account TEXT PRIMARY KEY, start INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reward_wallet (
      account TEXT NOT NULL, id TEXT NOT NULL, amount INTEGER NOT NULL,
      date INTEGER NOT NULL, PRIMARY KEY(account, id)
    );
  `);
  function transaction(action) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = action(clock());
      db.exec('COMMIT');
      return result;
    } finally {
      if (db.isTransaction) db.exec('ROLLBACK');
    }
  }
  const cycle = account => db.prepare('SELECT start FROM reward_cycles WHERE account=?').get(account)?.start;
  const entry = (account, id) => db.prepare('SELECT amount FROM reward_wallet WHERE account=? AND id=?').get(account, id);
  const post = db.prepare('INSERT INTO reward_wallet(account,id,amount,date) VALUES(?,?,?,?)');
  const balance = account => db.prepare('SELECT COALESCE(SUM(amount),0) AS total FROM reward_wallet WHERE account=?').get(account).total;

  // Only the trusted ride service supplies final status, account, ride ID and completion time.
  function recordRide({ userId, rideId, status, completedAt }) {
    if (status !== 'completed') return false;
    return transaction(now => {
      if (typeof userId !== 'string' || !userId || typeof rideId !== 'string' || !rideId ||
          !Number.isSafeInteger(completedAt) || completedAt <= 0 || completedAt > now) {
        throw new RangeError('Invalid completed ride');
      }
      const day = indiaDay(completedAt);
      const inserted = db.prepare('INSERT OR IGNORE INTO reward_rides VALUES(?,?,?)').run(rideId, userId, day);
      if (!inserted.changes) return false;
      const start = cycle(userId);
      if (start === undefined) {
        db.prepare('INSERT INTO reward_cycles VALUES(?,?)').run(userId, day);
      } else {
        const previous = streak(userId, start, indiaDay(now));
        if (previous.cutoff !== null && day >= previous.cutoff) {
          settle(userId, now);
          db.prepare('UPDATE reward_cycles SET start=? WHERE account=?').run(day, userId);
        }
      }
      settle(userId, now);
      return true;
    });
  }

  // Only the unfinished run breaks. Completed seven-day blocks are permanent
  // until seven full India calendar days have passed after the fourth block.
  function streak(account, start, today) {
    let weeks = 0;
    let run = 0;
    let last;
    if (start !== undefined) {
      const days = db.prepare(
        'SELECT DISTINCT day FROM reward_rides WHERE account=? AND day BETWEEN ? AND ? ORDER BY day'
      ).iterate(account, start, today);
      for (const { day } of days) {
        if (day !== last + 1) run = 0;
        last = day;
        if (++run === 7) {
          run = 0;
          if (++weeks === 4) return { weeks, run, cutoff: day + 8 };
        }
      }
    }
    if (last !== undefined && today > last + 1) run = 0;
    return { weeks, run, cutoff: null };
  }

  function settle(account, now) {
    const today = indiaDay(now);
    const start = cycle(account);
    const state = streak(account, start, today);
    const expired = state.cutoff !== null && today >= state.cutoff;
    // Old fixed-week credits may have gaps in their week numbers. Count each
    // existing key once before issuing any additional milestone credit.
    const credits = start === undefined ? [] : db.prepare(
      'SELECT id FROM reward_wallet WHERE account=? AND id LIKE ? ORDER BY date,id'
    ).all(account, 'week:' + start + ':%').map(row => row.id);
    if (expired) {
      const id = 'expiry:' + start;
      if (!entry(account, id)) {
        const cutoff = state.cutoff * DAY - IST;
        const unused = db.prepare(`
          SELECT COALESCE(SUM(amount),0) AS total FROM reward_wallet
          WHERE account=? AND (id LIKE ? OR (id LIKE 'ride:%' AND date>=? AND date<?))
        `).get(account, 'week:' + start + ':%', start * DAY - IST, cutoff).total;
        if (unused > 0) post.run(account, id, -unused, cutoff);
      }
    } else {
      for (let slot = 1; credits.length < state.weeks; slot++) {
        const id = 'week:' + start + ':' + slot;
        if (credits.includes(id)) continue;
        post.run(account, id, 25, now);
        credits.push(id);
      }
    }
    const completedDays = expired ? 0 : state.weeks * 7 + state.run;
    const weeks = Array.from({ length: 4 }, (_, i) => {
      const days = Array.from({ length: 7 }, (_, j) => i * 7 + j < completedDays ? 'completed' : 'pending');
      const unlocked = i < state.weeks && !expired;
      return { days, unlocked, creditId: unlocked ? credits[i] : null };
    });
    return {
      weeks, earned: expired ? 0 : state.weeks * 25, completedDays,
      expiry: state.cutoff !== null && !expired ? dateLabel(state.cutoff - 1) : null,
      refreshInMs: (today + 1) * DAY - IST - now,
    };
  }

  function progress(account) {
    return transaction(now => settle(account, now));
  }

  function wallet(account) {
    return transaction(now => {
      settle(account, now);
      return {
        balance: balance(account),
        transactions: db.prepare('SELECT id, amount, date FROM reward_wallet WHERE account=? ORDER BY date DESC').all(account),
      };
    });
  }

  // Spending can only reduce the caller's own reward balance. Never accept a credit amount.
  function spend(account, rideId, amount) {
    if (typeof rideId !== 'string' || !rideId || !Number.isSafeInteger(amount) || amount <= 0) {
      throw new RangeError('Invalid payment');
    }
    return transaction(now => {
      settle(account, now);
      const id = 'ride:' + rideId;
      const prior = entry(account, id);
      if (prior) return { ok: prior.amount === -amount, balance: balance(account) };
      if (balance(account) < amount) return { ok: false, balance: balance(account) };
      post.run(account, id, -amount, now);
      return { ok: true, balance: balance(account) };
    });
  }
  return { recordRide, progress, wallet, spend };
}
