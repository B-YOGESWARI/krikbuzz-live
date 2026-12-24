import { env } from '../config/env.js';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };
const threshold = LEVELS[env.logLevel] ?? 20;

function write(level, msg, meta) {
  if ((LEVELS[level] ?? 20) < threshold) return;
  const line = { t: new Date().toISOString(), level, instance: env.instanceId, msg, ...(meta || {}) };
  if (meta instanceof Error) Object.assign(line, { error: meta.message, stack: meta.stack });
  const out = JSON.stringify(line);
  if (level === 'error' || level === 'warn') console.error(out);
  else console.log(out);
}

export const logger = {
  debug: (m, meta) => write('debug', m, meta),
  info: (m, meta) => write('info', m, meta),
  warn: (m, meta) => write('warn', m, meta),
  error: (m, meta) => write('error', m, meta),
};
