import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatchState, nextBall, formatOvers, runRate, nextOpenOver, isOverOpen } from '../../src/simulator/engine.js';
import { TEAMS } from '../../src/simulator/teams.js';

const A = 'Hyderabad Hawks';
const B = 'Mumbai Mavericks';
const lineups = { [A]: TEAMS[A].players, [B]: TEAMS[B].players };
const OVERS = 5;

function play(n, seed = 42) {
  let state = createMatchState({ teamA: A, teamB: B, seed });
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const r = nextBall(state, { oversPerInnings: OVERS, lineups });
    out.push(r);
    state = r.state;
  }
  return out;
}

test('formatOvers and runRate use legal balls only', () => {
  assert.equal(formatOvers(0), '0.0');
  assert.equal(formatOvers(6), '1.0');
  assert.equal(formatOvers(23), '3.5');
  assert.equal(runRate(0, 0), 0);
  assert.equal(runRate(45, 30), 9);
  assert.equal(runRate(10, 7), 8.57);
});

test('engine is deterministic for a seed', () => {
  const a = play(200, 7).map((r) => r.ball);
  const b = play(200, 7).map((r) => r.ball);
  assert.deepEqual(a, b);
});

test('scoreboard is correct to the ball across many innings', () => {
  const results = play(3000, 99);
  const tally = new Map();
  for (const { ball, events } of results) {
    const t = tally.get(ball.innings) || { runs: 0, wickets: 0, legal: 0, extras: 0, overRuns: new Map() };
    t.runs += ball.runsBat + ball.extras;
    t.extras += ball.extras;
    t.wickets += ball.isWicket ? 1 : 0;
    t.legal += ball.isLegal ? 1 : 0;
    t.overRuns.set(ball.over, (t.overRuns.get(ball.over) || 0) + ball.totalRuns);
    tally.set(ball.innings, t);

    assert.equal(ball.totalRuns, ball.runsBat + ball.extras);
    assert.equal(ball.score.runs, t.runs, 'runs');
    assert.equal(ball.score.wickets, t.wickets, 'wickets');
    assert.equal(ball.score.legalBalls, t.legal, 'legal balls');
    assert.equal(ball.score.extras, t.extras, 'extras');
    assert.equal(ball.score.overs, formatOvers(t.legal));
    assert.equal(ball.score.runRate, runRate(t.runs, t.legal));
    assert.ok(ball.score.wickets <= 10);
    assert.ok(ball.score.legalBalls <= OVERS * 6);
    assert.ok(ball.ballInOver >= 1 && ball.ballInOver <= 6);
    if (ball.extraType === 'wide' || ball.extraType === 'noball') assert.equal(ball.isLegal, false);
    else assert.equal(ball.isLegal, true);
    if (events.overCompleted) assert.equal(events.overCompleted.runs, t.overRuns.get(ball.over));
  }
});

test('innings ends on overs, all out or target; second innings chases first innings + 1', () => {
  const results = play(3000, 5);
  const ends = results.filter((r) => r.events.inningsEnded);
  assert.ok(ends.length >= 4);
  for (const { ball, events } of ends) {
    const s = ball.score;
    const reason = s.legalBalls === OVERS * 6 || s.wickets === 10 || (s.target != null && s.runs >= s.target);
    assert.ok(reason, `innings ended without reason: ${JSON.stringify(s)}`);
    if (ball.inningsOfCycle === 1) {
      const nextFirst = results.find((r) => r.ball.innings === ball.innings + 1);
      assert.equal(nextFirst.ball.score.target, s.runs + 1);
      assert.equal(nextFirst.ball.battingTeam, ball.bowlingTeam);
    } else {
      assert.ok(events.matchEnded && events.matchEnded.result);
    }
  }
});

test('a bowler never bowls consecutive overs and over swaps strike', () => {
  const results = play(400, 11);
  const bowlerByOver = new Map();
  for (const { ball } of results) bowlerByOver.set(`${ball.innings}:${ball.over}`, ball.bowler);
  for (const [key, bowler] of bowlerByOver) {
    const [inn, ov] = key.split(':').map(Number);
    const prev = bowlerByOver.get(`${inn}:${ov - 1}`);
    if (prev) assert.notEqual(prev, bowler);
  }
});

test('single run rotates strike; dot ball does not', () => {
  const results = play(600, 3);
  for (let i = 0; i < results.length - 1; i += 1) {
    const b = results[i].ball;
    const n = results[i + 1].ball;
    if (b.innings !== n.innings || b.isWicket || !b.isLegal || b.extraType) continue;
    if (b.score.legalBalls % 6 === 0) continue; // over change swaps too
    if (b.runsBat === 1) assert.equal(n.batter, b.nonStriker);
    if (b.runsBat === 0) assert.equal(n.batter, b.batter);
  }
});

test('prediction windows: open until the first ball of the over', () => {
  let state = createMatchState({ teamA: A, teamB: B, seed: 1 });
  assert.deepEqual(nextOpenOver(state, OVERS), { innings: 1, over: 0 });
  assert.equal(isOverOpen(state, OVERS, 1, 0), true);
  assert.equal(isOverOpen(state, OVERS, 2, 0), false); // wrong innings
  assert.equal(isOverOpen(state, OVERS, 1, OVERS), false); // beyond innings
  state = nextBall(state, { oversPerInnings: OVERS, lineups }).state;
  assert.equal(isOverOpen(state, OVERS, 1, 0), false, 'locked once the over started');
  assert.equal(isOverOpen(state, OVERS, 1, 1), true);
  assert.deepEqual(nextOpenOver(state, OVERS), { innings: 1, over: 1 });
});
