import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { env } from './config/env.js';
import { initDb, closeDb } from './config/db.js';
import { migrate } from './config/migrate.js';
import { createApp } from './app.js';
import { Hub } from './sockets/hub.js';
import { createBus } from './services/bus.js';
import { ctx } from './services/context.js';
import { ensureAdmin } from './services/authService.js';
import { ensureDemoMatch, getLineups } from './services/matchService.js';
import { CommentaryQueue } from './services/ai/commentary.js';
import { saveCommentary } from './models/commentaryModel.js';
import { ballsSince } from './models/ballModel.js';
import { findMatch } from './models/matchModel.js';
import { SimulatorManager } from './simulator/runner.js';
import { RedisSlidingWindowLimiter } from './services/rateLimiter.js';
import { logger } from './utils/logger.js';

/**
 * Boot the whole service. Exported so integration tests can start a real
 * server in-process (simulator off, ephemeral port).
 */
export async function startServer({ port = env.port, simulator = env.simulatorEnabled, databaseUrl } = {}) {
  await initDb(databaseUrl);
  if (env.autoMigrate) await migrate();
  await ensureAdmin();
  await ensureDemoMatch();

  const bus = await createBus();
  ctx.bus = bus;
  if (bus.kind === 'redis') {
    ctx.chatLimiter = new RedisSlidingWindowLimiter({ redis: bus.redis, name: 'chat', max: env.chatMaxMessages, windowMs: env.chatWindowMs });
  }

  const existsCache = new Map();
  const hub = new Hub({
    fetchBallsSince: (matchId, since, limit) => ballsSince(matchId, since, limit),
    getLastSeq: async (matchId) => (await findMatch(matchId))?.last_seq ?? 0,
    matchExists: async (matchId) => {
      const hit = existsCache.get(matchId);
      if (hit && hit.until > Date.now()) return hit.ok;
      const ok = Boolean(await findMatch(matchId));
      existsCache.set(matchId, { ok, until: Date.now() + (ok ? 60_000 : 5_000) });
      return ok;
    },
  });
  ctx.hub = hub;
  bus.subscribe((matchId, raw, msg) => hub.deliver(matchId, raw, msg));

  const commentary = new CommentaryQueue({ store: saveCommentary, publish: (id, m) => bus.publish(id, m) });
  commentary.setPlayers('demo', (await getLineups('demo')).names);
  ctx.commentary = commentary;

  const app = createApp();
  const server = http.createServer(app);
  server.keepAliveTimeout = 65_000;
  hub.attach(server, '/ws');

  await new Promise((resolve) => server.listen(port, resolve));
  const actualPort = server.address().port;
  logger.info('Krikbuzz Live API listening', { port: actualPort, bus: bus.kind, llm: env.llmProvider });

  if (simulator) {
    ctx.simulator = new SimulatorManager();
    await ctx.simulator.start();
  }

  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    await ctx.simulator?.stop();
    hub.close();
    await new Promise((r) => server.close(() => r()));
    await bus.close();
    ctx.chatLimiter?.close?.();
    ctx.chatLimiter = null;
    await closeDb();
  }
  return { server, port: actualPort, url: `http://127.0.0.1:${actualPort}`, stop };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  startServer()
    .then(({ stop }) => {
      const shutdown = (sig) => {
        logger.info('shutting down', { signal: sig });
        const force = setTimeout(() => process.exit(1), 10_000);
        force.unref();
        stop().then(() => process.exit(0)).catch(() => process.exit(1));
      };
      process.on('SIGTERM', () => shutdown('SIGTERM'));
      process.on('SIGINT', () => shutdown('SIGINT'));
    })
    .catch((err) => {
      logger.error('failed to start', { error: err.message, stack: err.stack });
      process.exit(1);
    });
}
