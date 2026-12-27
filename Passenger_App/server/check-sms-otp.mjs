import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { profileApi } from './profileApi.mjs';
import { smsOtp } from './smsOtp.mjs';

test('SMS login rejects the fixed code and only issues sessions for verified phones', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const api = profileApi(db);
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => api.close());
  const origin = 'http://127.0.0.1:' + api.address().port;
  const contact = '9876543210';
  const blocked = await fetch(origin + '/auth/otp/verify', {
    method: 'POST', body: JSON.stringify({ contact, otp: '123456' }),
  });
  assert.equal(blocked.status, 401);
  assert.deepEqual(await blocked.json(), { success: false });

  let requests = 0;
  const sms = smsOtp(db, {
    TWILIO_ACCOUNT_SID: 'test', TWILIO_AUTH_TOKEN: 'test', TWILIO_VERIFY_SERVICE_SID: 'test',
  }, async (url, { body }) => {
    requests++;
    assert.equal(body.get('To'), '+91' + contact);
    if (url.endsWith('/Verifications')) assert.equal(body.get('Channel'), 'sms');
    else assert.ok(url.endsWith('/VerificationCheck'));
    return Response.json({ to: body.get('To'), status: body.get('Code') === '384729' ? 'approved' : 'pending' });
  });
  const send = (status, data) => ({ status, ...data });
  assert.equal((await sms.handle('send', { contact }, send)).success, true);
  assert.equal((await sms.handle('verify', { contact, otp: '123456' }, send)).status, 401);
  assert.equal(requests, 1);
  assert.equal((await sms.handle('verify', { contact, otp: '384728' }, send)).status, 401);
  const approved = await sms.handle('verify', { contact, otp: '384729' }, send);
  assert.equal(sms.authenticate(approved.accessToken).userId, contact);
  const response = await fetch(origin + '/users/me', {
    headers: { Authorization: 'Bearer ' + approved.accessToken, 'X-Expected-Account': contact },
  });
  assert.equal(response.status, 404); // Authenticated, no profile yet.
  db.exec('UPDATE sms_sessions SET expires = 0');
  assert.equal(sms.authenticate(approved.accessToken), undefined);
  await sms.handle('send', { contact }, send);
  await sms.handle('send', { contact }, send);
  assert.equal((await sms.handle('send', { contact }, send)).status, 429);
  assert.equal((await smsOtp(db, {}).handle('send', { contact }, send)).status, 503);
});
