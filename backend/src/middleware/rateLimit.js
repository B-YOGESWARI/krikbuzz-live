import { SlidingWindowLimiter } from '../services/rateLimiter.js';
import { AppError } from '../utils/AppError.js';

/** Per-IP (or per-user) request limiter for sensitive endpoints. */
export function rateLimit({ name, max, windowMs, key = (req) => req.user?.id ?? req.ip }) {
  const limiter = new SlidingWindowLimiter({ max, windowMs });
  return async (req, res, next) => {
    const r = await limiter.hit(`${name}:${key(req)}`);
    if (!r.allowed) {
      res.set('Retry-After', String(Math.ceil(r.retryAfterMs / 1000)));
      return next(new AppError(429, 'RATE_LIMITED', 'Too many requests, please slow down', { retryAfterMs: r.retryAfterMs }));
    }
    return next();
  };
}
