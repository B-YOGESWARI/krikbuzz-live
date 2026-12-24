import { withTransaction } from '../config/db.js';
import { nextBall, bucketOf, adjacentBuckets } from '../simulator/engine.js';
import { insertBall } from '../models/ballModel.js';
import { upsertInnings } from '../models/inningsModel.js';
import { scoreOver, voidOpenForInnings, leaderboard } from '../models/predictionModel.js';
import { overRuns } from '../models/ballModel.js';
import { getLineups } from './matchService.js';
import { templateCommentary } from './ai/commentary.js';
import { summariseInnings } from './ai/summary.js';
import { ctx } from './context.js';
import { AppError, notFound } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

/**
 * Bowl one delivery for a match.
 *
 * Consistency: the match row is locked FOR UPDATE, the next seq is last_seq+1,
 * and ball insert + state + innings + over scoring commit atomically. Two
 * concurrent ticks (two instances, or a manual "step" racing the loop) are
 * serialised by the row lock, and UNIQUE(match_id, seq) is the final backstop.
 *
 * Latency: the ball is published as soon as the transaction commits. AI work
 * (commentary, summaries) happens afterwards and never blocks the feed.
 */
export async function playNextBall(matchId) {
  const out = await withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM matches WHERE id = $1 FOR UPDATE', [matchId]);
    const match = rows[0];
    if (!match) throw notFound(`Match '${matchId}' not found`);
    if (match.status === 'completed') throw new AppError(409, 'MATCH_COMPLETED', 'Match is completed');

    const { lineups } = await getLineups(matchId, client);
    const { ball, state, events } = nextBall(match.state, { oversPerInnings: match.overs_per_innings, lineups });
    const seq = match.last_seq + 1;
    const msg = { ...ball, matchId, seq, createdAt: new Date().toISOString() };
    msg.commentary = templateCommentary(msg);

    await upsertInnings(client, matchId, msg, Boolean(events.inningsEnded));
    await insertBall(client, matchId, seq, msg);

    const finished = events.matchEnded && !match.loop;
    await client.query(
      `UPDATE matches SET last_seq = $2, state = $3::jsonb, updated_at = now(),
              status = CASE WHEN $4 THEN 'completed' ELSE status END,
              sim_enabled = CASE WHEN $4 THEN FALSE ELSE sim_enabled END
        WHERE id = $1`,
      [matchId, seq, JSON.stringify(state), Boolean(finished)],
    );

    let overResult = null;
    if (events.overCompleted) {
      const { innings, over } = events.overCompleted;
      const runs = await overRuns(client, matchId, innings, over); // source of truth = stored balls
      const bucket = bucketOf(runs);
      const scored = await scoreOver(client, { matchId, innings, over, runs, bucket, adjacent: adjacentBuckets(bucket) });
      overResult = { innings, over, runs, bucket, scoredPredictions: scored };
    }
    if (events.inningsEnded) await voidOpenForInnings(client, matchId, events.inningsEnded.innings);
    return { msg, events, overResult };
  });

  const { msg, events, overResult } = out;
  msg.ts = Date.now(); // publish timestamp, used by the latency load test
  await ctx.bus.publish(matchId, msg);

  // ---- everything below is fire-and-forget: it can never delay the feed ----
  ctx.commentary?.enqueue(msg);
  if (overResult) {
    ctx.bus.publish(matchId, { type: 'over_complete', matchId, ...overResult }).catch(() => {});
    leaderboard(matchId, 20)
      .then((lb) => ctx.bus.publish(matchId, { type: 'leaderboard', matchId, leaderboard: lb }))
      .catch((err) => logger.warn('leaderboard publish failed', { error: err.message }));
  }
  if (events.inningsEnded) {
    const result = events.matchEnded?.result ?? null;
    ctx.bus.publish(matchId, { type: 'innings_end', matchId, ...events.inningsEnded, result }).catch(() => {});
    summariseInnings(matchId, events.inningsEnded.innings, events.inningsEnded.cycle, result)
      .then((summary) => summary && ctx.bus.publish(matchId, { type: 'innings_summary', matchId, summary }))
      .catch((err) => logger.warn('innings summary failed', { error: err.message }));
  }
  return msg;
}
