import { env } from '../config/env.js';
import { moderate } from './ai/moderation.js';
import { insertMessage } from '../models/chatModel.js';
import { SlidingWindowLimiter } from './rateLimiter.js';
import { ctx } from './context.js';
import { AppError, badRequest } from '../utils/AppError.js';

export function chatLimiter() {
  if (!ctx.chatLimiter) ctx.chatLimiter = new SlidingWindowLimiter({ max: env.chatMaxMessages, windowMs: env.chatWindowMs });
  return ctx.chatLimiter;
}

export function parseChatText(body) {
  const text = typeof body?.text === 'string' ? body.text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
  if (!text) throw badRequest('text is required', { field: 'text' });
  if (text.length > 280) throw badRequest('text must be at most 280 characters', { field: 'text' });
  return text;
}

/** Rate limit (counts every attempt) -> moderation -> persist -> broadcast. */
export async function postMessage({ matchId, user, text }) {
  const rl = await chatLimiter().hit(`${matchId}:${user.id}`);
  if (!rl.allowed) {
    throw new AppError(429, 'RATE_LIMITED', `Slow down: max ${env.chatMaxMessages} messages per ${env.chatWindowMs / 1000} seconds`, {
      retryAfterMs: rl.retryAfterMs,
    });
  }
  const verdict = await moderate(text);
  if (!verdict.allowed) {
    throw new AppError(422, 'MESSAGE_BLOCKED', 'Message blocked by moderation', { reason: verdict.reason });
  }
  const message = await insertMessage({ matchId, userId: user.id, text, moderation: verdict.source });
  await ctx.bus.publish(matchId, { type: 'chat', matchId, message });
  return message;
}
