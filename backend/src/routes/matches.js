import { Router } from 'express';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { requireAuth, optionalAuth, requireRole } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { env } from '../config/env.js';
import * as Match from '../controllers/matchController.js';
import * as Pred from '../controllers/predictionController.js';
import * as Chat from '../controllers/chatController.js';
import * as Ask from '../controllers/askController.js';
import * as Admin from '../controllers/adminController.js';

const r = Router();
const askLimiter = rateLimit({ name: 'ask', max: env.askRateLimitPerMin, windowMs: 60_000 });

// Public read endpoints
r.get('/', h(Match.list));
r.get('/:id', h(Match.detail));
r.get('/:id/balls', h(Match.balls));
r.get('/:id/scorecard', h(Match.scorecard));
r.get('/:id/summaries', h(Match.summaries));
r.get('/:id/leaderboard', h(Pred.leaderboard));
r.get('/:id/chat', h(Chat.history));

// Authenticated (fan or admin)
r.post('/:id/predictions', h(requireAuth), h(Pred.create));
r.get('/:id/predictions/me', h(requireAuth), h(Pred.mine));
r.post('/:id/chat', h(requireAuth), h(Chat.post));
r.post('/:id/ask', h(optionalAuth), askLimiter, h(Ask.ask));

// Admin only (enforced on the server)
r.post('/:id/simulate', h(requireAuth), requireRole('admin'), h(Admin.simulate));
export default r;
