import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localModeration, moderate } from '../../src/services/ai/moderation.js';
import { setLlmOverride } from '../../src/services/ai/llm.js';

test('blocks abuse, including obfuscated spellings and threats', () => {
  for (const t of ['you are a f*cking idiot fuck off', 'F U C K this bowler', 'sh1t team', 'b1tch', 'madarchod', 'I will kill you', 'go die']) {
    assert.equal(localModeration(t).allowed, false, t);
  }
});

test('allows normal banter and cricket talk', () => {
  for (const t of ['What a grand innings!', 'That bowler is having a shocker', 'Shot! Massive six', 'Scunthorpe fans here', 'Dhoni-style finish please', 'Hit it out of the park']) {
    assert.equal(localModeration(t).allowed, true, t);
  }
});

test('AI moderation can block what the word list misses; AI failure falls back to local', async () => {
  setLlmOverride(async () => '{"allowed": false, "category": "harassment"}');
  const v = await moderate('people from that city are subhuman');
  assert.equal(v.allowed, false);
  assert.equal(v.source, 'ai');
  setLlmOverride(async () => {
    throw new Error('down');
  });
  assert.equal((await moderate('nice shot')).allowed, true);
  setLlmOverride(null);
});
