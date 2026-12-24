import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import { Hub } from '../../src/sockets/hub.js';
import { LocalBus } from '../../src/services/bus.js';

/** Hub against an in-memory ball store: no database needed. */
async function setup({ fetchDelayMs = 0 } = {}) {
  const store = [];
  const bus = new LocalBus();
  const hub = new Hub({
    fetchBallsSince: async (_m, since, limit) => {
      if (fetchDelayMs) await new Promise((r) => setTimeout(r, fetchDelayMs));
      return store.filter((b) => b.seq > since).slice(0, limit ?? undefined);
    },
    getLastSeq: async () => store.length,
    matchExists: async (id) => id === 'demo',
  });
  bus.subscribe((id, raw, msg) => hub.deliver(id, raw, msg));
  const server = http.createServer();
  hub.attach(server);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const bowl = async (publish = true) => {
    const ball = { type: 'ball', matchId: 'demo', seq: store.length + 1, ts: Date.now() };
    store.push(ball);
    if (publish) await bus.publish('demo', ball);
    return ball;
  };
  const connect = (since) => new Promise((resolve, reject) => {
    const q = since === undefined ? '' : `&since=${since}`;
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo${q}`);
    ws.seqs = [];
    ws.latencies = [];
    ws.on('message', (d) => {
      const m = JSON.parse(d);
      if (m.type === 'ball') {
        ws.seqs.push(m.seq);
        ws.latencies.push(Date.now() - m.ts);
      }
      ws.emit('kb', m);
    });
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
  const waitFor = (ws, pred, ms = 2000) => new Promise((resolve, reject) => {
    if (pred(ws)) return resolve();
    const t = setTimeout(() => reject(new Error(`timeout; seqs=${ws.seqs}`)), ms);
    const on = () => {
      if (pred(ws)) {
        clearTimeout(t);
        ws.off('kb', on);
        resolve();
      }
    };
    ws.on('kb', on);
  });
  const close = async () => {
    hub.close();
    await new Promise((r) => server.close(r));
  };
  return { store, bus, hub, bowl, connect, waitFor, close, port };
}

test('50 clients each receive every ball, in order, within 1 second', async () => {
  const h = await setup();
  const clients = await Promise.all(Array.from({ length: 50 }, () => h.connect(0)));
  await Promise.all(clients.map((c) => h.waitFor(c, () => true, 50).catch(() => {})));
  await new Promise((r) => setTimeout(r, 50));
  for (let i = 0; i < 10; i += 1) await h.bowl();
  await Promise.all(clients.map((c) => h.waitFor(c, (w) => w.seqs.length === 10)));
  for (const c of clients) {
    assert.deepEqual(c.seqs, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.ok(Math.max(...c.latencies) < 1000);
    c.close();
  }
  await h.close();
});

test('reconnecting client gets every missed ball in order before live ones', async () => {
  const h = await setup();
  for (let i = 0; i < 5; i += 1) await h.bowl();
  const a = await h.connect(0);
  await h.waitFor(a, (w) => w.seqs.length === 5);
  a.close();
  for (let i = 0; i < 4; i += 1) await h.bowl(); // missed while offline (6..9)
  const b = await h.connect(5);
  await h.waitFor(b, (w) => w.seqs.length === 4);
  await h.bowl(); // live 10
  await h.waitFor(b, (w) => w.seqs.length === 5);
  assert.deepEqual(b.seqs, [6, 7, 8, 9, 10]);
  b.close();
  await h.close();
});

test('balls published during a slow replay are buffered and de-duplicated', async () => {
  const h = await setup({ fetchDelayMs: 150 });
  for (let i = 0; i < 3; i += 1) await h.bowl();
  const p = h.connect(0);
  await new Promise((r) => setTimeout(r, 40));
  for (let i = 0; i < 3; i += 1) await h.bowl(); // land in the DB *and* the live buffer
  const c = await p;
  await h.waitFor(c, (w) => w.seqs.length >= 6);
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(c.seqs, [1, 2, 3, 4, 5, 6]);
  c.close();
  await h.close();
});

test('a gap in the live stream triggers a back-fill from storage', async () => {
  const h = await setup();
  const c = await h.connect(0);
  await new Promise((r) => setTimeout(r, 30));
  await h.bowl();
  await h.bowl(false); // seq 2 stored but its pub/sub message is "lost"
  await h.bowl(); // seq 3 arrives live -> gap detected
  await h.waitFor(c, (w) => w.seqs.length === 3);
  assert.deepEqual(c.seqs, [1, 2, 3]);
  c.close();
  await h.close();
});

test('unknown match is rejected with close code 4404', async () => {
  const h = await setup();
  const code = await new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${h.port}/ws?matchId=nope&since=0`);
    ws.on('close', (c) => resolve(c));
  });
  assert.equal(code, 4404);
  await h.close();
});
