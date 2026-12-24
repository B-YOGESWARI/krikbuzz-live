import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

let t;
before(async () => { t = await startTestServer(); });
after(async () => { await t.stop(); });

test('every ball reaches 50 connected fans, in order, within 1 second', async () => {
  const id = await t.newMatch({ oversPerInnings: 5 });
  const clients = await Promise.all(Array.from({ length: 50 }, () => t.wsConnect(id, 0)));
  await Promise.all(clients.map((c) => t.until(c, (w) => w.msgs.some((m) => m.type === 'replay_complete'))));
  await t.step(id, 5);
  await Promise.all(clients.map((c) => t.until(c, (w) => w.balls.length === 5)));
  for (const c of clients) {
    assert.deepEqual(c.balls.map((b) => b.seq), [1, 2, 3, 4, 5]);
    for (const b of c.balls) assert.ok(b.receivedAt - b.ts < 1000, `latency ${b.receivedAt - b.ts}ms`);
    c.close();
  }
});

test('reconnect with ?since replays every missed ball in order, then continues live', async () => {
  const id = await t.newMatch();
  await t.step(id, 3);
  const a = await t.wsConnect(id, 0);
  await t.until(a, (w) => w.balls.length === 3);
  const lastSeq = a.balls[a.balls.length - 1].seq;
  a.close();

  await t.step(id, 4); // missed while disconnected
  const b = await t.wsConnect(id, lastSeq);
  await t.until(b, (w) => w.balls.length === 4);
  await t.step(id, 2); // live
  await t.until(b, (w) => w.balls.length === 6);
  assert.deepEqual(b.balls.map((x) => x.seq), [4, 5, 6, 7, 8, 9]);
  const replayDone = b.msgs.findIndex((m) => m.type === 'replay_complete');
  const firstLive = b.msgs.findIndex((m) => m.type === 'ball' && m.seq === 8);
  assert.ok(replayDone >= 0 && replayDone < firstLive, 'missed balls arrive before live ones');
  b.close();
});

test('connecting while balls are being bowled gives no gaps or duplicates', async () => {
  const id = await t.newMatch({ oversPerInnings: 10 });
  await t.step(id, 5);
  const stepping = t.step(id, 10);
  const c = await t.wsConnect(id, 0);
  await stepping;
  await t.until(c, (w) => w.balls.length >= 15);
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(c.balls.map((x) => x.seq), Array.from({ length: 15 }, (_, i) => i + 1));
  c.close();
});

test('unknown match closes with 4404; invalid since closes with 4400', async () => {
  const code = (url) => new Promise((resolve) => {
    import('ws').then(({ default: WebSocket }) => {
      const ws = new WebSocket(url);
      ws.on('close', (c) => resolve(c));
      ws.on('error', () => {});
    });
  });
  const base = t.url.replace('http', 'ws');
  assert.equal(await code(`${base}/ws?matchId=does-not-exist&since=0`), 4404);
  assert.equal(await code(`${base}/ws?matchId=demo&since=abc`), 4400);
});
