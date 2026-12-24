/** Sliding-window rate limiter: at most `max` hits per `windowMs` per key. */
export class SlidingWindowLimiter {
  constructor({ max, windowMs, now = () => Date.now() }) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
    this.hits = new Map();
    this.sweeper = setInterval(() => this.sweep(), Math.max(windowMs, 10_000));
    this.sweeper.unref?.();
  }

  async hit(key) {
    const t = this.now();
    const recent = (this.hits.get(key) || []).filter((ts) => ts > t - this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return { allowed: false, remaining: 0, retryAfterMs: recent[0] + this.windowMs - t };
    }
    recent.push(t);
    this.hits.set(key, recent);
    return { allowed: true, remaining: this.max - recent.length, retryAfterMs: 0 };
  }

  sweep() {
    const t = this.now();
    for (const [k, arr] of this.hits) {
      if (!arr.length || arr[arr.length - 1] <= t - this.windowMs) this.hits.delete(k);
    }
  }

  close() {
    clearInterval(this.sweeper);
  }
}

const LUA = `
local k = KEYS[1]
local now = tonumber(ARGV[1])
local win = tonumber(ARGV[2])
local max = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', k, 0, now - win)
local c = redis.call('ZCARD', k)
if c >= max then
  local o = redis.call('ZRANGE', k, 0, 0, 'WITHSCORES')
  return {0, tonumber(o[2]) + win - now}
end
redis.call('ZADD', k, now, ARGV[4])
redis.call('PEXPIRE', k, win)
return {1, max - c - 1}`;

/** Same semantics, shared across instances via Redis (atomic Lua script). */
export class RedisSlidingWindowLimiter {
  constructor({ redis, name, max, windowMs }) {
    Object.assign(this, { redis, name, max, windowMs });
  }
  async hit(key) {
    const now = Date.now();
    const [ok, n] = await this.redis.eval(LUA, 1, `rl:${this.name}:${key}`, now, this.windowMs, this.max, `${now}-${Math.random()}`);
    return ok === 1 ? { allowed: true, remaining: n, retryAfterMs: 0 } : { allowed: false, remaining: 0, retryAfterMs: Math.max(0, n) };
  }
  close() {}
}
