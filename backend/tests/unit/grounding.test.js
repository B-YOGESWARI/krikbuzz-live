import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractNumbers, verifyNumbers, REFUSAL } from '../../src/services/ai/grounding.js';
import { answerQuestion, deterministicAnswer } from '../../src/services/ai/ask.js';

const facts = {
  match: { id: 'demo', title: 'HYD vs MUM', teams: ['Hyderabad Hawks', 'Mumbai Mavericks'], venue: 'Uppal, Hyderabad', oversPerInnings: 5, matchNumber: 1 },
  hasStarted: true,
  current: {
    battingTeam: 'Hyderabad Hawks', bowlingTeam: 'Mumbai Mavericks', inningsOfMatch: 1, score: '42/2', runs: 42, wickets: 2, overs: '3.4',
    runRate: 11.45, target: null, requiredRuns: null, ballsRemaining: 8, requiredRunRate: null,
    batters: [{ name: 'Sai Teja', runs: 21, balls: 12, onStrike: true }, { name: 'Abhinav Rao', runs: 9, balls: 6, onStrike: false }],
    bowler: { name: 'Yash Pawar', overs: '0.4', runs: 7, wickets: 1 },
  },
  innings: [{
    innings: 1, inningsOfCycle: 1, battingTeam: 'Hyderabad Hawks', bowlingTeam: 'Mumbai Mavericks', status: 'live', runs: 42, wickets: 2,
    overs: '3.4', extras: 3,
    batting: [
      { name: 'Karthik Reddy', runs: 8, balls: 5, fours: 2, sixes: 0, out: true, howOut: 'b Yash Pawar' },
      { name: 'Sai Teja', runs: 21, balls: 12, fours: 1, sixes: 2, out: false, howOut: 'not out' },
      { name: 'Abhinav Rao', runs: 9, balls: 6, fours: 1, sixes: 0, out: false, howOut: 'not out' },
    ],
    bowling: [{ name: 'Yash Pawar', overs: '0.4', runs: 7, wickets: 1 }],
    fallOfWickets: [{ wicket: 1, score: '12/1', player: 'Karthik Reddy', over: '1.2' }],
  }],
  leaders: { topScorers: [{ name: 'Sai Teja', team: 'Hyderabad Hawks', runs: 21, balls: 12, fours: 1, sixes: 2 }], bestBowlers: [{ name: 'Yash Pawar', team: 'Mumbai Mavericks', wickets: 1, runs: 7, overs: '0.4' }] },
  totals: { sixes: 2, fours: 4, extras: 3, wickets: 2 },
  previousResult: null,
  resultOfThisMatch: null,
  lastBalls: [],
  players: [{ name: 'Sai Teja', team: 'Hyderabad Hawks' }, { name: 'Karthik Reddy', team: 'Hyderabad Hawks' }, { name: 'Yash Pawar', team: 'Mumbai Mavericks' }],
};

test('number extraction handles digits, decimals and number words with units', () => {
  assert.deepEqual(extractNumbers('scored 21 at 11.45, hit two sixes'), [21, 11.45, 2]);
});

test('verifyNumbers flags invented stats', () => {
  assert.equal(verifyNumbers('Sai Teja has 21 off 12', facts).ok, true);
  const bad = verifyNumbers('Sai Teja has 87 career fifties', facts);
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.unsupported, [87]);
});

test('"who is the top scorer?" is answered from data, not the LLM', async () => {
  let called = false;
  const r = await answerQuestion('Who is the top scorer?', facts, { llm: async () => { called = true; return '{}'; }, enabled: () => true });
  assert.equal(called, false);
  assert.equal(r.source, 'data');
  assert.match(r.answer, /Sai Teja/);
  assert.match(r.answer, /21/);
  assert.equal(verifyNumbers(r.answer, facts).ok, true);
});

test('deterministic answers for common questions', () => {
  assert.match(deterministicAnswer('best bowler?', facts).answer, /Yash Pawar.*1 for 7/);
  assert.match(deterministicAnswer("what's the score", facts).answer, /42\/2/);
  assert.match(deterministicAnswer('how many sixes?', facts).answer, /2 sixes/);
  assert.match(deterministicAnswer('How many runs has Karthik Reddy scored?', facts).answer, /8 off 5/);
});

test('refuses predictions', async () => {
  const r = await answerQuestion('Who will win the match?', facts, { enabled: () => true, llm: async () => '{"answerable":true,"answer":"HYD"}' });
  assert.equal(r.source, 'refusal');
});

test('refuses when the data cannot answer and AI is off', async () => {
  const r = await answerQuestion("What's the weather in Hyderabad?", facts, { enabled: () => false });
  assert.equal(r.answer, REFUSAL);
});

test('LLM answer with an invented number is rejected', async () => {
  const r = await answerQuestion('Describe the momentum so far', facts, {
    enabled: () => true,
    llm: async () => '{"answerable": true, "answer": "The pitch has produced 312 runs on average."}',
  });
  assert.equal(r.source, 'refusal');
});

test('out-of-scope questions (career stats, weather, toss) are refused, not half-answered', async () => {
  for (const q of ['What is the career average of Sai Teja?', 'Who won the toss?', 'Will it rain?']) {
    const r = await answerQuestion(q, facts, { enabled: () => true, llm: async () => '{"answerable":true,"answer":"42"}' });
    assert.equal(r.source, 'refusal', q);
  }
});

test('LLM saying unanswerable becomes a refusal; grounded answer passes', async () => {
  const no = await answerQuestion('Which shot did Sai Teja like most?', facts, {
    enabled: () => true, llm: async () => '{"answerable": false, "answer": ""}' });
  assert.equal(no.source, 'refusal');
  const yes = await answerQuestion('Summarise the innings so far in a sentence', facts, {
    enabled: () => true, llm: async () => '```json\n{"answerable": true, "answer": "Hyderabad Hawks are 42/2 after 3.4 overs."}\n```' });
  assert.equal(yes.source, 'ai');
});

test('innings summary: exactly 3 highlights, every number from the scorecard', async () => {
  const { deterministicSummary } = await import('../../src/services/ai/summary.js');
  const inn = {
    ...facts.innings[0],
    perOver: [{ over: 0, overNumber: 1, runs: 6, wickets: 0 }, { over: 1, overNumber: 2, runs: 14, wickets: 1 }],
  };
  const s = deterministicSummary(inn);
  assert.equal(s.highlights.length, 3);
  assert.ok(verifyNumbers([s.headline, ...s.highlights].join(' '), { innings: inn }).ok);
  assert.match(s.highlights[0], /Sai Teja/);
});
