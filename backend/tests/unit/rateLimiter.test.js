import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SlidingWindowLimiter } from '../../src/services/rateLimiter.js';

test('5 messages per 10 seconds, sliding window', async () => {
  let now = 1_000_000;
  const rl = new SlidingWindowLimiter({ max: 5, windowMs: 10_000, now: () => now });
  for (let i = 0; i < 5; i += 1) {
    assert.equal((await rl.hit('u1')).allowed, true);
    now += 1000;
  }
  const blocked = await rl.hit('u1');
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterMs > 0 && blocked.retryAfterMs <= 10_000);
  assert.equal((await rl.hit('u2')).allowed, true, 'keys are independent');
  now = 1_000_000 + 10_001; // first hit slid out of the window
  assert.equal((await rl.hit('u1')).allowed, true);
  assert.equal((await rl.hit('u1')).allowed, false);
  rl.close();
});
