import { Router } from 'express';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import * as C from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { env } from '../config/env.js';

const r = Router();
const authLimiter = rateLimit({ name: 'auth', max: env.authRateLimitPerMin, windowMs: 60_000, key: (req) => req.ip });

r.post('/signup', authLimiter, h(C.signup));
r.post('/login', authLimiter, h(C.login));
r.get('/me', h(requireAuth), h(C.me));
export default r;
