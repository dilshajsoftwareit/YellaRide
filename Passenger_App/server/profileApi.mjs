import { rewardStore } from './rewards.mjs';
import { createServer } from 'node:http';
import { checkIdentityUpdate } from '../src/services/profileRules.ts';

const fields = ['name', 'gender', 'phone', 'email', 'dob', 'photo', 'addressLine', 'area', 'city', 'pincode'];

// authenticate must resolve the bearer token from a trusted server session.
// Never accept an account ID or a role from the profile payload.
export function profileApi(db, authenticate, clock, lookupRide) {
  const rewards = rewardStore(db, clock);
  db.exec('CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
  const find = db.prepare('SELECT data FROM profiles WHERE id = ?');
  const insert = db.prepare('INSERT INTO profiles (id, data) VALUES (?, ?)');
  const update = db.prepare('UPDATE profiles SET data = ? WHERE id = ?');

  return createServer(async (req, res) => {
    const send = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    try {
      const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
      const session = token && await authenticate(token);
      if (!session?.userId) return send(401, 'Sign in required');
      const expected = req.headers['x-expected-account'];
      if (expected && expected !== session.userId) return send(403, 'Account mismatch');
      if (req.url === '/users/me/rewards' && req.method === 'GET') {
        return send(200, rewards.progress(session.userId));
      }
      if (req.url === '/users/me/reward-wallet' && req.method === 'GET') {
        return send(200, rewards.wallet(session.userId));
      }
      if (req.url === '/users/me/rewards/sync' && req.method === 'POST') {
        const { rideId } = await readBody(req) ?? {};
        if (typeof rideId !== 'string' || !rideId) return send(400, 'Invalid ride');
        // A passenger may ask for reconciliation but cannot assert a fare, status or time.
        const known = db.prepare('SELECT 1 FROM reward_rides WHERE account=? AND ride=?');
        if (known.get(session.userId, rideId)) return send(200, { confirmed: true });
        const ride = await lookupRide?.(session.userId, rideId);
        if (ride?.userId !== session.userId || ride.rideId !== rideId || ride.status !== 'completed') {
          return send(202, { confirmed: false });
        }
        rewards.recordRide(ride);
        return send(200, { confirmed: !!known.get(session.userId, rideId) });
      }
      const rideEvent = req.url === '/internal/reward-rides';
      const payment = req.url === '/users/me/reward-wallet/pay';
      if (rideEvent && session.role !== 'ride-service') return send(403, 'Forbidden');
      if (rideEvent || payment) {
        if (req.method !== 'POST') return send(405, 'Method not allowed');
        const event = await readBody(req);
        if (!event || typeof event !== 'object') return send(400, 'Invalid event');
        if (rideEvent) return send(200, { recorded: rewards.recordRide(event) });
        return send(200, rewards.spend(session.userId, event.rideId, event.amount));
      }
      const correction = /^\/support\/profiles\/([^/]+)$/.exec(req.url);
      if (correction && !['support', 'admin'].includes(session.role)) return send(403, 'Forbidden');
      if (!correction && req.url !== '/users/me') return send(404, 'Unknown route');
      const id = correction ? decodeURIComponent(correction[1]) : session.userId;
      if (req.method === 'GET' && !correction) {
        const row = find.get(id);
        return row ? send(200, JSON.parse(row.data)) : send(404, 'No account');
      }
      const creating = req.method === 'POST';
      if (req.method !== 'PUT' && (!creating || correction)) return send(405, 'Method not allowed');
      const patch = await readBody(req);
      const allowed = correction ? ['name', 'gender'] : fields;
      if (!patch || typeof patch !== 'object' || Array.isArray(patch) ||
          Object.entries(patch).some(([key, v]) => !allowed.includes(key) ||
            (typeof v !== 'string' && !(key === 'email' && v === null)))) {
        return send(400, 'Invalid profile fields');
      }
      if (creating && !patch.name) return send(400, 'Name required');
      if (correction && patch.gender === '') return send(400, 'Choose a gender');
      db.exec('BEGIN IMMEDIATE');
      try {
        const row = find.get(id);
        if (creating && row) return send(409, 'Account already exists');
        if (!creating && !row) return send(404, 'No account');
        const saved = row ? JSON.parse(row.data) : {};
        try {
          checkIdentityUpdate(correction ? {} : saved, patch);
        } catch (error) {
          return send(error.message.startsWith('Contact support') ? 403 : 400, error.message);
        }
        const profile = { ...saved, ...patch };
        if (creating) insert.run(id, JSON.stringify(profile));
        else update.run(JSON.stringify(profile), id);
        db.exec('COMMIT');
        send(creating ? 201 : 200, profile);
      } finally {
        if (db.isTransaction) db.exec('ROLLBACK');
      }
    } catch (error) {
      if (error instanceof RangeError) return send(error.code === 'BODY_TOO_LARGE' ? 413 : 400, error.message);
      if (error instanceof SyntaxError) return send(400, 'Invalid JSON');
      send(500, 'Request failed');
    }
  });
}

async function readBody(req) {
  let body = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 65536) throw Object.assign(new RangeError('Payload too large'), { code: 'BODY_TOO_LARGE' });
  }
  return JSON.parse(body);
}
