import { query } from '../config/db.js';

export async function insertBall(client, matchId, seq, ball) {
  await client.query(
    `INSERT INTO balls (match_id, seq, cycle, innings, over_no, ball_in_over, batting_team, bowling_team, batter, non_striker,
       bowler, runs_bat, extras, extra_type, is_legal, is_wicket, wicket_kind, player_out, score_runs, score_wickets,
       score_legal_balls, payload)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::jsonb)`,
    [matchId, seq, ball.cycle, ball.innings, ball.over, ball.ballInOver, ball.battingTeam, ball.bowlingTeam, ball.batter,
      ball.nonStriker, ball.bowler, ball.runsBat, ball.extras, ball.extraType, ball.isLegal, ball.isWicket, ball.wicketKind,
      ball.playerOut, ball.score.runs, ball.score.wickets, ball.score.legalBalls, JSON.stringify(ball)],
  );
}

const rowToBall = (r) => ({ ...r.payload, aiCommentary: r.ai_source === 'ai' ? r.ai_text : null });

/** Balls with seq > since, ascending. limit=null returns every ball. */
export async function ballsSince(matchId, since, limit = null) {
  const params = [matchId, since];
  let sql = `SELECT b.payload, c.text AS ai_text, c.source AS ai_source
             FROM balls b LEFT JOIN ai_commentary c ON c.match_id = b.match_id AND c.seq = b.seq
             WHERE b.match_id = $1 AND b.seq > $2 ORDER BY b.seq ASC`;
  if (limit) {
    params.push(limit);
    sql += ' LIMIT $3';
  }
  const { rows } = await query(sql, params);
  return rows.map(rowToBall);
}

export async function latestBall(matchId) {
  const { rows } = await query(
    `SELECT b.payload, c.text AS ai_text, c.source AS ai_source FROM balls b
     LEFT JOIN ai_commentary c ON c.match_id = b.match_id AND c.seq = b.seq
     WHERE b.match_id = $1 ORDER BY b.seq DESC LIMIT 1`,
    [matchId],
  );
  return rows[0] ? rowToBall(rows[0]) : null;
}

export async function overRuns(client, matchId, innings, over) {
  const { rows } = await client.query(
    'SELECT COALESCE(SUM(runs_bat + extras), 0)::int AS runs FROM balls WHERE match_id = $1 AND innings = $2 AND over_no = $3',
    [matchId, innings, over],
  );
  return rows[0].runs;
}

export async function countBalls() {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM balls', []);
  return rows[0].n;
}
