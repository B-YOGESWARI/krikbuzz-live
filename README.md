# Krikbuzz Live 🏏

A real-time cricket match centre: live scoreboard, ball-by-ball feed with AI commentary, over predictions with a live leaderboard, moderated fan chat and an "Ask the match" assistant that only answers from stored match data.

| Layer | Tech |
|---|---|
| Web client | React 18 + Vite, Tailwind CSS, Recharts, React Router (mobile-first, PWA) |
| API | Node.js 20 + Express, JWT + bcrypt |
| Realtime | Native WebSocket (`ws`) hub at `/ws`, optional Redis pub/sub for multiple instances |
| Storage | PostgreSQL (embedded PGlite supported for zero-setup dev and tests) |
| AI | Gemini, or any OpenAI-compatible API (Groq, OpenRouter...), behind guardrails |
| Simulator | Built-in, deterministic and seedable; drives match id `demo` forever |

> All teams and players are fictional. No external cricket API is used.

---

## Quick start (local, about 2 minutes)

Prerequisites: Node.js 20+ and npm. PostgreSQL is optional for a first run.

```bash
# 1. Backend
cd backend
cp ../.env.example .env
#    fastest path: no Postgres needed
#    edit .env -> DATABASE_URL=pglite://./.pglite   (or keep the postgres:// URL if you run Postgres)
#    optional: set GEMINI_API_KEY for AI commentary and AI answers
npm install
npm run dev            # API + WebSocket on http://localhost:4000, demo match starts immediately

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev            # http://localhost:5173  (proxies /api and /ws to :4000)
```

Open http://localhost:5173 and sign up. Log in as the bootstrap admin (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`) to see the **Admin** dashboard.

### With Docker (Postgres + Redis + API + web)

```bash
cp .env.example .env         # set JWT_SECRET, ADMIN_PASSWORD, GEMINI_API_KEY
docker compose up --build    # web: http://localhost:8080   api: http://localhost:4000
```

Two API instances behind a load balancer (G1):

```bash
docker compose -f docker-compose.yml -f docker-compose.scale.yml up --build   # lb: http://localhost:8081
```

---

## Required contract (implemented exactly)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | `{ "status": "ok" }` |
| POST | `/api/auth/signup` | `{email,password,name}` → `201 { token, user }` (role is always `fan`) |
| POST | `/api/auth/login` | `{email,password}` → `{ token, user }` |
| GET | `/api/matches` | `{ matches: [...] }` |
| GET | `/api/matches/:id/balls?since=<seq>` | `{ balls: [...] }`: every ball with `seq > since`, ascending |
| WS | `/ws?matchId=<id>&since=<seq>` | every ball is `{"type":"ball","seq":N,...}`; missed balls replayed in order first |
| POST | `/api/matches/:id/predictions` | `{innings, over, bucket}`, bucket `0-5` / `6-10` / `11+` (Bearer) |
| GET | `/api/matches/:id/leaderboard` | `{ leaderboard: [...] }` |
| POST | `/api/matches/:id/chat` | `{text}` (Bearer): `429` rate limited, `422` blocked by moderation |
| POST | `/api/matches/:id/ask` | `{question}` → `{ "answer": "..." }` |
| POST | `/api/matches/:id/simulate` | **admin only** (`401` anonymous, `403` fan) |

Full reference: [docs/API.md](docs/API.md). `innings` increases monotonically per match id (the demo loops forever), and `over` is **0-based** (ball `3.4` has `over: 3`). Every ball message carries `next: {innings, over}`, the next over still open for predictions.

---

## Scripts

| Where | Command | What |
|---|---|---|
| backend | `npm run dev` / `npm start` | run API + WS + simulator |
| backend | `npm run migrate` | apply SQL migrations (also automatic at boot) |
| backend | `npm run create-admin -- email pass "Name"` | create or promote an admin |
| backend | `npm test` | unit + integration (uses PGlite unless `TEST_DATABASE_URL` is set) |
| backend | `npm run loadtest -- --url ws://host:4000 --clients 50 --duration 30 --reconnect 10` | fan-out latency test |
| frontend | `npm run dev` / `npm run build` / `npm test` | dev server / production build / unit tests |

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md): diagram, data flow, realtime and replay design, scaling
- [docs/API.md](docs/API.md): endpoints, payloads, WebSocket messages, error codes
- [docs/DATABASE.md](docs/DATABASE.md): schema, constraints, indexes
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md): every environment variable
- [docs/AI.md](docs/AI.md): commentary, Ask the match, moderation, summaries, guardrails
- [docs/TESTING.md](docs/TESTING.md): test suites and the 50-client WebSocket test
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Vercel + AWS EC2, Docker, CI/CD
- [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md): answers to the walkthrough questions
- [docs/COMPLETION_REPORT.md](docs/COMPLETION_REPORT.md): requirement-by-requirement status

## Project layout

```
krikbuzz-live/
├── backend/            Express API, WS hub, simulator, AI services, SQL migrations, tests
├── frontend/           React + Vite client (PWA)
├── deploy/             nginx (EC2 + load balancer) and systemd unit
├── docs/               detailed documentation
├── .github/workflows/  CI (tests on Postgres + PGlite, build, Docker, optional EC2 deploy)
├── docker-compose.yml  Postgres + Redis + API + web
└── docker-compose.scale.yml  second API instance + load balancer
```

## Screenshots

| Match centre (desktop) | Mobile | Ask the match |
|---|---|---|
| ![desktop](docs/screenshots/match-centre-desktop.png) | ![mobile](docs/screenshots/match-centre-mobile.png) | ![ask](docs/screenshots/ask-the-match.png) |
