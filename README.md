# Krikbuzz Live 🏏

**An AI-powered, real-time cricket match centre built for the India AI Open.**

Krikbuzz Live delivers a premium cricket experience with live scores, ball-by-ball updates, AI-assisted commentary, over predictions, leaderboards, moderated fan chat, and an intelligent "Ask the Match" assistant.

The platform uses WebSockets to deliver real-time match updates, PostgreSQL for persistent storage, and Gemini for AI-powered features.

## 🌐 Live Demo

🚀 **[Launch Krikbuzz Live](https://krikbuzz-liveupdates.duckdns.org)**

🏏 **[Watch Live Match](https://krikbuzz-liveupdates.duckdns.org/match/demo)**

**Public Website:** https://krikbuzz-liveupdates.duckdns.org

The application is deployed on Amazon Lightsail with HTTPS enabled.

> **Note:** All teams and players are fictional. The application uses a built-in cricket match simulator rather than an external cricket API.

---

## ✨ Key Features

### 🏏 Real-Time Cricket Match Centre

- Live scoreboard with continuously updating match statistics
- Ball-by-ball match feed
- Runs, wickets, overs, and innings tracking
- Player and team statistics
- Automatic match simulation
- Responsive cricket dashboard

### ⚡ Real-Time WebSocket Streaming

- Native WebSocket communication
- Live updates delivered to connected fans
- Automatic reconnection support
- Missed-ball replay using sequence numbers
- Ordered delivery without duplicate events
- Optional Redis pub/sub for multi-instance deployments

### 🤖 AI-Powered Commentary

- Gemini-powered cricket commentary
- Match-context-aware commentary generation
- AI-generated explanations grounded in match events
- Automatic fallback to deterministic commentary
- Graceful handling of AI provider errors and quota exhaustion

**AI availability:** Gemini API requests are subject to provider rate limits and quota availability. When the quota is exhausted, the application continues delivering match updates using template commentary.

### 🎯 Over Predictions

- Predict the number of runs in an upcoming over
- Prediction buckets:
  - `0-5`
  - `6-10`
  - `11+`
- Duplicate prediction protection
- Prediction scoring
- Live leaderboard

### 💬 Moderated Fan Chat

- Real-time fan discussions
- Authenticated chat messages
- Local moderation safeguards
- AI-assisted moderation when available
- Rate limiting
- Offensive-message blocking

### 📊 Ask the Match

The assistant answers questions using stored cricket match data.

Example questions:

- Who is the top scorer?
- What is the current score?
- How many wickets have fallen?
- Which team is batting?
- What happened in the previous over?

The assistant is designed to avoid inventing unsupported match statistics.

### 🔐 Authentication and Admin Dashboard

- User registration
- Secure login
- JWT authentication
- bcrypt password hashing
- Role-based access control
- Fan and administrator roles
- Protected simulation controls
- Administrative match management

### 📱 Responsive User Interface

- React-based cricket dashboard
- Tailwind CSS styling
- Mobile-first layout
- Interactive charts
- Responsive navigation
- Progressive Web App support

---

## 🛠 Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Routing | React Router |
| Backend | Node.js 20, Express |
| Authentication | JWT, bcrypt |
| Real-time communication | Native WebSocket (`ws`) |
| Database | PostgreSQL |
| Local database option | PGlite |
| AI | Gemini or OpenAI-compatible providers |
| Multi-instance messaging | Redis pub/sub |
| Containerization | Docker, Docker Compose |
| Production hosting | Amazon Lightsail |
| Reverse proxy | Caddy |
| HTTPS | Automatic TLS certificates |
| Match simulation | Built-in deterministic simulator |
| Testing | Backend tests, frontend tests, WebSocket load tests |

---

## 🌍 Production Deployment

Krikbuzz Live is deployed on Amazon Lightsail.

### Production URLs

**Application:**

https://krikbuzz-liveupdates.duckdns.org

**Live Match:**

https://krikbuzz-liveupdates.duckdns.org/match/demo

**API Health Check:**

https://krikbuzz-liveupdates.duckdns.org/api/health

**WebSocket Endpoint:**

```text
wss://krikbuzz-liveupdates.duckdns.org/ws?matchId=demo
```

### Deployment Architecture

```text
                  Internet
                     |
                     |
          DuckDNS Public Domain
                     |
                     |
                HTTPS / WSS
                     |
                     |
             Amazon Lightsail
                     |
                     |
                  Caddy
              Reverse Proxy
                     |
            +--------+--------+
            |                 |
            |                 |
       React Frontend    Express API
                              |
                    +---------+---------+
                    |                   |
                    |                   |
               WebSocket Hub       PostgreSQL
                    |
                    |
              Match Simulator
                    |
                    |
                AI Services
                    |
                    |
              Gemini Provider
```

### Deployment Components

- Amazon Lightsail virtual server
- Ubuntu Linux
- Docker Compose
- PostgreSQL database
- Express backend
- React frontend
- Caddy reverse proxy
- DuckDNS domain
- HTTPS and secure WebSocket connections

The demo match is continuously generated by the built-in simulator.

---

## ✅ Production Validation

The application has been tested locally and against its public deployment.

### Automated Tests

| Test | Result |
|---|---|
| Backend automated tests | 51 passed |
| Frontend automated tests | 6 passed |
| Production frontend build | Successful |
| Production WebSocket load test | PASS |

### Production WebSocket Load Test

The load test was executed against:

```text
wss://krikbuzz-liveupdates.duckdns.org
```

Command:

```bash
npm run loadtest -- --url wss://krikbuzz-liveupdates.duckdns.org --clients 50 --duration 30 --reconnect 10
```

### Verified Results

| Metric | Result |
|---|---|
| Connected clients | 50 |
| Balls published | 18 |
| Total deliveries | 796 |
| Missing deliveries | 0 |
| Out-of-order deliveries | 0 |
| Duplicate deliveries | 0 |
| Reconnected clients | 10 |
| Latency p50 | 123 ms |
| Latency p95 | 309 ms |
| Latency p99 | 325 ms |
| Maximum latency | 326 ms |
| Fan-out spread p50 | 18 ms |
| Fan-out spread p95 | 68 ms |
| Maximum fan-out spread | 68 ms |

**Final Result:**

```text
PASS: every ball reached every client in order within 1s
```

The test confirmed successful fan-out delivery, reconnection, and ordered event replay under the tested 50-client workload.

### Production API Validation

| Feature | Observed Result | Status |
|---|---|---|
| User signup | Successful, role `fan` | PASS |
| First prediction | Accepted | PASS |
| Duplicate prediction | HTTP 409 | PASS |
| Fan attempting simulation | HTTP 403 | PASS |
| Offensive chat message | HTTP 422 | PASS |
| Normal chat message | Accepted | PASS |
| Ask the Match | Returned stored player statistics | PASS |

The production test used a PowerShell helper that normalized successful responses to HTTP 200. Therefore, exact success status codes were not independently confirmed by that helper.

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- npm
- PostgreSQL (optional for initial development)
- Docker (optional)

### 1. Clone the Repository

```bash
git clone https://github.com/B-YOGESWARI/krikbuzz-live.git

cd krikbuzz-live
```

### 2. Start the Backend

```bash
cd backend

cp ../.env.example .env

npm install

npm run dev
```

For a zero-setup development database, configure:

```env
DATABASE_URL=pglite://./.pglite
```

Alternatively, configure a PostgreSQL connection.

The backend starts at:

```text
http://localhost:4000
```

The demo match starts automatically.

### 3. Start the Frontend

Open another terminal:

```bash
cd frontend

npm install

npm run dev
```

The frontend starts at:

```text
http://localhost:5173
```

Open the frontend URL and create an account.

### 4. Admin Access

Configure the bootstrap administrator using environment variables:

```env
ADMIN_EMAIL=your-admin-email@example.com
ADMIN_PASSWORD=your-secure-password
```

The administrator can access the protected Admin dashboard.

Never commit real passwords or API keys to Git.

---

## 🐳 Docker Setup

From the project root:

```bash
cp .env.example .env
```

Configure the required environment variables:

```env
JWT_SECRET=your-secure-jwt-secret
ADMIN_PASSWORD=your-secure-admin-password
GEMINI_API_KEY=your-gemini-api-key
```

Then start the application:

```bash
docker compose up --build
```

Default development endpoints:

```text
Frontend: http://localhost:8080
Backend:  http://localhost:4000
```

### Multi-Instance Deployment

For two API instances behind a load balancer:

```bash
docker compose -f docker-compose.yml -f docker-compose.scale.yml up --build
```

Load balancer:

```text
http://localhost:8081
```

Redis pub/sub supports event distribution across multiple API instances.

---

## 📡 API Contract

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Application health |
| POST | `/api/auth/signup` | Register user |
| POST | `/api/auth/login` | Authenticate user |
| GET | `/api/matches` | List matches |
| GET | `/api/matches/:id/balls?since=<seq>` | Retrieve ball events |
| WS | `/ws?matchId=<id>&since=<seq>` | Stream live events |
| POST | `/api/matches/:id/predictions` | Submit prediction |
| GET | `/api/matches/:id/leaderboard` | Retrieve leaderboard |
| POST | `/api/matches/:id/chat` | Submit chat message |
| POST | `/api/matches/:id/ask` | Ask match question |
| POST | `/api/matches/:id/simulate` | Admin-only simulation |

### Authentication

Signup request:

```json
{
  "email": "fan@example.com",
  "password": "example-password",
  "name": "Cricket Fan"
}
```

Signup creates a user with the `fan` role.

Authenticated endpoints require:

```text
Authorization: Bearer <token>
```

### WebSocket Connection

Example:

```text
ws://localhost:4000/ws?matchId=demo&since=0
```

Each ball event includes a monotonically increasing sequence number.

Clients can reconnect using the last received sequence number to retrieve missed events.

### Prediction Request

```json
{
  "innings": 1,
  "over": 3,
  "bucket": "6-10"
}
```

Supported buckets:

```text
0-5
6-10
11+
```

The `over` field is zero-based.

The demo simulator increases innings monotonically as matches repeat.

### Chat Moderation

Possible responses include:

- `429`: Rate limit exceeded
- `422`: Message blocked by moderation

### Admin Authorization

The simulation endpoint is restricted to administrators.

- Anonymous users receive HTTP 401.
- Authenticated fans receive HTTP 403.

For complete endpoint documentation, see:

`docs/API.md`

---

## 🧪 Testing

### Backend Tests

```bash
cd backend

npm test
```

### Frontend Tests


npm test
```

### Production Build

```bash
cd frontend

npm run build
```

### WebSocket Load Test

From the backend directory:

```bash
npm run loadtest -- --url wss://krikbuzz-liveupdates.duckdns.org --clients 50 --duration 30 --reconnect 10
```

This test verifies:

- Concurrent WebSocket connections
- Ordered event delivery
- Missing event detection
- Duplicate event detection
- Fan-out latency
- Reconnection behavior

---

## 🧠 AI Architecture and Guardrails

Krikbuzz Live integrates AI services behind application-level safeguards.

### Commentary

Commentary generation receives structured match-event context.

The application uses deterministic fallback commentary when the configured AI provider is unavailable.

### Ask the Match

The assistant uses stored match data to answer cricket-related questions.

Its purpose is to provide grounded responses rather than unsupported statistics.

### Chat Moderation

The moderation pipeline combines local safeguards with optional AI-based checks.

### AI Provider Support

The backend supports:

- Google Gemini
- OpenAI-compatible API providers

Provider availability depends on the configured credentials, model, and API limits.

---

## 📜 Available Scripts

| Directory | Command | Description |
|---|---|---|
| backend | `npm run dev` | Start development API |
| backend | `npm start` | Start backend |
| backend | `npm run migrate` | Apply database migrations |
| backend | `npm run create-admin -- email pass "Name"` | Create or promote administrator |
| backend | `npm test` | Run backend tests |
| backend | `npm run loadtest` | Run WebSocket load test |
| frontend | `npm run dev` | Start frontend |
| frontend | `npm run build` | Create production build |
| frontend | `npm test` | Run frontend tests |

---

## 📁 Project Structure

```text
krikbuzz-live/
|
|-- backend/
|   |-- Express API
|   |-- WebSocket hub
|   |-- Match simulator
|   |-- AI services
|   |-- SQL migrations
|   |-- Automated tests
|
|-- frontend/
|   |-- React application
|   |-- Vite
|   |-- Tailwind CSS
|   |-- PWA support
|
|-- deploy/
|   |-- Nginx configuration
|   |-- Systemd deployment files
|
|-- docs/
|   |-- API.md
|   |-- DATABASE.md
|   |-- ENVIRONMENT.md
|   |-- AI.md
|   |-- TESTING.md
|   |-- DEPLOYMENT.md
|   |-- WALKTHROUGH.md
|   |-- COMPLETION_REPORT.md
|
|-- .github/
|   |-- workflows/
|
|-- docker-compose.yml
|-- docker-compose.scale.yml
|-- README.md
```

---

## 📚 Documentation

| File | Description |
|---|---|
| `ARCHITECTURE.md` | System architecture and event flow |
| `docs/API.md` | API endpoints and WebSocket messages |
| `docs/DATABASE.md` | Database schema and indexes |
| `docs/ENVIRONMENT.md` | Environment variables |
| `docs/AI.md` | AI features and guardrails |
| `docs/TESTING.md` | Automated and load testing |
| `docs/DEPLOYMENT.md` | Deployment instructions |
| `docs/WALKTHROUGH.md` | Technical walkthrough |
| `docs/COMPLETION_REPORT.md` | Requirements completion report |

---

## 📸 Screenshots

Screenshots of the deployed application can be added here.

| Match Centre | Mobile Experience | Ask the Match |
|---|---|---|
| Screenshot pending | Screenshot pending | Screenshot pending |

---

## 🔮 Future Improvements

- Integration with external live cricket data providers
- Advanced cricket analytics
- Personalized match notifications
- Improved AI commentary efficiency
- Horizontal scaling for larger audiences
- Expanded prediction formats
- Additional mobile experience improvements

---

## 🏆 Project Highlights

Krikbuzz Live demonstrates:

1. Full-stack application development
2. Real-time WebSocket communication
3. Ordered event delivery and replay
4. AI integration with fallback mechanisms
5. Role-based authentication and authorization
6. Interactive cricket predictions
7. Moderated community features
8. PostgreSQL-backed persistent data
9. Containerized production deployment
10. Production load testing and validation

---

## 🌐 Try Krikbuzz Live

**Experience the live cricket match centre:**

### 🚀 https://krikbuzz-liveupdates.duckdns.org

Built with React, Node.js, PostgreSQL, WebSockets, and AI.