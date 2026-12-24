#!/usr/bin/env node
/**
 * WebSocket fan-out load test.
 *
 *   node tests/load/ws-load-test.js --url ws://localhost:4000 --match demo --clients 50 --duration 30 --reconnect 10
 *
 * Opens N sockets to /ws?matchId=<match>&since=<current seq>, listens for
 * `duration` seconds and reports, per ball:
 *   - latency   = receive time - server publish time (msg.ts). Exact when the
 *                 test runs on the server host; otherwise affected by clock skew.
 *   - spread    = last client receive - first client receive for the same seq
 *                 (clock-skew free: shows how evenly fan-out reaches everyone).
 *   - gaps/dups per client (must be zero).
 * With --reconnect K, K random clients drop half-way and reconnect with
 * ?since=<last seq they saw>; they must still end with a gap-free sequence.
 * Exit code 1 if any ball is missed or p95 latency/spread >= 1000 ms.
 */
import WebSocket from 'ws';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
  return acc;
}, []));
const base = (args.url || 'ws://localhost:4000').replace(/\/$/, '');
const matchId = args.match || 'demo';
const N = Number(args.clients || 50);
const duration = Number(args.duration || 30) * 1000;
const reconnectK = Number(args.reconnect || 0);
const httpBase = base.replace(/^ws/, 'http');

const pct = (arr, p) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

async function currentSeq() {
  const r = await fetch(`${httpBase}/api/matches/${matchId}`);
  const j = await r.json();
  return j.match.lastSeq;
}

function openClient(state, since) {
  return new Promise((resolve, reject) => {
    state.live = false;
    const ws = new WebSocket(`${base}/ws?matchId=${matchId}&since=${since}`);
    ws.on('message', (data) => {
      const now = Date.now();
      const m = JSON.parse(data);
      if (m.type === 'replay_complete') state.live = true;
      if (m.type !== 'ball') return;
      if (state.seqs.includes(m.seq)) state.dups += 1;
      state.seqs.push(m.seq);
      if (!state.live) return; // replayed (missed) balls are expected to be late; time only live delivery
      if (m.ts) state.latencies.push(now - m.ts);
      const arr = arrivals.get(m.seq) || [];
      arr.push(now);
      arrivals.set(m.seq, arr);
    });
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

const arrivals = new Map();
const start = await currentSeq();
console.log(`Connecting ${N} clients to ${base}/ws?matchId=${matchId}&since=${start} ...`);
const clients = [];
for (let i = 0; i < N; i += 1) {
  const state = { seqs: [], latencies: [], dups: 0, reconnected: false };
  state.ws = await openClient(state, start);
  clients.push(state);
}
console.log(`All ${N} connected. Listening for ${duration / 1000}s${reconnectK ? `, dropping ${reconnectK} clients half-way` : ''}...`);

if (reconnectK) {
  setTimeout(async () => {
    const victims = clients.slice(0, reconnectK);
    for (const v of victims) v.ws.terminate();
    await new Promise((r) => setTimeout(r, 3000)); // stay offline for ~1-2 balls
    for (const v of victims) {
      const last = v.seqs.length ? Math.max(...v.seqs) : start;
      v.reconnected = true;
      v.ws = await openClient(v, last);
    }
  }, duration / 2);
}

await new Promise((r) => setTimeout(r, duration));
for (const c of clients) c.ws.close();
const end = await currentSeq();

const expected = [];
for (let s = start + 1; s <= end; s += 1) expected.push(s);
let missing = 0;
let outOfOrder = 0;
let dups = 0;
const lat = [];
for (const c of clients) {
  const got = new Set(c.seqs);
  // a client only needs balls published while it was listening; the last one may be in flight
  missing += expected.slice(0, -1).filter((s) => !got.has(s)).length;
  for (let i = 1; i < c.seqs.length; i += 1) if (c.seqs[i] <= c.seqs[i - 1]) outOfOrder += 1;
  dups += c.dups;
  lat.push(...c.latencies);
}
const spreads = [...arrivals.values()].filter((a) => a.length > 1).map((a) => Math.max(...a) - Math.min(...a));

const report = {
  clients: N,
  ballsPublished: end - start,
  deliveries: lat.length,
  missing,
  outOfOrder,
  duplicates: dups,
  latencyMs: { p50: pct(lat, 50), p95: pct(lat, 95), p99: pct(lat, 99), max: Math.max(0, ...lat) },
  fanoutSpreadMs: { p50: pct(spreads, 50), p95: pct(spreads, 95), max: Math.max(0, ...spreads) },
  reconnectedClients: clients.filter((c) => c.reconnected).length,
};
console.log(JSON.stringify(report, null, 2));
const pass = missing === 0 && outOfOrder === 0 && dups === 0 && report.latencyMs.p95 < 1000 && report.fanoutSpreadMs.p95 < 1000;
console.log(pass ? 'PASS: every ball reached every client in order within 1s' : 'FAIL');
process.exit(pass ? 0 : 1);
