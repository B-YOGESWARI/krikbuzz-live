# Testing

## Run everything
```bash
cd backend && npm install && npm test        # 51 tests: 32 unit + 19 integration
cd frontend && npm install && npm test       # 6 tests (feed reducer, cricket utils)
```
The integration tests boot the **real server in-process** (Express + WebSocket hub, simulator loop off). They drive balls deterministically with `POST /simulate {action:"step"}` as admin. They use embedded PGlite by default, or real PostgreSQL when `TEST_DATABASE_URL` is set (CI runs both):
```bash
TEST_DATABASE_URL=postgres://krikbuzz:krikbuzz@localhost:5432/krikbuzz_test npm run test:integration
```

## What is covered

| Requirement | Test file → test |
|---|---|
| Registration and login | `integration/auth` → signup returns token + user; validation; login works, wrong password 401 |
| AuthN/AuthZ | `integration/auth` → bearer token verified; tampered token 401; role cannot be self-assigned |
| Admin-only simulator | `integration/auth` → `/simulate` 401 anonymous, 403 fan, 200 admin; demo cannot be stopped |
| Ball simulation | `unit/engine` → deterministic per seed; innings end rules; target = first innings + 1; no consecutive overs by one bowler; strike rotation |
| Score calculations | `unit/engine` → runs, wickets, extras, legal-ball overs and run rate checked after **every** one of 3,000 balls; `integration/matches` → scorecard equals the sum of stored balls |
| Sequence ordering | `integration/matches` → contiguous seq; `?since` returns later balls in order; **10 concurrent steps** produce 20 unique contiguous seqs |
| WebSocket broadcasting | `unit/hub` + `integration/websocket` → **50 clients** receive every ball in order, each within 1 s |
| Reconnection and replay | `unit/hub`, `integration/websocket` → missed balls arrive in order before live ones; slow-replay buffer dedupe; gap back-fill; connecting mid-burst gives no gaps or duplicates |
| Prediction locking | `integration/predictions` → locked once the over's first ball is bowled; next over still open; `unit/engine` lock windows |
| Prediction scoring | `unit/scoring` → buckets and 10/3/0 points; `integration/predictions` → points match the stored over runs; leaderboard totals |
| No double predictions | `integration/predictions` → duplicate is 409; **8 concurrent identical requests → exactly one 201** |
| Chat rate limiting | `unit/rateLimiter` (sliding window); `integration/chat` → 6th message in 10 s is 429 |
| AI moderation | `unit/moderation` (obfuscation, threats, banter allowed, AI fallback); `integration/chat` → abuse is 422 |
| AI grounding | `unit/grounding` → top scorer answered from data with no LLM call; predictions and out-of-scope refused; **LLM answer with an invented number rejected**; `unit/commentary` → invented numbers or players and multi-line output rejected; queue never blocks |

## 50 simultaneous WebSocket clients (live link)
The load test opens N sockets, measures each ball's **latency** (receive time − server `ts`) and its **fan-out spread** (last client − first client for the same seq, which does not depend on clock skew). It counts missed, out-of-order and duplicate balls, and can drop K clients half-way to prove reconnect replay.

```bash
cd backend
npm run loadtest -- --url ws://localhost:4000 --match demo --clients 50 --duration 30 --reconnect 10
# against a deployment:
npm run loadtest -- --url wss://api.your-domain.com --clients 50 --duration 60 --reconnect 10
```
It exits 0 and prints `PASS` only when nothing was missed, duplicated or out of order **and** p95 latency and spread are under 1000 ms. A local run (50 clients, 10 reconnecting, 500 ms ball interval) gave p95 latency 8 ms, p95 spread 12 ms, 0 missed, 0 duplicates.

Run it from a machine near the server, or on the server itself, for exact latency numbers; the spread metric is valid from anywhere.

## Manual checks
1. Open the match in two browsers. Scores move together. Turn on DevTools → Network → Offline for 10 s, go back online, and confirm the ball feed has no holes ("Reconnecting - catching up" pill).
2. Predict an over, watch it lock at the over's first ball, then see points and the leaderboard update when the over ends.
3. Send 6 chat messages quickly to see the rate-limit message; send abuse to see the moderation message.
4. Ask "Who is the top scorer?" and check the answer against the Scorecard tab. Ask "Who will win?" and get a refusal.
