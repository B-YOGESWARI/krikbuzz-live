# Walkthrough answers

## 1. How does a reconnecting fan get the balls they missed?
- Every ball is committed to Postgres with a per-match sequence number (`seq = last_seq + 1` under a row lock, `UNIQUE(match_id, seq)`) **before** it is broadcast. The database is the replay log.
- The client always remembers the highest `seq` it has rendered. When the socket drops it reconnects with exponential backoff and jitter to `/ws?matchId=demo&since=<that seq>`. Going back online triggers an immediate retry.
- On the server the socket **joins the room first**, in replay mode, so live balls are buffered. The hub then streams `seq > since` from the DB in pages of 500, flushes the buffer while skipping anything already sent, switches to live and sends `replay_complete`. Joining before reading means nothing can fall between "read history" and "go live". Overlap is removed by seq.
- Extra safety nets: if a live ball ever arrives with a gap, the hub re-replays for that socket. The client also de-duplicates by seq and can back-fill over `GET /balls?since=`.
- Tests: `unit/hub.test.js` and `integration/websocket.test.js` (missed balls in order before live ones; connecting mid-burst yields 1..15 with no gaps or duplicates), plus the load test's `--reconnect` mode.

## 2. How do you stop the AI from inventing stats?
- **The AI never does the maths.** All numbers come from SQL aggregates over the stored balls (`buildScorecard` / `buildFacts`).
- **Most questions never reach the LLM.** A deterministic router answers the top scorer, best bowler, score, run rate, target, sixes, fours, extras, wickets, who's batting and per-player stats directly from those facts.
- **Refusing is a feature.** Predictions and out-of-scope topics (career, weather, toss, records) get an explicit "I can't answer that from this match's data".
- **The LLM gets facts only.** It must return `{answerable, answer}`. Then a **number verifier** checks every number in the answer (digits and number words) against the facts JSON. One unsupported number turns the answer into a refusal.
- **Commentary sees one ball's JSON only.** It is rejected if it contains a number not in that ball or names a player not involved. It never blocks the feed and falls back to a template.
- **Moderation and summaries** use the same pattern: deterministic first, AI second, verified output, safe fallback.
- Tests: `unit/grounding.test.js` (an injected LLM that claims "312 runs" is refused) and `unit/commentary.test.js`.

## 3. What breaks first at 100,000 fans, and what would you do?
Rough maths: 100k sockets × one ball every 2 s ≈ 50k messages/s of about 1.2 KB, or about 60 MB/s outbound, before chat and commentary.

1. **A single Node process's socket fan-out and memory** breaks first. One event loop doing about 50k `send()` calls every 2 s, plus about 10-20 KB of buffers per socket (1-2 GB), saturates CPU and causes GC pauses, so p95 drifts past 1 s.
   *Fix (already supported):* run N stateless API instances behind an L4/ALB load balancer with `REDIS_URL`. Each instance subscribes once and fans out to about 10-20k local sockets. Keep `perMessageDeflate` off. Next steps: uWebSockets.js for the hub, and trim the ball payload (send deltas or a compact schema).
2. **Reconnect storms.** A mobile network blip makes 30k fans reconnect at once, each asking Postgres for `seq > since`.
   *Fix:* jittered backoff already spreads them out. Serve replays from an in-memory or Redis ring buffer of the last ~500 balls per match and hit Postgres only for older gaps. Add a per-instance connection admission rate.
3. **Postgres connections and the bootstrap REST calls** (`/matches/:id`, `/balls?since`) multiplied by 100k page loads.
   *Fix:* cache the match snapshot and recent balls (Redis or CDN with a 1 s TTL; the data is identical for everyone), add a read replica, and use PgBouncer. Writes stay tiny: one ball every 2 s.
4. **Chat** at 100k users is noisy, and per-message AI moderation cost scales with it.
   *Fix:* shard rooms, sample or batch chat to clients, keep the cheap local filter inline, and run AI moderation asynchronously with takedown.
5. **The single simulator leader / single writer** is not the bottleneck (one tiny transaction per ball), and failover already exists through the advisory lock.
6. **Leaderboard** recomputation per over is a `RANK()` over `prediction_scores`, fine to about a million rows with the index. Beyond that, move to a Redis sorted set (`ZINCRBY` per over).
