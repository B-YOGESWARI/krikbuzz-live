import pg from 'pg';
import { env } from '../config/env.js';
import { isPglite } from '../config/db.js';
import { liveSimulatedMatches } from '../models/matchModel.js';
import { playNextBall } from '../services/ballService.js';
import { logger } from '../utils/logger.js';

const LEADER_LOCK_KEY = 4242001;

/**
 * Runs the ball loop for every match with sim_enabled = true.
 *
 * Only ONE instance in a cluster drives the simulator: leadership is a
 * PostgreSQL session advisory lock held on a dedicated connection. If the
 * leader dies, its connection closes, the lock is released and another
 * instance takes over within LEADER_RETRY_MS. Even if two ever ran at once,
 * the FOR UPDATE row lock + UNIQUE(match_id, seq) keep data consistent.
 */
export class SimulatorManager {
  constructor({ reconcileMs = 3000, leaderRetryMs = 5000 } = {}) {
    this.loops = new Map(); // matchId -> { timer, intervalMs, stopped, balls, errors, lastBallAt }
    this.isLeader = false;
    this.reconcileMs = reconcileMs;
    this.leaderRetryMs = leaderRetryMs;
    this.lockClient = null;
    this.timers = [];
    this.stopped = false;
  }

  async start() {
    await this.#tryLead();
    const t1 = setInterval(() => this.#tryLead().catch(() => {}), this.leaderRetryMs);
    const t2 = setInterval(() => this.reconcile().catch((e) => logger.warn('reconcile failed', { error: e.message })), this.reconcileMs);
    t1.unref?.();
    t2.unref?.();
    this.timers.push(t1, t2);
    await this.reconcile();
  }

  async #tryLead() {
    if (this.isLeader || this.stopped) return;
    if (isPglite) {
      this.isLeader = true;
      return;
    }
    try {
      const client = new pg.Client({ connectionString: env.databaseUrl });
      await client.connect();
      const { rows } = await client.query('SELECT pg_try_advisory_lock($1) AS ok', [LEADER_LOCK_KEY]);
      if (rows[0].ok) {
        this.lockClient = client;
        this.isLeader = true;
        logger.info('simulator: this instance is the leader');
        client.on('error', () => this.#loseLeadership('lock connection error'));
        client.on('end', () => this.#loseLeadership('lock connection ended'));
        await this.reconcile();
      } else {
        await client.end();
      }
    } catch (err) {
      logger.warn('simulator: leader election failed', { error: err.message });
    }
  }

  #loseLeadership(reason) {
    if (!this.isLeader) return;
    logger.warn('simulator: lost leadership', { reason });
    this.isLeader = false;
    this.lockClient = null;
    for (const id of [...this.loops.keys()]) this.stopLoop(id);
  }

  /** Start/stop loops so they match sim_enabled in the DB (also picks up admin changes from other instances). */
  async reconcile() {
    if (!this.isLeader || this.stopped) return;
    const live = await liveSimulatedMatches();
    const wanted = new Map(live.map((m) => [m.id, m.ball_interval_ms]));
    for (const id of [...this.loops.keys()]) if (!wanted.has(id)) this.stopLoop(id);
    for (const [id, intervalMs] of wanted) {
      const loop = this.loops.get(id);
      if (!loop) this.startLoop(id, intervalMs);
      else loop.intervalMs = intervalMs;
    }
  }

  startLoop(matchId, intervalMs) {
    if (this.loops.has(matchId)) return;
    const loop = { timer: null, intervalMs, stopped: false, balls: 0, errors: 0, lastBallAt: null };
    this.loops.set(matchId, loop);
    const run = async () => {
      if (loop.stopped) return;
      const started = Date.now();
      try {
        await playNextBall(matchId);
        loop.balls += 1;
        loop.lastBallAt = new Date().toISOString();
      } catch (err) {
        loop.errors += 1;
        logger.error('simulator tick failed', { matchId, error: err.message });
        if (err.status === 404 || err.code === 'MATCH_COMPLETED') {
          this.stopLoop(matchId);
          return;
        }
      }
      if (loop.stopped) return;
      // Drift-compensated: next ball fires `intervalMs` after the previous one started.
      loop.timer = setTimeout(run, Math.max(0, loop.intervalMs - (Date.now() - started)));
    };
    loop.timer = setTimeout(run, 0);
    logger.info('simulator: loop started', { matchId, intervalMs });
  }

  stopLoop(matchId) {
    const loop = this.loops.get(matchId);
    if (!loop) return;
    loop.stopped = true;
    clearTimeout(loop.timer);
    this.loops.delete(matchId);
    logger.info('simulator: loop stopped', { matchId });
  }

  status() {
    return {
      isLeader: this.isLeader,
      loops: [...this.loops.entries()].map(([matchId, l]) => ({ matchId, intervalMs: l.intervalMs, balls: l.balls, errors: l.errors, lastBallAt: l.lastBallAt })),
    };
  }

  async stop() {
    this.stopped = true;
    for (const t of this.timers) clearInterval(t);
    for (const id of [...this.loops.keys()]) this.stopLoop(id);
    if (this.lockClient) {
      const c = this.lockClient;
      this.lockClient = null;
      this.isLeader = false;
      await c.end().catch(() => {});
    }
  }
}
