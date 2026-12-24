import pg from 'pg';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

// Return BIGINT/NUMERIC as JS numbers (all our values are far below 2^53).
pg.types.setTypeParser(20, (v) => Number.parseInt(v, 10));
pg.types.setTypeParser(1700, (v) => Number.parseFloat(v));

let pool = null;
export let isPglite = false;

/**
 * PGlite (WASM Postgres) adapter used for zero-setup tests / local dev when
 * DATABASE_URL=pglite://memory (or pglite:///path/to/dir). It exposes the
 * subset of the pg.Pool API we use, and serialises access with a mutex so
 * transactions never interleave on its single connection.
 */
class PgliteAdapter {
  constructor(db) {
    this.db = db;
    this.tail = Promise.resolve();
  }
  async #acquire() {
    let release;
    const gate = new Promise((r) => (release = r));
    const prev = this.tail;
    this.tail = prev.then(() => gate);
    await prev;
    return release;
  }
  async #run(text, params) {
    if (!params || params.length === 0) {
      const results = await this.db.exec(text);
      const last = results[results.length - 1] || { rows: [] };
      return { rows: last.rows || [], rowCount: last.affectedRows ?? (last.rows || []).length };
    }
    const r = await this.db.query(text, params);
    return { rows: r.rows, rowCount: r.rows.length || r.affectedRows || 0 };
  }
  async query(text, params) {
    const release = await this.#acquire();
    try {
      return await this.#run(text, params);
    } finally {
      release();
    }
  }
  async connect() {
    const release = await this.#acquire();
    let done = false;
    return {
      query: (t, p) => this.#run(t, p),
      release: () => {
        if (!done) {
          done = true;
          release();
        }
      },
    };
  }
  on() {}
  async end() {
    await this.db.close();
  }
}

export async function initDb(url = env.databaseUrl) {
  if (pool) return pool;
  if (url.startsWith('pglite:')) {
    const { PGlite } = await import('@electric-sql/pglite');
    const dir = url.replace(/^pglite:\/\//, '');
    const db = dir === 'memory' || dir === '' ? new PGlite() : new PGlite(dir);
    await db.waitReady;
    pool = new PgliteAdapter(db);
    isPglite = true;
    logger.info('database: using embedded PGlite', { dir: dir || 'memory' });
  } else {
    pool = new pg.Pool({ connectionString: url, max: env.dbPoolMax, idleTimeoutMillis: 30_000 });
    pool.on('error', (err) => logger.error('pg pool error', { error: err.message }));
    await pool.query('SELECT 1');
    logger.info('database: connected to PostgreSQL');
  }
  return pool;
}

export function getPool() {
  if (!pool) throw new Error('Database not initialised: call initDb() first');
  return pool;
}

export const query = (text, params) => getPool().query(text, params);

export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN', []);
    const result = await fn(client);
    await client.query('COMMIT', []);
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK', []);
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function closeDb() {
  if (pool) {
    const p = pool;
    pool = null;
    await p.end();
  }
}
