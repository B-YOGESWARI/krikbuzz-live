import { query } from '../config/db.js';

export async function findMatch(id, client = null) {
  const q = client ? client.query.bind(client) : query;
  const { rows } = await q('SELECT * FROM matches WHERE id = $1', [id]);
  return rows[0] || null;
}

export async function listMatches() {
  const { rows } = await query('SELECT * FROM matches ORDER BY (id = \'demo\') DESC, created_at DESC LIMIT 50', []);
  return rows;
}

export async function insertMatch(client, m) {
  const { rows } = await client.query(
    `INSERT INTO matches (id, title, team_a, team_b, venue, overs_per_innings, status, sim_enabled, loop, ball_interval_ms, state)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)
     ON CONFLICT (id) DO NOTHING RETURNING *`,
    [m.id, m.title, m.teamA, m.teamB, m.venue, m.oversPerInnings, m.status, m.simEnabled, m.loop, m.ballIntervalMs, JSON.stringify(m.state)],
  );
  return rows[0] || null;
}

export async function insertPlayers(client, matchId, team, names, roleFor) {
  for (let i = 0; i < names.length; i += 1) {
    await client.query(
      'INSERT INTO players (match_id, team, name, role, batting_order) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
      [matchId, team, names[i], roleFor(i), i + 1],
    );
  }
}

export async function getPlayers(matchId, client = null) {
  const q = client ? client.query.bind(client) : query;
  const { rows } = await q('SELECT team, name, role, batting_order FROM players WHERE match_id = $1 ORDER BY team, batting_order', [matchId]);
  return rows;
}

export async function setSimulation(id, { simEnabled, status }) {
  const { rows } = await query(
    'UPDATE matches SET sim_enabled = $2, status = $3, updated_at = now() WHERE id = $1 RETURNING *',
    [id, simEnabled, status],
  );
  return rows[0] || null;
}

export async function liveSimulatedMatches() {
  const { rows } = await query("SELECT id, ball_interval_ms FROM matches WHERE sim_enabled = TRUE AND status = 'live'", []);
  return rows;
}
