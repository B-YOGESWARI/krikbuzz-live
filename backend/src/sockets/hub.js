import { WebSocketServer, WebSocket } from 'ws';
import { MATCH_ID_RE } from '../utils/validate.js';
import { logger } from '../utils/logger.js';

const REPLAY_PAGE = 500;
const MAX_BUFFERED_BYTES = 1_000_000; // slow consumer guard
const MAX_REPLAY_BUFFER = 10_000;

/**
 * WebSocket hub at /ws?matchId=<id>&since=<seq>
 *
 * Reconnect/replay protocol (no gaps, no duplicates, always in order):
 *  1. The socket joins the match room FIRST, in "replay" mode: live messages
 *     are buffered, not sent.
 *  2. Every stored ball with seq > since is streamed from the DB in pages.
 *  3. The buffer is flushed, skipping balls with seq <= last sent seq.
 *  4. The socket switches to "live" mode.
 * Because the client is subscribed before the DB read, a ball committed during
 * the replay is either in the DB page or in the buffer (or both - deduped by seq).
 * If a live ball ever arrives with a gap (seq > lastSent + 1) the hub re-enters
 * replay mode for that socket and back-fills from the DB.
 */
export class Hub {
  constructor({ fetchBallsSince, getLastSeq, matchExists, heartbeatMs = 30_000 }) {
    this.fetchBallsSince = fetchBallsSince;
    this.getLastSeq = getLastSeq;
    this.matchExists = matchExists;
    this.rooms = new Map();
    this.wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 4096 });
    this.heartbeatMs = heartbeatMs;
    this.stats = { delivered: 0, replayed: 0, dropped: 0, connectionsTotal: 0 };
  }

  attach(server, path = '/ws') {
    server.on('upgrade', (req, socket, head) => {
      let url;
      try {
        url = new URL(req.url, 'http://localhost');
      } catch {
        socket.destroy();
        return;
      }
      if (url.pathname !== path) {
        socket.destroy();
        return;
      }
      this.wss.handleUpgrade(req, socket, head, (ws) => this.#onConnection(ws, url));
    });
    this.heartbeat = setInterval(() => {
      for (const room of this.rooms.values()) {
        for (const c of room) {
          if (!c.alive) {
            c.ws.terminate();
            continue;
          }
          c.alive = false;
          try {
            c.ws.ping();
          } catch {
            /* ignore */
          }
        }
      }
    }, this.heartbeatMs);
    this.heartbeat.unref?.();
  }

  async #onConnection(ws, url) {
    const matchId = url.searchParams.get('matchId') || 'demo';
    const sinceRaw = url.searchParams.get('since');
    if (!MATCH_ID_RE.test(matchId)) return ws.close(4400, 'invalid matchId');
    let since = null;
    if (sinceRaw !== null && sinceRaw !== '') {
      since = Number(sinceRaw);
      if (!Number.isInteger(since) || since < 0) return ws.close(4400, 'invalid since');
    }
    try {
      if (!(await this.matchExists(matchId))) return ws.close(4404, 'match not found');
    } catch {
      return ws.close(1011, 'server error');
    }

    const client = { ws, matchId, mode: 'replay', buffer: [], lastSent: 0, alive: true };
    this.#join(client); // subscribe BEFORE reading history
    this.stats.connectionsTotal += 1;
    ws.on('pong', () => {
      client.alive = true;
    });
    ws.on('message', (data) => {
      client.alive = true;
      if (String(data).includes('"ping"')) this.#send(client, JSON.stringify({ type: 'pong', t: Date.now() }));
    });
    ws.on('close', () => this.#leave(client));
    ws.on('error', () => this.#leave(client));

    try {
      // No `since` => live-only from the current position.
      const start = since ?? (await this.getLastSeq(matchId));
      this.#send(client, JSON.stringify({ type: 'hello', matchId, since: start, serverTime: Date.now() }));
      await this.#replay(client, start);
    } catch (err) {
      logger.error('ws replay failed', { matchId, error: err.message });
      ws.close(1011, 'replay failed');
    }
  }

  async #replay(client, from) {
    client.mode = 'replay';
    let cursor = from;
    for (;;) {
      const balls = await this.fetchBallsSince(client.matchId, cursor, REPLAY_PAGE);
      for (const b of balls) {
        if (client.ws.readyState !== WebSocket.OPEN) return;
        this.#send(client, JSON.stringify(b));
        cursor = b.seq;
        this.stats.replayed += 1;
      }
      if (balls.length < REPLAY_PAGE) break;
    }
    client.lastSent = cursor;
    // Flush synchronously: no await between here and mode='live', so nothing can interleave.
    const buffered = client.buffer;
    client.buffer = [];
    client.mode = 'live';
    for (let i = 0; i < buffered.length; i += 1) {
      this.#deliverTo(client, buffered[i].raw, buffered[i].msg);
      if (client.mode !== 'live') {
        // A gap triggered another replay: keep the rest of the buffer for it.
        client.buffer.push(...buffered.slice(i + 1));
        return;
      }
    }
    this.#send(client, JSON.stringify({ type: 'replay_complete', matchId: client.matchId, lastSeq: client.lastSent }));
  }

  #join(client) {
    let room = this.rooms.get(client.matchId);
    if (!room) {
      room = new Set();
      this.rooms.set(client.matchId, room);
    }
    room.add(client);
  }

  #leave(client) {
    const room = this.rooms.get(client.matchId);
    if (!room) return;
    room.delete(client);
    if (!room.size) this.rooms.delete(client.matchId);
  }

  #send(client, raw) {
    const { ws } = client;
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > MAX_BUFFERED_BYTES) {
      // Too slow to keep up: drop it; the client reconnects with ?since and replays.
      this.stats.dropped += 1;
      ws.terminate();
      return;
    }
    ws.send(raw);
  }

  #deliverTo(client, raw, msg) {
    if (client.mode === 'replay') {
      client.buffer.push({ raw, msg });
      if (client.buffer.length > MAX_REPLAY_BUFFER) client.ws.close(1013, 'replay overflow, reconnect');
      return;
    }
    if (msg.type === 'ball') {
      if (msg.seq <= client.lastSent) return; // duplicate
      if (msg.seq > client.lastSent + 1) {
        // Gap (e.g. a lost pub/sub message): back-fill from the DB before going live again.
        client.mode = 'replay';
        client.buffer = [{ raw, msg }];
        this.#replay(client, client.lastSent).catch(() => client.ws.close(1011, 'replay failed'));
        return;
      }
      client.lastSent = msg.seq;
    }
    this.#send(client, raw);
    this.stats.delivered += 1;
  }

  /** Called by the bus for every message; `raw` is serialised once per instance. */
  deliver(matchId, raw, msg) {
    const room = this.rooms.get(matchId);
    if (!room) return;
    for (const client of room) this.#deliverTo(client, raw, msg);
  }

  connectionCount() {
    let n = 0;
    for (const room of this.rooms.values()) n += room.size;
    return n;
  }

  snapshot() {
    return {
      connections: this.connectionCount(),
      rooms: Object.fromEntries([...this.rooms.entries()].map(([id, r]) => [id, r.size])),
      ...this.stats,
    };
  }

  close() {
    clearInterval(this.heartbeat);
    for (const room of this.rooms.values()) for (const c of room) c.ws.close(1001, 'server shutting down');
    this.wss.close();
  }
}
