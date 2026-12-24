# Completion report

Status key: ✅ implemented **and** covered by automated tests · 🟡 implemented, verified manually or partially · ❌ not implemented.

## Mandatory

| Req | Status | Evidence |
|---|---|---|
| M1 Auth and roles: signup/login, bcrypt, JWT, fan/admin enforced on the server, admin-only simulate | ✅ | `middleware/auth.js`; `integration/auth.test.js` |
| M2 Live feed: every ball stored with seq; runs, wickets, legal-ball overs, run rate correct to the ball; extras | ✅ | `simulator/engine.js`, `services/ballService.js`; `unit/engine.test.js`, `integration/matches.test.js` |
| M3 Realtime: fan-out within 1 s; reconnect `since` replay in order, before live ones; no duplicates | ✅ | `sockets/hub.js`; `unit/hub.test.js`, `integration/websocket.test.js`, `tests/load/ws-load-test.js` |
| M4 Predictions: buckets, lock at over start, one per fan per over, 10/3 scoring, live leaderboard | ✅ | `services/predictionService.js`, `models/predictionModel.js`; `integration/predictions.test.js`, `unit/scoring.test.js` |
| M5 Fan chat: realtime, persisted, 5 per 10 s (429), AI moderation (422) | ✅ | `services/chatService.js`, `services/ai/moderation.js`; `integration/chat.test.js`, `unit/moderation.test.js` |
| M6a AI commentary per ball, from ball data only, non-blocking, fallback | ✅ | `services/ai/commentary.js`; `unit/commentary.test.js` |
| M6b Ask the match: grounded, never invents numbers, refuses what the data can't answer | ✅ | `services/ai/ask.js`, `grounding.js`; `unit/grounding.test.js`, `integration/matches.test.js` |
| M7 Responsive UI, loading/empty/error states, keyboard and screen-reader basics | 🟡 | All screens built; checked in a headless browser at 1366 px and 390 px. Labels, `aria-live` regions, keyboard-navigable tabs, skip link, focus rings. No automated a11y audit (axe) |
| Simulator: demo match, ≤3 s per ball, loops forever, persisted, restart-safe | ✅ | `simulator/runner.js`; RNG and state persisted in `matches.state` |
| Required API contract (exact paths and shapes) | ✅ | `routes/*`; contract tests in `tests/integration` |

## Good to have
| Req | Status | Notes |
|---|---|---|
| G1 Redis pub/sub across 2 instances | 🟡 | `services/bus.js` (RedisBus), Redis rate limiter, leader election via pg advisory lock, `docker-compose.scale.yml` + nginx LB. **Not exercised by automated tests in this delivery**; run the compose scale stack + load test to verify |
| G2 AI innings summary with 3 highlights | ✅ | `services/ai/summary.js`: generated in the background when an innings ends, pushed as `innings_summary`, shown in the UI. `unit/grounding.test.js` checks 3 highlights with verified numbers. The AI-phrased variant is number-verified before use |

## Bonus
| Feature | Status |
|---|---|
| Wicket notifications | 🟡 Browser Notification API while the tab is hidden (not server Web Push) |
| PWA with offline scorecard | 🟡 Manifest + service worker; scorecard and match API are network-first with cache fallback |
| Voice "Ask the match" | 🟡 Web Speech API (Chrome/Edge; hidden where unsupported) |

## Known limitations
- Verified locally against **embedded PGlite** (real PostgreSQL compiled to WASM). CI is configured to run the same suites on PostgreSQL 16, but that pipeline has not been run as part of this delivery. Redis mode has not been run.
- No real LLM key was used while testing. AI paths are tested with an injected fake LLM, and the Gemini/OpenAI-compatible HTTP clients follow the providers' REST formats. Confirm `GEMINI_MODEL` is a currently available model name.
- `GET /balls?since=0` on a long-running demo returns the full history (unbounded by design of the contract). The client asks only for the last 300; `limit` is supported.
- JWTs are stateless (no server-side revocation list); the role is still re-read from the DB on each request.
- Wicket alerts are local notifications, not push from a server.

## Commands
```bash
# dev
cd backend && cp ../.env.example .env && npm install && npm run dev
cd frontend && npm install && npm run dev            # http://localhost:5173
# tests
cd backend && npm test        # 51 tests
cd frontend && npm test       # 6 tests
# load test
cd backend && npm run loadtest -- --url ws://localhost:4000 --clients 50 --duration 30 --reconnect 10
# docker
cp .env.example .env && docker compose up --build    # http://localhost:8080
```
