import { verifyToken } from '../services/authService.js';
import { findById } from '../models/userModel.js';
import { unauthorized, forbidden } from '../utils/AppError.js';

function bearer(req) {
  const h = req.headers.authorization || '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m ? m[1].trim() : null;
}

/** Verifies the JWT and re-loads the user so role changes/deletions take effect immediately. */
export async function requireAuth(req, _res, next) {
  try {
    const token = bearer(req);
    if (!token) throw unauthorized();
    const payload = verifyToken(token);
    const user = await findById(Number(payload.sub));
    if (!user) throw unauthorized('Account no longer exists');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Attaches req.user when a valid token is present; never rejects. */
export async function optionalAuth(req, _res, next) {
  try {
    const token = bearer(req);
    if (token) {
      const payload = verifyToken(token);
      req.user = (await findById(Number(payload.sub))) || null;
    }
  } catch {
    req.user = null;
  }
  next();
}

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (!roles.includes(req.user.role)) return next(forbidden(`Requires role: ${roles.join(' or ')}`));
  return next();
};
