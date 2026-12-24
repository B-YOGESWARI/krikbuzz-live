# Architecture

```
                    ┌─────────────────────────── Browser (React PWA) ───────────────────────────┐
                    │ Scoreboard · Ball feed · Predict · Leaderboard · Chat · Ask (voice) · Admin │
                    │ useMatchFeed: REST bootstrap → WS(since=lastSeq) → dedupe by seq → backoff  │
                    └───────────────┬───────────────────────────────────────┬────────────────────┘
                          HTTPS /api│                                       │WSS /ws?matchId&since
                    ┌───────────────▼───────────────────────────────────────▼────────────────────┐
                    │               nginx / ALB (TLS, WebSocket upgrade, round-robin)            │
                    └───────────────┬───────────────────────────────────────┬────────────────────┘
        ┌───────────────────────────▼──────────────┐          ┌─────────────▼──────────────────────────┐
        │ API instance A                            │          │ API instance B                          │
        │ Express routes → controllers → services   │          │ (same code)                             │
        │ Hub: rooms per match, replay-then-live    │          │ Hub                                     │
        │ SimulatorManager (LEADER via pg advisory  │          │ SimulatorManager (standby)              │
        │   lock) → playNextBall() every ≤3 s        │          │                                         │
        │ CommentaryQueue / summaries (async)       │          │                                         │
        └───────┬──────────────────────┬────────────┘          └────────┬───────────────┬────────────────┘
                │ SQL (tx, row lock)   │ PUBLISH kb:m:<id>              │ PSUBSCRIBE    │ SQL
        ┌───────▼──────────┐   ┌───────▼─────────────────────────────────▼───┐   ┌──────▼──────┐
        │   PostgreSQL     │   │                 Redis pub/sub               │   │ LLM provider│
        │ users, matches,  │   │ (optional; in-process bus when single node) │   │ Gemini/Groq │
        │ innings, players,│   └─────────────────────────────────────────────┘   └─────────────┘
        │ balls, predictions, prediction_scores, chat_messages, ai_commentary │
        └──────────────────┘
```

## Life of a ball

1. **Tick**: the simulator leader calls `playNextBall(matchId)` every `ball_interval_ms` (2 s by default, capped at 3 s, drift-compensated).
2. **One transaction**:
   - `SELECT … FROM matches WHERE id=$1 FOR UPDATE` locks the match row.
   - The pure engine (`simulator/engine.js`) computes the delivery from the persisted state, including the RNG state.
   - `seq = last_seq + 1`; the ball is inserted (`UNIQUE(match_id, seq)`), the innings is upserted, and `matches.state/last_seq` is updated.
   - If an over completes, open predictions for it are scored and rolled into `prediction_scores` in a single CTE statement.
   - If the innings ends, still-open predictions for it are voided.
3. **Publish after commit**: the ball JSON is published once to the bus. Every instance's hub receives it and writes the same serialised string to each socket in the room.
4. **Fire-and-forget**: AI commentary (bounded queue), leaderboard broadcast, and the innings summary. Nothing here can delay step 3.

## Reconnect and replay (no gaps, no duplicates, in order)

A socket opens with `since=<last seq the client saw>`:

1. The hub adds the socket to the match room **before** reading history, in *replay* mode. Live messages are buffered.
2. It streams `balls WHERE seq > since ORDER BY seq` from Postgres in pages of 500.
3. It flushes the buffer synchronously, dropping any ball with `seq <= lastSent`, then switches to *live* and sends `replay_complete`.
4. In live mode, a ball with `seq <= lastSent` is dropped as a duplicate. A ball with `seq > lastSent + 1` means a gap (for example a lost pub/sub message), so the socket re-enters replay and back-fills from the DB.

Because the subscription starts before the DB read, a ball committed during the replay is in the DB page, the buffer, or both, and duplicates are removed by seq. The client also de-duplicates by seq (`feedReducer`), back-fills over REST if it ever sees a gap, and reconnects with exponential backoff plus jitter, resuming from its latest seq.

## Consistency guarantees

| Concern | Mechanism |
|---|---|
| Unique, gap-free seq | `FOR UPDATE` row lock + `last_seq + 1` + `UNIQUE(match_id, seq)` |
| Two simulators (multi-instance) | Postgres session advisory lock elects one leader; the row lock still protects a manual `step` that races the loop |
| Prediction locking | The prediction transaction takes `FOR SHARE` on the match row, which conflicts with the simulator's `FOR UPDATE`: either the over's first ball commits first (prediction rejected) or the prediction commits first (it counts) |
| One prediction per fan per over | `UNIQUE(match_id, user_id, innings, over_no)` + `ON CONFLICT DO NOTHING` → 409 |
| Scoring exactly once | `UPDATE … WHERE status='open'` inside the ball transaction |
| Restart safety | Full engine state (including the RNG) is persisted in `matches.state` each ball |

## Code map (backend/src)

| Folder | Contents |
|---|---|
| `config/` | env parsing, pg pool + PGlite adapter, migration runner |
| `routes/`, `controllers/` | HTTP contract; validation and HTTP status mapping only |
| `middleware/` | JWT auth (role reloaded from DB), role guard, rate limit, error handler |
| `services/` | ball/match/prediction/chat/auth logic, pub/sub bus, rate limiters |
| `services/ai/` | LLM client + circuit breaker, commentary queue, Ask, moderation, summaries, grounding checks |
| `models/` | SQL for each table |
| `sockets/hub.js` | WebSocket rooms, replay-then-live, backpressure, heartbeat |
| `simulator/` | pure engine, fictional squads, loop manager + leader election |

## Scaling notes

- **One serialisation per message per instance.** Sockets receive a pre-built string. `perMessageDeflate` is off to save CPU.
- **Slow consumers** whose `bufferedAmount` passes 1 MB are terminated. They reconnect and replay, so one slow phone cannot hold memory for everyone.
- **Horizontal scale**: run N API instances with `REDIS_URL`. Each fans out to its own sockets. The chat rate limiter moves to Redis (atomic Lua sliding window).
- See [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) for what breaks first at 100,000 fans and how to fix it.
