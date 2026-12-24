import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

let t;
before(async () => { t = await startTestServer(); });
after(async () => { await t.stop(); });

test('GET /api/matches lists the demo match', async () => {
  const r = await t.api('GET', '/api/matches');
  assert.equal(r.status, 200);
  assert.ok(r.body.matches.some((m) => m.id === 'demo'));
});

test('balls are stored with increasing seq; ?since returns every later ball in order', async () => {
  const id = await t.newMatch();
  const stepped = await t.step(id, 12);
  assert.deepEqual(stepped.map((b) => b.seq), Array.from({ length: 12 }, (_, i) => i + 1));
  const all = await t.api('GET', `/api/matches/${id}/balls?since=0`);
  assert.equal(all.body.balls.length, 12);
  const later = await t.api('GET', `/api/matches/${id}/balls?since=7`);
  assert.deepEqual(later.body.balls.map((b) => b.seq), [8, 9, 10, 11, 12]);
  assert.ok(later.body.balls.every((b) => b.type === 'ball'));
  assert.equal((await t.api('GET', `/api/matches/${id}/balls?since=-1`)).status, 400);
  assert.equal((await t.api('GET', '/api/matches/nope-nope/balls?since=0')).status, 404);
});

test('concurrent ball generation never duplicates or skips a seq', async () => {
  const id = await t.newMatch({ oversPerInnings: 10 });
  await Promise.all(Array.from({ length: 10 }, () => t.step(id, 2)));
  const r = await t.api('GET', `/api/matches/${id}/balls?since=0`);
  assert.deepEqual(r.body.balls.map((b) => b.seq), Array.from({ length: 20 }, (_, i) => i + 1));
});

test('scorecard (runs, wickets, legal-ball overs, run rate) matches the stored balls', async () => {
  const id = await t.newMatch({ oversPerInnings: 3 });
  await t.step(id, 30);
  const { body: { balls } } = await t.api('GET', `/api/matches/${id}/balls?since=0`);
  const { body: { scorecard } } = await t.api('GET', `/api/matches/${id}/scorecard`);
  for (const inn of scorecard.innings) {
    const mine = balls.filter((b) => b.innings === inn.innings);
    const runs = mine.reduce((a, b) => a + b.runsBat + b.extras, 0);
    const legal = mine.filter((b) => b.isLegal).length;
    assert.equal(inn.runs, runs);
    assert.equal(inn.wickets, mine.filter((b) => b.isWicket).length);
    assert.equal(inn.legalBalls, legal);
    assert.equal(inn.overs, `${Math.floor(legal / 6)}.${legal % 6}`);
    assert.equal(inn.runRate, legal ? Math.round((runs * 6 / legal) * 100) / 100 : 0);
    assert.equal(inn.batting.reduce((a, b) => a + b.runs, 0) + inn.extras, runs);
    const last = mine[mine.length - 1];
    assert.equal(last.score.runs, runs);
  }
});

test('Ask the match: grounded answer and refusals', async () => {
  const id = await t.newMatch({ oversPerInnings: 3 });
  await t.step(id, 14);
  const top = await t.api('POST', `/api/matches/${id}/ask`, { body: { question: 'Who is the top scorer?' } });
  assert.equal(top.status, 200);
  const { body: { scorecard } } = await t.api('GET', `/api/matches/${id}/scorecard`);
  const best = Math.max(...scorecard.innings.flatMap((i) => i.batting.map((b) => b.runs)));
  const names = scorecard.innings.flatMap((i) => i.batting.filter((b) => b.runs === best).map((b) => b.name));
  assert.ok(names.some((n) => top.body.answer.includes(n)), top.body.answer);
  assert.ok(top.body.answer.includes(String(best)));

  const weather = await t.api('POST', `/api/matches/${id}/ask`, { body: { question: "What's the weather like?" } });
  assert.equal(weather.body.source, 'refusal');
  const win = await t.api('POST', `/api/matches/${id}/ask`, { body: { question: 'Who will win?' } });
  assert.equal(win.body.source, 'refusal');
  assert.equal((await t.api('POST', `/api/matches/${id}/ask`, { body: {} })).status, 400);
});

test('every ball gets a commentary line (AI or template fallback)', async () => {
  const id = await t.newMatch();
  const balls = await t.step(id, 3);
  for (const b of balls) assert.ok(typeof b.commentary === 'string' && b.commentary.length > 5);
});
