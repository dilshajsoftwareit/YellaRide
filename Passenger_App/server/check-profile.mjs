import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { profileApi } from './profileApi.mjs';

test('direct HTTP updates preserve locked fields and restrict support corrections', async t => {
  const db = new DatabaseSync(':memory:');
  const sessions = new Map([
    ['rider', { userId: '1', role: 'user' }],
    ['staff', { userId: '2', role: 'support' }],
    ['other', { userId: '3', role: 'user' }],
  ]);
  const api = profileApi(db, token => sessions.get(token));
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
  await request(403, 'PUT', { name: 'Replacement', city: 'Changed' });
  await request(403, 'PUT', { gender: 'Male' });
  await request(403, 'PUT', { gender: '' });
  await request(400, 'PUT', { role: 'admin', name: 'Replacement' });
  assert.deepEqual(await request(200, 'PUT', { phone: '9000000001' }),
    { name: 'Anita', gender: 'Female', phone: '9000000001' });
  await request(403, 'PUT', { name: 'Corrected' }, 'rider', '/support/profiles/1');
  await request(200, 'PUT', { name: 'Corrected' }, 'staff', '/support/profiles/1');
  assert.equal((await request(200, 'GET')).name, 'Corrected');
  await request(201, 'POST', { name: 'Alex' }, 'other');
  await request(200, 'PUT', { gender: 'Other' }, 'other');
  await request(403, 'PUT', { gender: 'Male' }, 'other');
});
