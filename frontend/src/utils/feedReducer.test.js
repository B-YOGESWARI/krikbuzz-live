import { describe, it, expect } from 'vitest';
import { feedReducer, initialFeed, contiguousSeq, MAX_BALLS } from './feedReducer.js';
import { ballChip, manhattan } from './cricket.js';

const ball = (seq, extra = {}) => ({ type: 'ball', seq, innings: 1, inningsOfCycle: 1, cycle: 1, over: Math.floor((seq - 1) / 6), totalRuns: 1, runsBat: 1, extras: 0, battingTeam: 'A', score: { runs: seq, wickets: 0, overs: '0.1' }, ...extra });

describe('feedReducer', () => {
  it('ignores duplicate balls (replay + live overlap)', () => {
    let s = feedReducer(initialFeed, { type: 'balls', balls: [ball(1), ball(2)] });
    s = feedReducer(s, { type: 'balls', balls: [ball(2), ball(3)] });
    s = feedReducer(s, { type: 'balls', balls: [ball(3)] });
    expect(s.balls.map((b) => b.seq)).toEqual([1, 2, 3]);
    expect(s.lastSeq).toBe(3);
  });

  it('keeps balls ordered when a back-fill arrives late', () => {
    let s = feedReducer(initialFeed, { type: 'balls', balls: [ball(1), ball(4)] });
    expect(contiguousSeq(s.balls)).toBe(1);
    s = feedReducer(s, { type: 'balls', balls: [ball(2), ball(3)] });
    expect(s.balls.map((b) => b.seq)).toEqual([1, 2, 3, 4]);
    expect(contiguousSeq(s.balls)).toBe(4);
  });

  it('bounds memory and never re-adds dropped balls', () => {
    const many = Array.from({ length: MAX_BALLS + 10 }, (_, i) => ball(i + 1));
    let s = feedReducer(initialFeed, { type: 'balls', balls: many });
    expect(s.balls.length).toBe(MAX_BALLS);
    s = feedReducer(s, { type: 'balls', balls: [ball(1)] });
    expect(s.balls[0].seq).toBe(11);
  });

  it('stores AI commentary by ball seq', () => {
    let s = feedReducer(initialFeed, { type: 'balls', balls: [ball(1)] });
    s = feedReducer(s, { type: 'commentary', ballSeq: 1, text: 'Lovely shot' });
    expect(s.commentary[1]).toBe('Lovely shot');
  });
});

describe('cricket utils', () => {
  it('labels deliveries', () => {
    expect(ballChip({ isWicket: true, playerOut: 'X' }).text).toBe('W');
    expect(ballChip({ runsBat: 6 }).text).toBe('6');
    expect(ballChip({ extraType: 'wide', extras: 1 }).text).toBe('wd');
  });
  it('builds runs-per-over data', () => {
    const { data } = manhattan([ball(1), ball(2), ball(7)]);
    expect(data).toEqual([{ over: 1, inn1: 2, inn2: null, w1: 0, w2: 0 }, { over: 2, inn1: 1, inn2: null, w1: 0, w2: 0 }]);
  });
});
