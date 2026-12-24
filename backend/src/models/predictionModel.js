import { query } from '../config/db.js';

export async function insertPrediction(client, { matchId, userId, innings, over, bucket }) {
  const { rows } = await client.query(
    `INSERT INTO predictions (match_id, user_id, innings, over_no, bucket) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (match_id, user_id, innings, over_no) DO NOTHING
     RETURNING id, match_id, user_id, innings, over_no, bucket, status, created_at`,
    [matchId, userId, innings, over, bucket],
  );
  return rows[0] || null;
}

/** Score every open prediction for an over and roll points into prediction_scores, atomically. */
export async function scoreOver(client, { matchId, innings, over, runs, bucket, adjacent }) {
  const { rows } = await client.query(
    `WITH scored AS (
       UPDATE predictions
          SET status = 'scored', actual_runs = $4, scored_at = now(),
              points = CASE WHEN bucket = $5 THEN 10 WHEN bucket IN ($6, $7) THEN 3 ELSE 0 END
        WHERE match_id = $1 AND innings = $2 AND over_no = $3 AND status = 'open'
        RETURNING user_id, points)
     INSERT INTO prediction_scores (match_id, user_id, points, correct, near, scored, updated_at)
     SELECT $1, user_id, points, CASE WHEN points = 10 THEN 1 ELSE 0 END, CASE WHEN points = 3 THEN 1 ELSE 0 END, 1, now()
       FROM scored
     ON CONFLICT (match_id, user_id) DO UPDATE SET
       points = prediction_scores.points + EXCLUDED.points,
       correct = prediction_scores.correct + EXCLUDED.correct,
       near = prediction_scores.near + EXCLUDED.near,
       scored = prediction_scores.scored + 1,
       updated_at = now()
     RETURNING user_id`,
    [matchId, innings, over, runs, bucket, adjacent[0] ?? null, adjacent[1] ?? null],
  );
  return rows.length;
}

export async function voidOpenForInnings(client, matchId, innings) {
  await client.query(
    "UPDATE predictions SET status = 'void', points = 0, scored_at = now() WHERE match_id = $1 AND innings = $2 AND status = 'open'",
    [matchId, innings],
  );
}

export async function leaderboard(matchId, limit = 50) {
  const { rows } = await query(
    `SELECT RANK() OVER (ORDER BY ps.points DESC, ps.correct DESC)::int AS rank,
            ps.user_id, u.name, ps.points, ps.correct, ps.near, ps.scored
       FROM prediction_scores ps JOIN users u ON u.id = ps.user_id
      WHERE ps.match_id = $1
      ORDER BY ps.points DESC, ps.correct DESC, ps.updated_at ASC
      LIMIT $2`,
    [matchId, limit],
  );
  return rows.map((r) => ({ rank: r.rank, userId: r.user_id, name: r.name, points: r.points, correct: r.correct, near: r.near, scoredPredictions: r.scored }));
}

export async function predictionsForUser(matchId, userId, limit = 20) {
  const { rows } = await query(
    `SELECT id, innings, over_no, bucket, status, actual_runs, points, created_at, scored_at
       FROM predictions WHERE match_id = $1 AND user_id = $2 ORDER BY innings DESC, over_no DESC LIMIT $3`,
    [matchId, userId, limit],
  );
  return rows.map((r) => ({ id: r.id, innings: r.innings, over: r.over_no, bucket: r.bucket, status: r.status, actualRuns: r.actual_runs, points: r.points, createdAt: r.created_at, scoredAt: r.scored_at }));
}
