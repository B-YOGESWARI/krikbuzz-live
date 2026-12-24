# Environment variables

The backend reads `backend/.env`, then `./.env` at the repo root. Real environment variables always win. Template: `.env.example`.

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | `production` makes `JWT_SECRET` mandatory |
| `PORT` | `4000` | HTTP + WebSocket port |
| `DATABASE_URL` | `postgres://krikbuzz:krikbuzz@localhost:5432/krikbuzz` | Postgres URL, or `pglite://memory` / `pglite://./dir` for embedded dev |
| `DB_POOL_MAX` | `20` | pg pool size |
| `AUTO_MIGRATE` | `true` | apply migrations at boot |
| `REDIS_URL` | empty | enables Redis pub/sub + Redis chat rate limiter (multi-instance) |
| `JWT_SECRET` | dev fallback | **required in production**, at least 16 chars (use `openssl rand -hex 32`) |
| `JWT_EXPIRES_IN` | `7d` | token lifetime |
| `CORS_ORIGIN` | `*` | comma-separated allowed origins (for example your Vercel URL) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | empty | bootstrap admin, created or promoted at boot |
| `LLM_PROVIDER` | `gemini` if `GEMINI_API_KEY` is set, else `none` | `gemini`, `openai` (any OpenAI-compatible API) or `none` |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | - / `gemini-2.0-flash` | Gemini settings (check Google's docs for current model names) |
| `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL` | Groq URL / - / `llama-3.1-8b-instant` | for Groq, OpenRouter, Together... |
| `AI_TIMEOUT_MS` | `4000` | per LLM call (moderation uses 1500) |
| `AI_COMMENTARY_ENABLED` | `true` | turn AI commentary off (template lines are still stored) |
| `AI_COMMENTARY_CONCURRENCY` | `3` | parallel commentary calls; the queue is capped at 20 pending |
| `SIMULATOR_ENABLED` | `true` | run ball loops on this instance (it still has to win leader election) |
| `BALL_INTERVAL_MS` | `2000` | demo interval, clamped to 200-3000 ms |
| `DEMO_OVERS_PER_INNINGS` | `5` | short innings make the demo loop quickly |
| `CHAT_RATE_MAX` / `CHAT_RATE_WINDOW_MS` | `5` / `10000` | chat limit |
| `AUTH_RATE_LIMIT_PER_MIN` | `300` | per-IP signup/login limit (high enough for a 50-client test from one IP) |
| `ASK_RATE_LIMIT_PER_MIN` | `30` | per user/IP |
| `INSTANCE_ID` | `api-<pid>` | shown in logs and admin stats |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` or `silent` |

Frontend (`frontend/.env`, build-time):

| Variable | Description |
|---|---|
| `VITE_API_URL` | API origin, for example `https://api.example.com`. Empty means same origin (dev proxy or nginx) |
| `VITE_WS_URL` | WebSocket origin, for example `wss://api.example.com`. Derived from `VITE_API_URL` if empty |
| `VITE_DEV_BACKEND` | dev proxy target (default `http://localhost:4000`) |
