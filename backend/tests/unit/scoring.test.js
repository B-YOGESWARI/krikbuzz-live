import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bucketOf, predictionPoints, adjacentBuckets } from '../../src/simulator/engine.js';

test('bucket boundaries', () => {
  for (const [runs, b] of [[0, '0-5'], [5, '0-5'], [6, '6-10'], [10, '6-10'], [11, '11+'], [36, '11+']]) assert.equal(bucketOf(runs), b);
  assert.throws(() => bucketOf(-1));
  assert.throws(() => bucketOf(2.5));
});

test('10 points for the right bucket, 3 for the next one, 0 otherwise', () => {
  assert.equal(predictionPoints('6-10', '6-10'), 10);
  assert.equal(predictionPoints('0-5', '6-10'), 3);
  assert.equal(predictionPoints('11+', '6-10'), 3);
  assert.equal(predictionPoints('0-5', '11+'), 0);
  assert.equal(predictionPoints('11+', '0-5'), 0);
});

test('adjacent buckets', () => {
  assert.deepEqual(adjacentBuckets('0-5'), ['6-10']);
  assert.deepEqual(adjacentBuckets('6-10'), ['0-5', '11+']);
  assert.deepEqual(adjacentBuckets('11+'), ['6-10']);
});
