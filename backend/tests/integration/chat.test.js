import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

let t;
before(async () => { t = await startTestServer(); });
after(async () => { await t.stop(); });

test('chat: auth, validation, 5 per 10s rate limit (429), abuse blocked (422), realtime fan-out', async () => {
  const id = await t.newMatch();
  const fan = await t.signup('Chatty');
  const other = await t.signup('Other');
  const listener = await t.wsConnect(id, 0);

  assert.equal((await t.api('POST', `/api/matches/${id}/chat`, { body: { text: 'hi' } })).status, 401);
  assert.equal((await t.api('POST', `/api/matches/${id}/chat`, { token: fan.token, body: { text: '   ' } })).status, 400);

  for (let i = 1; i <= 5; i += 1) {
    const r = await t.api('POST', `/api/matches/${id}/chat`, { token: fan.token, body: { text: `message ${i}` } });
    assert.equal(r.status, 201, `message ${i}`);
    assert.equal(r.body.message.name, 'Chatty');
  }
  const limited = await t.api('POST', `/api/matches/${id}/chat`, { token: fan.token, body: { text: 'one too many' } });
  assert.equal(limited.status, 429);

  const abusive = await t.api('POST', `/api/matches/${id}/chat`, { token: other.token, body: { text: 'you f*cking idiot, fuck off' } });
  assert.equal(abusive.status, 422);
  assert.equal(abusive.body.error.code, 'MESSAGE_BLOCKED');

  await t.until(listener, (w) => w.msgs.filter((m) => m.type === 'chat').length === 5);
  const history = await t.api('GET', `/api/matches/${id}/chat`);
  assert.deepEqual(history.body.messages.map((m) => m.text), [1, 2, 3, 4, 5].map((i) => `message ${i}`));
  listener.close();
});
