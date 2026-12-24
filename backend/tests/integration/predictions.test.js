import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { bucketOf, predictionPoints } from '../../src/simulator/engine.js';

let t;
before(async () => { t = await startTestServer(); });
after(async () => { await t.stop(); });

test('predict -> lock when over starts -> one per over -> scored after the over -> leaderboard', async () => {
  const id = await t.newMatch({ oversPerInnings: 3 });
  const a = await t.signup('Anu');
  const b = await t.signup('Bala');
  const c = await t.signup('Chitra');
  const post = (who, body) => t.api('POST', `/api/matches/${id}/predictions`, { token: who.token, body });

  assert.equal((await t.api('POST', `/api/matches/${id}/predictions`, { body: { innings: 1, over: 0, bucket: '0-5' } })).status, 401);
  assert.equal((await post(a, { innings: 1, over: 0, bucket: '7-9' })).status, 400);

  const ok = await post(a, { innings: 1, over: 0, bucket: '0-5' });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.prediction.bucket, '0-5');
  const dup = await post(a, { innings: 1, over: 0, bucket: '11+' });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error.code, 'ALREADY_PREDICTED');
  assert.equal((await post(b, { innings: 1, over: 0, bucket: '6-10' })).status, 201);
  assert.equal((await post(c, { innings: 1, over: 0, bucket: '11+' })).status, 201);

  await t.step(id, 1); // over 0 has started -> locked
  const late = await post(c, { innings: 1, over: 0, bucket: '0-5' });
  assert.equal(late.status, 409);
  assert.equal(late.body.error.code, 'PREDICTION_LOCKED');
  assert.equal((await post(c, { innings: 1, over: 1, bucket: '0-5' })).status, 201, 'next over still open');

  // bowl until over 0 is complete
  let balls = [];
  for (let i = 0; i < 20; i += 1) {
    balls = (await t.api('GET', `/api/matches/${id}/balls?since=0`)).body.balls;
    if (balls.some((x) => x.over >= 1 || x.inningsEnded)) break;
    await t.step(id, 1);
  }
  const runs = balls.filter((x) => x.innings === 1 && x.over === 0).reduce((s, x) => s + x.totalRuns, 0);
  const actual = bucketOf(runs);

  for (const [who, pick] of [[a, '0-5'], [b, '6-10'], [c, '11+']]) {
    const mine = (await t.api('GET', `/api/matches/${id}/predictions/me`, { token: who.token })).body.predictions;
    const p = mine.find((x) => x.innings === 1 && x.over === 0);
    assert.equal(p.status, 'scored');
    assert.equal(p.actualRuns, runs);
    assert.equal(p.points, predictionPoints(pick, actual));
  }

  const lb = (await t.api('GET', `/api/matches/${id}/leaderboard`)).body.leaderboard;
  assert.equal(lb.length, 3);
  assert.ok(lb[0].points >= lb[1].points && lb[1].points >= lb[2].points);
  const total = lb.reduce((s, r) => s + r.points, 0);
  assert.equal(total, ['0-5', '6-10', '11+'].reduce((s, k) => s + predictionPoints(k, actual), 0));
});

test('concurrent duplicate predictions: exactly one wins', async () => {
  const id = await t.newMatch();
  const fan = await t.signup();
  const results = await Promise.all(Array.from({ length: 8 }, () => t.api('POST', `/api/matches/${id}/predictions`, {
    token: fan.token, body: { innings: 1, over: 0, bucket: '6-10' } })));
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.equal(results.filter((r) => r.status === 409).length, 7);
});
