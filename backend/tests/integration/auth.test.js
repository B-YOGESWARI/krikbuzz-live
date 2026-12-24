import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

let t;
before(async () => { t = await startTestServer(); });
after(async () => { await t.stop(); });

test('GET /api/health -> {status:"ok"}', async () => {
  const r = await t.api('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: 'ok' });
});

test('signup returns token + user; role is always fan', async () => {
  const email = `x${Date.now()}@fans.test`;
  const r = await t.api('POST', '/api/auth/signup', { body: { email, password: 'password123', name: 'Asha', role: 'admin' } });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.equal(r.body.user.email, email);
  assert.equal(r.body.user.role, 'fan');
  assert.equal(r.body.user.password_hash, undefined);
  const dup = await t.api('POST', '/api/auth/signup', { body: { email: email.toUpperCase(), password: 'password123', name: 'Asha' } });
  assert.equal(dup.status, 409);
});

test('signup validation', async () => {
  assert.equal((await t.api('POST', '/api/auth/signup', { body: { email: 'bad', password: 'password123', name: 'A' } })).status, 400);
  assert.equal((await t.api('POST', '/api/auth/signup', { body: { email: 'a@b.co', password: 'short', name: 'A' } })).status, 400);
  assert.equal((await t.api('POST', '/api/auth/signup', { body: { email: 'a@b.co', password: 'password123' } })).status, 400);
});

test('login works and wrong password is 401', async () => {
  const email = `l${Date.now()}@fans.test`;
  await t.api('POST', '/api/auth/signup', { body: { email, password: 'password123', name: 'Ravi' } });
  const ok = await t.api('POST', '/api/auth/login', { body: { email, password: 'password123' } });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  assert.equal(ok.body.user.name, 'Ravi');
  assert.equal((await t.api('POST', '/api/auth/login', { body: { email, password: 'nope-nope' } })).status, 401);
  assert.equal((await t.api('POST', '/api/auth/login', { body: { email: 'ghost@fans.test', password: 'password123' } })).status, 401);
});

test('bearer token is required and verified', async () => {
  const fan = await t.signup();
  assert.equal((await t.api('GET', '/api/auth/me')).status, 401);
  assert.equal((await t.api('GET', '/api/auth/me', { token: `${fan.token}x` })).status, 401);
  const me = await t.api('GET', '/api/auth/me', { token: fan.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.role, 'fan');
});

test('POST /simulate is admin only (401 anonymous, 403 fan, 200 admin)', async () => {
  const fan = await t.signup();
  assert.equal((await t.api('POST', '/api/matches/demo/simulate', { body: { action: 'step' } })).status, 401);
  assert.equal((await t.api('POST', '/api/matches/demo/simulate', { token: fan.token, body: { action: 'step' } })).status, 403);
  const ok = await t.api('POST', '/api/matches/demo/simulate', { token: t.admin.token, body: { action: 'step' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.balls.length, 1);
  assert.equal((await t.api('GET', '/api/admin/stats', { token: fan.token })).status, 403);
  assert.equal((await t.api('GET', '/api/admin/stats', { token: t.admin.token })).status, 200);
  assert.equal((await t.api('POST', '/api/matches/demo/simulate', { token: t.admin.token, body: { action: 'stop' } })).status, 409);
});
