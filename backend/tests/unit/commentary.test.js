import { test } from 'node:test';
import assert from 'node:assert/strict';
import { templateCommentary, validateCommentary, CommentaryQueue } from '../../src/services/ai/commentary.js';
import { verifyNumbers } from '../../src/services/ai/grounding.js';
import { setLlmOverride } from '../../src/services/ai/llm.js';
import { ballFacts } from '../../src/services/ai/commentary.js';

const ball = {
  matchId: 'm1', seq: 10, label: '2.3', over: 2, ballInOver: 3, bowler: 'Yash Pawar', batter: 'Sai Teja', nonStriker: 'Abhinav Rao',
  runsBat: 4, extras: 0, extraType: null, isWicket: false, wicketKind: null, playerOut: null, battingTeam: 'Hyderabad Hawks',
  score: { runs: 30, wickets: 1, overs: '2.3' }, commentary: 'Yash Pawar to Sai Teja, FOUR!',
};
const names = ['Yash Pawar', 'Sai Teja', 'Abhinav Rao', 'Karthik Reddy', 'Arjun Mehta'];

test('template commentary only uses numbers from the ball', () => {
  for (const b of [ball, { ...ball, runsBat: 0 }, { ...ball, runsBat: 0, extraType: 'wide', extras: 2 },
    { ...ball, runsBat: 0, isWicket: true, wicketKind: 'caught', playerOut: 'Sai Teja', score: { runs: 30, wickets: 2, overs: '2.3' } }]) {
    const line = templateCommentary(b);
    assert.ok(verifyNumbers(line, ballFacts(b)).ok, line);
  }
});

test('AI commentary validation rejects invented numbers, other players and multi-line output', () => {
  assert.equal(validateCommentary('Sai Teja drives Yash Pawar for FOUR!', ball, names), 'Sai Teja drives Yash Pawar for FOUR!');
  assert.equal(validateCommentary('Sai Teja brings up his 50 with a four!', ball, names), null);
  assert.equal(validateCommentary('Arjun Mehta misfields and it runs away for four', ball, names), null);
  assert.equal(validateCommentary('Four!\nWhat a shot', ball, names), null);
});

test('queue never blocks and falls back to the template when AI fails', async () => {
  const stored = [];
  const published = [];
  setLlmOverride(async () => {
    throw new Error('provider down');
  });
  const q = new CommentaryQueue({ minIntervalMs: 0,  store: async (r) => stored.push(r), publish: async (_id, m) => published.push(m), concurrency: 2 });
  const t0 = Date.now();
  q.enqueue(ball);
  assert.ok(Date.now() - t0 < 5, 'enqueue is synchronous and instant');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(stored.length, 1);
  assert.equal(stored[0].source, 'template');
  assert.equal(published.length, 0);

  setLlmOverride(async () => 'Sai Teja punches Yash Pawar for four.');
  q.enqueue({ ...ball, seq: 11 });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(stored[1].source, 'ai');
  assert.equal(published[0].type, 'commentary');
  assert.equal(published[0].ballSeq, 11);
  setLlmOverride(null);
});
