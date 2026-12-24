import WebSocket from 'ws';

/**
 * Starts the real server in-process on an ephemeral port with the simulator
 * OFF, so tests drive balls deterministically via POST /simulate {action:"step"}.
 * Uses TEST_DATABASE_URL (real Postgres, e.g. in CI) or embedded PGlite.
 */
export async function startTestServer() {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'pglite://memory';
  process.env.ADMIN_EMAIL = 'admin@krikbuzz.test';
  process.env.ADMIN_PASSWORD = 'admin-pass-123';
  process.env.LLM_PROVIDER = 'none';
  process.env.REDIS_URL = '';
  process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'silent';
  const { startServer } = await import('../../src/server.js');
  const srv = await startServer({ port: 0, simulator: false });
  const api = async (method, path, { body, token } = {}) => {
    const res = await fetch(srv.url + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const signup = async (name = 'Fan') => {
    const r = await api('POST', '/api/auth/signup', { body: { email: `${uid()}@fans.test`, password: 'password123', name } });
    return r.body;
  };
  const admin = (await api('POST', '/api/auth/login', { body: { email: 'admin@krikbuzz.test', password: 'admin-pass-123' } })).body;
  const newMatch = async (extra = {}) => {
    const id = `t-${uid()}`;
    const r = await api('POST', `/api/matches/${id}/simulate`, { token: admin.token, body: { action: 'create', seed: 12345, oversPerInnings: 2, ...extra } });
    if (r.status !== 200) throw new Error(`create failed ${JSON.stringify(r.body)}`);
    return id;
  };
  const step = async (id, count = 1) => {
    const r = await api('POST', `/api/matches/${id}/simulate`, { token: admin.token, body: { action: 'step', count } });
    if (r.status !== 200) throw new Error(`step failed ${JSON.stringify(r.body)}`);
    return r.body.balls;
  };
  const wsConnect = (matchId, since) => new Promise((resolve, reject) => {
    const q = since === undefined ? '' : `&since=${since}`;
    const ws = new WebSocket(`${srv.url.replace('http', 'ws')}/ws?matchId=${matchId}${q}`);
    ws.balls = [];
    ws.msgs = [];
    ws.on('message', (d) => {
      const m = JSON.parse(d);
      m.receivedAt = Date.now();
      ws.msgs.push(m);
      if (m.type === 'ball') ws.balls.push(m);
      ws.emit('kb');
    });
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
  const until = (ws, pred, ms = 3000) => new Promise((resolve, reject) => {
    if (pred(ws)) return resolve();
    const t = setTimeout(() => reject(new Error(`timeout waiting; got ${ws.balls.map((b) => b.seq)}`)), ms);
    const on = () => {
      if (pred(ws)) {
        clearTimeout(t);
        ws.off('kb', on);
        resolve();
      }
    };
    ws.on('kb', on);
  });
  return { ...srv, api, signup, admin, newMatch, step, wsConnect, until };
}
