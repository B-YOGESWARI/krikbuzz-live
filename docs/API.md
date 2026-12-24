# API reference

Base URL: `http://localhost:4000` (dev). JSON in and out. Authenticated endpoints need `Authorization: Bearer <token>`.

Errors always look like `{ "error": { "code": "SOME_CODE", "message": "...", "details": {...}? } }`.

## Health
`GET /api/health` → `200 {"status":"ok"}`

## Auth
| | |
|---|---|
| `POST /api/auth/signup` | body `{email, password(8-128), name(1-50)}` → `201 {token, user}`. A `role` in the body is ignored: signups are always `fan`. `409 EMAIL_TAKEN`, `400 BAD_REQUEST` |
| `POST /api/auth/login` | body `{email, password}` → `200 {token, user}`; `401 UNAUTHORIZED` (same message for unknown email and wrong password) |
| `GET /api/auth/me` | → `{user}` (role is reloaded from the DB on every request) |

`user = { id, email, name, role: "fan"|"admin", createdAt }`. The token is HS256 JWT, 7 days by default.

## Matches
| | |
|---|---|
| `GET /api/matches` | `{matches: [Match]}` |
| `GET /api/matches/:id` | `{match: Match & {lastBall, players}}` |
| `GET /api/matches/:id/balls?since=<seq>[&limit=n]` | `{balls: [Ball]}`: every ball with `seq > since`, ascending. `since` defaults to 0. `400` for invalid since, `404` unknown match |
| `GET /api/matches/:id/scorecard[?cycle=n]` | full batting/bowling/FoW/per-over card computed from stored balls |
| `GET /api/matches/:id/summaries` | latest AI/template innings summaries (headline + 3 highlights) |

`Match` includes `id, title, teamA, teamB, venue, status, simEnabled, oversPerInnings, ballIntervalMs, lastSeq, cycle, current{innings, inningsOfCycle, battingTeam, runs, wickets, overs, runRate, target}, firstInnings, lastResult, nextPrediction{innings, over}|null`.

### Ball object (REST and WebSocket share the same shape)
```json
{
  "type": "ball", "matchId": "demo", "seq": 812, "ts": 1766551234567,
  "cycle": 9, "innings": 17, "inningsOfCycle": 1, "over": 3, "ballInOver": 4, "label": "3.4",
  "battingTeam": "Hyderabad Hawks", "bowlingTeam": "Mumbai Mavericks",
  "batter": "Sai Teja", "nonStriker": "Abhinav Rao", "bowler": "Pranav Nair",
  "runsBat": 4, "extras": 0, "extraType": null, "totalRuns": 4,
  "isLegal": true, "isWicket": false, "wicketKind": null, "playerOut": null, "isBoundary": true,
  "score": { "runs": 38, "wickets": 1, "legalBalls": 22, "overs": "3.4", "runRate": 10.36, "extras": 2,
             "fours": 4, "sixes": 1, "target": null, "requiredRuns": null, "ballsRemaining": 8, "requiredRunRate": null,
             "batters": [{"name":"Sai Teja","runs":21,"balls":12,"fours":2,"sixes":1,"strikeRate":175,"onStrike":true}],
             "bowler": {"name":"Pranav Nair","overs":"0.4","runs":9,"wickets":0,"economy":13.5} },
  "inningsEnded": false, "matchResult": null,
  "next": { "innings": 17, "over": 4 },
  "commentary": "Pranav Nair to Sai Teja, FOUR! Races away to the rope.",
  "aiCommentary": null
}
```
- `extraType`: `wide` | `noball` (not legal) · `bye` | `legbye` (legal). Overs and run rate count **legal balls only**.
- `innings` increases forever for a match id (the demo loops). `cycle` is the match number within the loop, and `inningsOfCycle` is 1 or 2.
- `over` is 0-based. `next` is the over currently open for predictions (null during the last over of an innings).
- `ts` (server publish time, ms) is set on live messages only.

## Predictions and leaderboard
| | |
|---|---|
| `POST /api/matches/:id/predictions` (auth) | body `{innings, over, bucket}` with bucket `"0-5"`, `"6-10"` or `"11+"` → `201 {prediction}` |
| | `409 ALREADY_PREDICTED` (one per fan per over), `409 PREDICTION_LOCKED` (over has started or isn't in the current innings; `details.next` gives the open over), `400` invalid input |
| `GET /api/matches/:id/predictions/me` (auth) | `{predictions:[{innings, over, bucket, status: open|scored|void, actualRuns, points}]}` |
| `GET /api/matches/:id/leaderboard` | `{leaderboard:[{rank, userId, name, points, correct, near, scoredPredictions}]}` |

Scoring after the over: 10 points for the right bucket, 3 for the adjacent bucket, 0 otherwise. Over runs = all runs including extras.

## Chat
| | |
|---|---|
| `POST /api/matches/:id/chat` (auth) | `{text}` (1-280 chars) → `201 {message}`. `429 RATE_LIMITED` (5 per 10 s per user per match, `Retry-After` header), `422 MESSAGE_BLOCKED` (moderation; `details.reason`) |
| `GET /api/matches/:id/chat?limit=50` | `{messages:[{id, userId, name, text, createdAt}]}` oldest first |

## Ask the match
`POST /api/matches/:id/ask` `{question}` → `200 {"answer": "...", "source": "data"|"ai"|"refusal", "grounded": true}`. Auth is optional. Rate limited to 30 per minute per user or IP.

## Admin
| | |
|---|---|
| `POST /api/matches/:id/simulate` (admin) | body `{action?: "start"|"stop"|"step"|"create", count?, oversPerInnings?, ballIntervalMs?, teamA?, teamB?, seed?, title?}`. The default action is `start` (creates the match if needed). `step` bowls `count` balls synchronously and returns them. The `demo` match cannot be stopped (`409`). `401` without a token, `403` for fans |
| `GET /api/admin/stats` (admin) | instance, sockets per room, delivered/replayed/dropped counters, simulator loops, LLM status |

## WebSocket `/ws?matchId=<id>&since=<seq>`
Server → client messages:

| type | payload |
|---|---|
| `hello` | `{matchId, since, serverTime}` |
| `ball` | Ball object above. **Strictly increasing `seq`**, never duplicated |
| `replay_complete` | `{lastSeq}`: all missed balls have been sent; live from here |
| `commentary` | `{ballSeq, text, source:"ai"}`: AI line for a ball (arrives after the ball) |
| `over_complete` | `{innings, over, runs, bucket, scoredPredictions}` |
| `leaderboard` | `{leaderboard:[...]}` top 20 |
| `chat` | `{message}` |
| `innings_end` | `{innings, runs, wickets, overs, result}` |
| `innings_summary` | `{summary:{headline, highlights[3], source}}` |
| `pong` | reply to a client `{"type":"ping"}` |

Close codes: `4400` invalid params, `4404` unknown match, `1013` replay overflow (reconnect), `1001` server shutdown. Omitting `since` means live-only from the current seq.
