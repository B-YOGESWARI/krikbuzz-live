import { Router } from 'express';
import auth from './auth.js';
import matches from './matches.js';
import admin from './admin.js';

const api = Router();
api.get('/health', (_req, res) => res.json({ status: 'ok' }));
api.use('/auth', auth);
api.use('/matches', matches);
api.use('/admin', admin);
export default api;
