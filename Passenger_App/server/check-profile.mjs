import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { profileApi } from './profileApi.mjs';

test('direct HTTP updates preserve locked fields and restrict support corrections', async t => {
  const db = new DatabaseSync(':memory:');
  const sessions = new Map([
    ['rider', { userId: '1', verifiedPhone: '+916305938614', role: 'user' }],
    ['staff', { userId: '2', role: 'support' }],
    ['legacy', { userId: '4', role: 'user' }],
    ['other', { userId: '3', role: 'user' }],
  ]);
  db.exec('CREATE TABLE profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
  db.prepare('INSERT INTO profiles VALUES (?, ?)').run('9123456789', JSON.stringify({ phone: '9191234567' }));
  db.prepare('INSERT INTO profiles VALUES (?, ?)').run('4', JSON.stringify({ name: 'Legacy', gender: 'Other' }));
  const api = profileApi(db, token => sessions.get(token));
  assert.equal(JSON.parse(db.prepare('SELECT data FROM profiles').get().data).phone, '+919123456789');
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => { api.close(); db.close(); });
  async function request(status, method, data, token = 'rider', path = '/users/me') {
    const response = await fetch('http://127.0.0.1:' + api.address().port + path, {
      method, headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(data),
    });
    assert.equal(response.status, status);
    return response.json();
  }
  await request(401, 'PUT', {}, 'unknown');
  await request(201, 'POST', { name: 'Anita', gender: 'Female' });
  await request(409, 'POST', { name: 'Replacement' });
  for (const name of ['', '   ', 'A', 'A1', 'A\u{1f600}', '...-', 'A'.repeat(51)]) {
    await request(400, 'PUT', { name });
  }
  assert.equal((await request(200, 'GET')).name, 'Anita');
  for (const name of ['Li', 'A'.repeat(50), "O'Neil-Smith", 'A. Rao', '\u0928\u093f\u0915\u093f\u0924\u093e']) {
    assert.equal((await request(200, 'PUT', { name })).name, name);
  }
  const renamed = await request(200, 'PUT', { name: '  Anita   Rao  ' });
  assert.deepEqual(renamed, { name: 'Anita Rao', gender: 'Female', phone: '+916305938614' });
  await request(403, 'PUT', { gender: 'Male' });
  await request(403, 'PUT', { gender: '' });
  await request(400, 'PUT', { role: 'admin', name: 'Replacement' });
  await request(400, 'PUT', { phone: '9000000001' });
  assert.equal((await request(200, 'GET')).phone, '+916305938614');
  db.prepare('UPDATE profiles SET data = ? WHERE id = ?').run(
    JSON.stringify({ name: 'Anita', gender: 'Female', phone: '9163059386' }), '1');
  assert.equal((await request(200, 'GET')).phone, '+916305938614');
  const changes = { photo: 'image', email: 'a@example.org', dob: '2000-01-01', addressLine: 'Home' };
  assert.equal((await request(200, 'PUT', changes)).phone, '+916305938614');
  await request(403, 'PUT', { name: 'Corrected' }, 'rider', '/support/profiles/1');
  await request(200, 'PUT', { name: 'Corrected' }, 'staff', '/support/profiles/1');
  assert.equal((await request(200, 'GET')).name, 'Corrected');
  await request(400, 'POST', { name: 'Alex', gender: 'Other' }, 'other');
  assert.equal((await request(200, 'PUT', { name: 'Updated' }, 'legacy')).gender, 'Other');
  assert.equal((await request(200, 'PUT', { gender: 'Other' }, 'legacy')).gender, 'Other');
  await request(403, 'PUT', { gender: 'Female' }, 'legacy');
  await request(201, 'POST', { name: 'Alex' }, 'other');
  await request(200, 'PUT', { gender: 'Prefer not to say' }, 'other');
  await request(403, 'PUT', { gender: 'Male' }, 'other');
});
