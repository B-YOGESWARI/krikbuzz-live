import { query } from '../config/db.js';

const toMessage = (r) => ({ id: r.id, matchId: r.match_id, userId: r.user_id, name: r.name, text: r.text, createdAt: r.created_at });

export async function insertMessage({ matchId, userId, text, moderation }) {
  const { rows } = await query(
    `WITH m AS (INSERT INTO chat_messages (match_id, user_id, text, moderation) VALUES ($1,$2,$3,$4) RETURNING *)
     SELECT m.*, u.name FROM m JOIN users u ON u.id = m.user_id`,
    [matchId, userId, text, moderation],
  );
  return toMessage(rows[0]);
}

export async function recentMessages(matchId, limit = 50) {
  const { rows } = await query(
    `SELECT c.*, u.name FROM chat_messages c JOIN users u ON u.id = c.user_id
      WHERE c.match_id = $1 ORDER BY c.id DESC LIMIT $2`,
    [matchId, limit],
  );
  return rows.reverse().map(toMessage);
}
