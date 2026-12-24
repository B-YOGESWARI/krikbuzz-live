const env = import.meta.env || {};

/** '' means same origin (Vite dev proxy / reverse proxy in production). */
export const API_BASE = String(env.VITE_API_URL || '').replace(/\/$/, '');

function defaultWsBase() {
  if (API_BASE) return API_BASE.replace(/^http/, 'ws');
  if (typeof window === 'undefined') return 'ws://localhost:4000';
  return `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`;
}

export const WS_BASE = String(env.VITE_WS_URL || defaultWsBase()).replace(/\/$/, '');
