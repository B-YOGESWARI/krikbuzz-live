import { API_BASE } from './config.js';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let authToken = null;
export const setAuthToken = (t) => {
  authToken = t || null;
};

export async function apiFetch(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(API_BASE + path, {
      method,
      signal,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK', 'Network problem. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.error?.code || `HTTP_${res.status}`, data?.error?.message || res.statusText || 'Request failed', data?.error?.details);
  }
  return data;
}

const enc = encodeURIComponent;
export const api = {
  health: () => apiFetch('/api/health'),
  signup: (b) => apiFetch('/api/auth/signup', { method: 'POST', body: b }),
  login: (b) => apiFetch('/api/auth/login', { method: 'POST', body: b }),
  me: () => apiFetch('/api/auth/me'),
  matches: (o) => apiFetch('/api/matches', o),
  match: (id, o) => apiFetch(`/api/matches/${enc(id)}`, o),
  balls: (id, since = 0, o) => apiFetch(`/api/matches/${enc(id)}/balls?since=${since}`, o),
  scorecard: (id, o) => apiFetch(`/api/matches/${enc(id)}/scorecard`, o),
  summaries: (id, o) => apiFetch(`/api/matches/${enc(id)}/summaries`, o),
  leaderboard: (id, o) => apiFetch(`/api/matches/${enc(id)}/leaderboard`, o),
  chatHistory: (id, o) => apiFetch(`/api/matches/${enc(id)}/chat`, o),
  postChat: (id, text) => apiFetch(`/api/matches/${enc(id)}/chat`, { method: 'POST', body: { text } }),
  predict: (id, body) => apiFetch(`/api/matches/${enc(id)}/predictions`, { method: 'POST', body }),
  myPredictions: (id, o) => apiFetch(`/api/matches/${enc(id)}/predictions/me`, o),
  ask: (id, question) => apiFetch(`/api/matches/${enc(id)}/ask`, { method: 'POST', body: { question } }),
  simulate: (id, body) => apiFetch(`/api/matches/${enc(id)}/simulate`, { method: 'POST', body }),
  adminStats: (o) => apiFetch('/api/admin/stats', o),
};
