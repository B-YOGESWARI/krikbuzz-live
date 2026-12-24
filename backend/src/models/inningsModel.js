import { query } from '../config/db.js';

export async function upsertInnings(client, matchId, ball, ended) {
  const s = ball.score;
  await client.query(
    `INSERT INTO innings (match_id, innings_no, cycle, innings_of_cycle, batting_team, bowling_team, target,
       runs, wickets, legal_balls, extras, status, ended_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, CASE WHEN $12 = 'completed' THEN now() ELSE NULL END)
     ON CONFLICT (match_id, innings_no) DO UPDATE SET
       runs = EXCLUDED.runs, wickets = EXCLUDED.wickets, legal_balls = EXCLUDED.legal_balls,
       extras = EXCLUDED.extras, status = EXCLUDED.status, ended_at = EXCLUDED.ended_at`,
    [matchId, ball.innings, ball.cycle, ball.inningsOfCycle, ball.battingTeam, ball.bowlingTeam, s.target,
      s.runs, s.wickets, s.legalBalls, s.extras, ended ? 'completed' : 'live'],
  );
}

export async function inningsForCycle(matchId, cycle) {
  const { rows } = await query('SELECT * FROM innings WHERE match_id = $1 AND cycle = $2 ORDER BY innings_no', [matchId, cycle]);
  return rows;
}

export async function saveSummary(matchId, inningsNo, summary) {
  await query('UPDATE innings SET summary = $3::jsonb WHERE match_id = $1 AND innings_no = $2', [matchId, inningsNo, JSON.stringify(summary)]);
}

export async function recentSummaries(matchId, limit = 4) {
  const { rows } = await query(
    `SELECT innings_no, cycle, innings_of_cycle, batting_team, runs, wickets, legal_balls, summary
     FROM innings WHERE match_id = $1 AND summary IS NOT NULL ORDER BY innings_no DESC LIMIT $2`,
    [matchId, limit],
  );
  return rows;
}
