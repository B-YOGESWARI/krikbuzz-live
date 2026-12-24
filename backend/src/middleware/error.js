import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Request body too large' } });
  }
  if (err instanceof AppError) {
    if (err.status === 429 && err.details?.retryAfterMs != null) res.set('Retry-After', String(Math.ceil(err.details.retryAfterMs / 1000)));
    return res.status(err.status).json({ error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } });
  }
  if (err?.code === '23505') {
    return res.status(409).json({ error: { code: 'CONFLICT', message: 'Duplicate record' } });
  }
  logger.error('unhandled error', { path: req.path, error: err?.message, stack: err?.stack });
  return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
}
