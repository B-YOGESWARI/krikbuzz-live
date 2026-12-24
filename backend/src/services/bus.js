import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Pub/sub used to fan out match events to every API instance.
 * LocalBus: single instance (default). RedisBus: horizontal scale (G1).
 * Handlers receive (matchId, rawJsonString, parsedMessage) so each instance
 * serialises/parses a message once, not once per socket.
 */
class LocalBus {
  constructor() {
    this.handlers = new Set();
    this.kind = 'local';
  }
  subscribe(handler) {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }
  async publish(matchId, msg) {
    const raw = JSON.stringify(msg);
    for (const h of this.handlers) {
      try {
        h(matchId, raw, msg);
      } catch (err) {
        logger.error('bus handler failed', { error: err.message });
      }
    }
  }
  async close() {}
}

class RedisBus {
  constructor(Redis, url) {
    this.kind = 'redis';
    this.handlers = new Set();
    this.redis = new Redis(url, { lazyConnect: false });
    this.sub = new Redis(url, { lazyConnect: false });
    this.sub.psubscribe('kb:m:*').catch((err) => logger.error('redis psubscribe failed', { error: err.message }));
    this.sub.on('pmessage', (_pattern, channel, raw) => {
      const matchId = channel.slice(5);
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      for (const h of this.handlers) {
        try {
          h(matchId, raw, msg);
        } catch (err) {
          logger.error('bus handler failed', { error: err.message });
        }
      }
    });
    for (const c of [this.redis, this.sub]) c.on('error', (err) => logger.warn('redis error', { error: err.message }));
  }
  subscribe(handler) {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }
  async publish(matchId, msg) {
    await this.redis.publish(`kb:m:${matchId}`, JSON.stringify(msg));
  }
  async close() {
    await Promise.allSettled([this.redis.quit(), this.sub.quit()]);
  }
}

export async function createBus() {
  if (env.redisUrl) {
    const { default: Redis } = await import('ioredis');
    logger.info('bus: using Redis pub/sub');
    return new RedisBus(Redis, env.redisUrl);
  }
  logger.info('bus: using in-process pub/sub (single instance)');
  return new LocalBus();
}

export { LocalBus };
