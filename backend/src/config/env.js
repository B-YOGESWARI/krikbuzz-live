import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// backend/.env first, then repo-root .env (docker-compose style). Real env vars always win.
dotenv.config({ path: path.resolve(here, '../../.env') });
dotenv.config({ path: path.resolve(here, '../../../.env') });

const bool = (v, d) => (v === undefined || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()));
const int = (v, d) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
};

const nodeEnv = process.env.NODE_ENV || 'development';
let jwtSecret = process.env.JWT_SECRET || '';
if (!jwtSecret || jwtSecret.length < 16) {
  if (nodeEnv === 'production') {
    throw new Error('JWT_SECRET must be set (>= 16 chars) in production');
  }
  jwtSecret = 'dev-only-insecure-secret-change-me';
}

const llmProvider = (process.env.LLM_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : 'none')).toLowerCase();

export const env = Object.freeze({
  nodeEnv,
  isProd: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: int(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://krikbuzz:krikbuzz@localhost:5432/krikbuzz',
  dbPoolMax: int(process.env.DB_POOL_MAX, 20),
  redisUrl: process.env.REDIS_URL || '',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  llmProvider,
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  openaiBaseUrl: (process.env.OPENAI_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, ''),
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'llama-3.1-8b-instant',
  aiTimeoutMs: int(process.env.AI_TIMEOUT_MS, 4000),
  aiCommentaryEnabled: bool(process.env.AI_COMMENTARY_ENABLED, true),
  aiCommentaryConcurrency: int(process.env.AI_COMMENTARY_CONCURRENCY, 3),
  simulatorEnabled: bool(process.env.SIMULATOR_ENABLED, true),
  ballIntervalMs: Math.min(Math.max(int(process.env.BALL_INTERVAL_MS, 2000), 200), 3000),
  demoOversPerInnings: Math.min(Math.max(int(process.env.DEMO_OVERS_PER_INNINGS, 5), 1), 50),
  autoMigrate: bool(process.env.AUTO_MIGRATE, true),
  chatMaxMessages: int(process.env.CHAT_RATE_MAX, 5),
  chatWindowMs: int(process.env.CHAT_RATE_WINDOW_MS, 10_000),
  authRateLimitPerMin: int(process.env.AUTH_RATE_LIMIT_PER_MIN, 300),
  askRateLimitPerMin: int(process.env.ASK_RATE_LIMIT_PER_MIN, 30),
  instanceId: process.env.INSTANCE_ID || `api-${process.pid}`,
  logLevel: process.env.LOG_LEVEL || (nodeEnv === 'test' ? 'silent' : 'info'),
});
