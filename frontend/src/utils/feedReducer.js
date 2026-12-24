/**
 * Pure reducer for the ball feed. Guarantees:
 *  - each seq appears at most once (duplicate WS/REST deliveries are ignored)
 *  - balls are always kept sorted by seq
 *  - memory is bounded (MAX_BALLS most recent)
 */
export const MAX_BALLS = 400;

export const initialFeed = { balls: [], seen: {}, floorSeq: 0, lastSeq: 0, commentary: {} };

export function feedReducer(state, action) {
  switch (action.type) {
    case 'reset':
      return initialFeed;
    case 'balls': {
      const seen = { ...state.seen };
      const fresh = [];
      for (const b of action.balls || []) {
        if (!b || b.type !== 'ball' || !Number.isInteger(b.seq)) continue;
        if (b.seq <= state.floorSeq || seen[b.seq]) continue;
        seen[b.seq] = true;
        fresh.push(b);
      }
      if (!fresh.length) return state;
      const commentary = { ...state.commentary };
      for (const b of fresh) if (b.aiCommentary) commentary[b.seq] = b.aiCommentary;
      let balls = [...state.balls, ...fresh].sort((a, b) => a.seq - b.seq);
      let { floorSeq } = state;
      if (balls.length > MAX_BALLS) {
        const dropped = balls.slice(0, balls.length - MAX_BALLS);
        balls = balls.slice(-MAX_BALLS);
        for (const d of dropped) {
          delete seen[d.seq];
          delete commentary[d.seq];
        }
        floorSeq = dropped[dropped.length - 1].seq;
      }
      return { balls, seen, floorSeq, lastSeq: Math.max(state.lastSeq, balls[balls.length - 1].seq), commentary };
    }
    case 'commentary': {
      if (state.commentary[action.ballSeq] === action.text) return state;
      return { ...state, commentary: { ...state.commentary, [action.ballSeq]: action.text } };
    }
    default:
      return state;
  }
}

/** Highest seq such that every ball from the first one up to it is present. */
export function contiguousSeq(balls) {
  if (!balls.length) return 0;
  let s = balls[0].seq;
  for (let i = 1; i < balls.length; i += 1) {
    if (balls[i].seq !== s + 1) break;
    s = balls[i].seq;
  }
  return s;
}
