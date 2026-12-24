import { Router } from 'express';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as Admin from '../controllers/adminController.js';

const r = Router();
r.use(h(requireAuth), requireRole('admin'));
r.get('/stats', h(Admin.stats));
export default r;
