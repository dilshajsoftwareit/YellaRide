import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rewardStore } from './rewards.mjs';

// Development only. This isolated database has no production sessions or funds.
// Only opaque installation/account IDs, ride IDs and timestamps reach Metro.
export function demoRewards(root) {
  mkdirSync(join(root, '.expo'), { recursive: true });
  const db = new DatabaseSync(join(root, '.expo', 'demo-rewards.sqlite'));
  const store = rewardStore(db);
  return async (req, res) => {
    function send(status, data) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    }
    const account = req.headers['x-demo-account'];
    if (typeof account !== 'string' || !/^[a-f0-9-]{36}$/i.test(account)) return send(403, 'Demo account required');
    try {
      const path = req.url.slice('/__yellaride-demo/'.length);
      if (req.method === 'GET' && path === 'rewards') return send(200, store.progress(account));
      if (req.method === 'GET' && path === 'reward-wallet') return send(200, store.wallet(account));
      if (req.method !== 'POST') return send(404, 'Unknown route');
      let body = '';
      for await (const part of req) {
        body += part;
        if (body.length > 8192) return send(413, 'Too large');
      }
      const { rideId, amount, completedAt } = JSON.parse(body);
      if (typeof rideId !== 'string' || !rideId) return send(400, 'Invalid ride');
      if (path === 'rewards/sync') {
        store.recordRide({ userId: account, rideId: account + ':' + rideId, status: 'completed', completedAt });
        return send(200, { confirmed: true });
      }
      if (path === 'reward-wallet/pay') return send(200, store.spend(account, rideId, amount));
      return send(404, 'Unknown route');
    } catch {
      return send(400, 'Invalid demo request');
    }
  };
}
