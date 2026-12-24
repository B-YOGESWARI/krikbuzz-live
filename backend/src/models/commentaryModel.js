import { query } from '../config/db.js';

export async function saveCommentary({ matchId, seq, text, source, model, latencyMs }) {
  await query(
    `INSERT INTO ai_commentary (match_id, seq, text, source, model, latency_ms) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (match_id, seq) DO NOTHING`,
    [matchId, seq, String(text).slice(0, 300), source, model, latencyMs],
  );
}
