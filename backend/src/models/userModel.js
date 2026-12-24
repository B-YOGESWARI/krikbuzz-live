import { query } from '../config/db.js';

const PUBLIC = 'id, email, name, role, created_at';

export const toPublicUser = (u) => (u ? { id: u.id, email: u.email, name: u.name, role: u.role, createdAt: u.created_at } : null);

export async function findByEmail(email) {
  const { rows } = await query('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);
  return rows[0] || null;
}

export async function findById(id) {
  const { rows } = await query(`SELECT ${PUBLIC} FROM users WHERE id = $1`, [id]);
  return rows[0] || null;
}

export async function createUser({ email, passwordHash, name, role = 'fan' }) {
  const { rows } = await query(
    `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING RETURNING ${PUBLIC}`,
    [email, passwordHash, name, role],
  );
  return rows[0] || null; // null => email already registered
}

export async function setRole(id, role) {
  await query('UPDATE users SET role = $2, updated_at = now() WHERE id = $1', [id, role]);
}

export async function countUsers() {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM users', []);
  return rows[0].n;
}
