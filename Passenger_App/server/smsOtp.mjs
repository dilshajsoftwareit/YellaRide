import { createHash, randomBytes } from 'node:crypto';
import { verifiedPhone } from '../src/services/verifiedPhone.ts';

const digest = value => createHash('sha256').update(value).digest('hex');

export function smsOtp(db, env = process.env, request = fetch) {
  const { TWILIO_ACCOUNT_SID: account, TWILIO_AUTH_TOKEN: secret, TWILIO_VERIFY_SERVICE_SID: service } = env;
  db.exec(`
    CREATE TABLE IF NOT EXISTS sms_sessions (hash TEXT PRIMARY KEY, phone TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sms_limits (id TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);
  `);
  const session = db.prepare('SELECT phone FROM sms_sessions WHERE hash = ? AND expires > ?');
  const bump = db.prepare(`INSERT INTO sms_limits VALUES (?, 1, ?)
    ON CONFLICT(id) DO UPDATE SET attempts = attempts + 1 RETURNING attempts`);

  function authenticate(token) {
    const row = session.get(digest(token), Date.now());
    return row && { userId: row.phone.slice(3), verifiedPhone: row.phone, role: 'user' };
  }

  async function handle(action, body, send) {
    const phone = typeof body?.contact === 'string' && verifiedPhone(body.contact);
    const checking = action === 'verify';
    if (!phone || (checking && (typeof body.otp !== 'string' || !/^\d{6}$/.test(body.otp)))) {
      return send(400, { success: false });
    }
    if (checking && body.otp === '123456') return send(401, { success: false });
    if (!account || !secret || !service) return send(503, { success: false });

    const now = Date.now();
    db.prepare('DELETE FROM sms_limits WHERE expires <= ?').run(now);
    db.prepare('DELETE FROM sms_sessions WHERE expires <= ?').run(now);
    if (bump.get(action + phone, now + 600000).attempts > (checking ? 5 : 3) ||
        bump.get('global-' + action, now + 60000).attempts > 100) {
      return send(429, { success: false });
    }
    const endpoint = checking ? 'VerificationCheck' : 'Verifications';
    const url = 'https://verify.twilio.com/v2/Services/' + encodeURIComponent(service) + '/' + endpoint;
    const response = await request(url, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(account + ':' + secret).toString('base64') },
      body: new URLSearchParams(checking ? { To: phone, Code: body.otp } : { To: phone, Channel: 'sms' }),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    if (!response.ok) return send(response.status === 404 && checking ? 401 : 503, { success: false });
    const result = await response.json();
    if (result.to !== phone) return send(502, { success: false });
    if (!checking) return send(200, { success: result.status === 'pending' });
    if (result.status !== 'approved') return send(401, { success: false });

    const accessToken = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sms_sessions VALUES (?, ?, ?)').run(digest(accessToken), phone, now + 86400000 * 30);
    return send(200, { success: true, accessToken });
  }
  return { handle, authenticate };
}
