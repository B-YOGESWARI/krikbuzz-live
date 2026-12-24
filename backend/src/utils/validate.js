import { badRequest } from './AppError.js';

export const MATCH_ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export function requireObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('JSON body required');
  return body;
}

export function str(body, key, { min = 1, max = 500, trim = true } = {}) {
  const raw = body[key];
  if (typeof raw !== 'string') throw badRequest(`${key} must be a string`, { field: key });
  const v = trim ? raw.trim() : raw;
  if (v.length < min || v.length > max) throw badRequest(`${key} must be ${min}-${max} characters`, { field: key });
  return v;
}

export function email(body, key = 'email') {
  const v = str(body, key, { min: 3, max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(v)) throw badRequest('email is not valid', { field: key });
  return v;
}

export function intField(value, name, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(n) || n < min || n > max) throw badRequest(`${name} must be an integer between ${min} and ${max}`, { field: name });
  return n;
}

export function matchId(id) {
  if (typeof id !== 'string' || !MATCH_ID_RE.test(id)) throw badRequest('invalid match id');
  return id;
}
