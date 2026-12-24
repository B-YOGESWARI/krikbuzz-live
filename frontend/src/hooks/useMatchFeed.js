import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { WS_BASE } from '../services/config.js';
import { feedReducer, initialFeed } from '../utils/feedReducer.js';

const INITIAL_HISTORY = 300; // balls fetched on first load (enough for the current match)

/**
 * Live match state:
 *  1. REST: match detail + recent balls + chat + leaderboard + summaries.
 *  2. WebSocket /ws?matchId&since=<lastSeq>. The server replays anything
 *     missed, in order, then streams live. On drop we reconnect with
 *     exponential backoff + jitter and the *latest* lastSeq, so nothing is lost.
 *  3. The reducer de-duplicates by seq; a detected gap is back-filled via REST.
 */
export function useMatchFeed(matchId) {
  const [feed, dispatch] = useReducer(feedReducer, initialFeed);
  const [status, setStatus] = useState('connecting'); // connecting | live | reconnecting | offline | error
  const [match, setMatch] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [chat, setChat] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [lastOver, setLastOver] = useState(null);
  const lastSeqRef = useRef(0);
  const listeners = useRef(new Set());
  const [reloadKey, setReloadKey] = useState(0);

  const subscribe = useCallback((fn) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);
  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let ws = null;
    let disposed = false;
    let attempt = 0;
    let reconnectTimer = null;
    let pingTimer = null;
    const ctrl = new AbortController();
    const emit = (m) => listeners.current.forEach((fn) => fn(m));

    dispatch({ type: 'reset' });
    lastSeqRef.current = 0;
    setLoading(true);
    setError(null);
    setStatus('connecting');

    const backfill = (since) => {
      api.balls(matchId, since).then((r) => dispatch({ type: 'balls', balls: r.balls })).catch(() => {});
    };

    const handle = (m) => {
      switch (m.type) {
        case 'ball':
          if (lastSeqRef.current > 0 && m.seq > lastSeqRef.current + 1) backfill(lastSeqRef.current);
          lastSeqRef.current = Math.max(lastSeqRef.current, m.seq);
          dispatch({ type: 'balls', balls: [m] });
          emit(m);
          break;
        case 'commentary':
          dispatch({ type: 'commentary', ballSeq: m.ballSeq, text: m.text });
          break;
        case 'replay_complete':
          setStatus('live');
          break;
        case 'chat':
          setChat((prev) => (prev.some((x) => x.id === m.message.id) ? prev : [...prev, m.message].slice(-200)));
          break;
        case 'leaderboard':
          setLeaderboard(m.leaderboard);
          break;
        case 'over_complete':
          setLastOver(m);
          emit(m);
          break;
        case 'innings_summary':
          setSummaries((prev) => [m.summary, ...prev.filter((s) => s.innings !== m.summary.innings)].slice(0, 4));
          break;
        case 'innings_end':
          emit(m);
          break;
        default:
          break;
      }
    };

    const connect = () => {
      if (disposed) return;
      ws = new WebSocket(`${WS_BASE}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`);
      ws.onmessage = (e) => {
        try {
          handle(JSON.parse(e.data));
        } catch {
          /* ignore malformed */
        }
      };
      ws.onopen = () => {
        attempt = 0;
        clearInterval(pingTimer);
        pingTimer = setInterval(() => ws?.readyState === 1 && ws.send('{"type":"ping"}'), 25_000);
      };
      ws.onclose = (e) => {
        clearInterval(pingTimer);
        if (disposed) return;
        if (e.code === 4404) {
          setStatus('error');
          setError(new Error('Match not found'));
          return;
        }
        setStatus(navigator.onLine ? 'reconnecting' : 'offline');
        const delay = Math.min(10_000, 500 * 2 ** attempt) * (0.5 + Math.random());
        attempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    const onOnline = () => {
      if (ws && ws.readyState === WebSocket.CLOSED) {
        clearTimeout(reconnectTimer);
        attempt = 0;
        connect();
      }
    };
    const onOffline = () => setStatus('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    (async () => {
      try {
        const { match: m } = await api.match(matchId, { signal: ctrl.signal });
        if (disposed) return;
        setMatch(m);
        const { balls } = await api.balls(matchId, Math.max(0, m.lastSeq - INITIAL_HISTORY), { signal: ctrl.signal });
        if (disposed) return;
        dispatch({ type: 'balls', balls });
        lastSeqRef.current = balls.length ? balls[balls.length - 1].seq : m.lastSeq;
        setLoading(false);
        connect();
        const [c, lb, s] = await Promise.allSettled([
          api.chatHistory(matchId, { signal: ctrl.signal }),
          api.leaderboard(matchId, { signal: ctrl.signal }),
          api.summaries(matchId, { signal: ctrl.signal }),
        ]);
        if (disposed) return;
        if (c.status === 'fulfilled') setChat((prev) => {
          const ids = new Set(prev.map((x) => x.id));
          return [...c.value.messages.filter((x) => !ids.has(x.id)), ...prev];
        });
        if (lb.status === 'fulfilled') setLeaderboard(lb.value.leaderboard);
        if (s.status === 'fulfilled') setSummaries(s.value.summaries);
      } catch (err) {
        if (disposed || err.name === 'AbortError') return;
        setError(err);
        setStatus('error');
        setLoading(false);
      }
    })();

    return () => {
      disposed = true;
      ctrl.abort();
      clearTimeout(reconnectTimer);
      clearInterval(pingTimer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [matchId, reloadKey]);

  const latest = feed.balls[feed.balls.length - 1] || null;
  return { feed, latest, match, status, error, loading, chat, leaderboard, summaries, lastOver, subscribe, retry };
}
