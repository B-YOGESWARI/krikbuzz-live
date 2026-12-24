# Database schema (PostgreSQL)

Migrations live in `backend/migrations/*.sql`. They are applied in order by `npm run migrate`, or automatically at boot when `AUTO_MIGRATE=true`, and tracked in `schema_migrations`. A transaction advisory lock stops two instances from migrating at the same time.

```
users 1───* predictions *───1 matches 1───* players
  │                            │  1
  │ 1                          ├───* innings 1───* balls 1───0..1 ai_commentary
  ├───* chat_messages *────────┤
  └───* prediction_scores *────┘
```

| Table | Purpose | Keys and constraints | Indexes |
|---|---|---|---|
| `users` | accounts | PK `id`; `role IN ('fan','admin')`; unique `lower(email)` | `users_email_lower_uq` |
| `matches` | match config + live engine state | PK `id` (slug, regex-checked); `last_seq >= 0`; `ball_interval_ms` 200-3000; `state JSONB` (includes the RNG) | - |
| `players` | squads per match | FK `match_id`; unique `(match_id, team, name)` and `(match_id, team, batting_order)` | - |
| `innings` | running totals and summary per innings | FK `match_id`; unique `(match_id, innings_no)`; `wickets` 0-10 | `(match_id, cycle)` |
| `balls` | every delivery (source of truth) | FK `match_id`; FK `(match_id, innings)` → innings; **unique `(match_id, seq)`**; checks on runs and ball number; `payload JSONB` = exact message sent to clients | `(match_id, innings, over_no)`, `(match_id, cycle)` |
| `ai_commentary` | one line per ball (`source` ai or template) | FK `(match_id, seq)` → balls; unique `(match_id, seq)` | - |
| `predictions` | one per fan per over | FKs; **unique `(match_id, user_id, innings, over_no)`**; `bucket IN ('0-5','6-10','11+')`; `status IN ('open','scored','void')` | `(match_id, innings, over_no, status)`, `(user_id, match_id, created_at)` |
| `prediction_scores` | leaderboard aggregate | PK `(match_id, user_id)` | `(match_id, points DESC, correct DESC)` |
| `chat_messages` | persisted chat | FKs; text length 1-280 | `(match_id, id DESC)` |

Notes
- `over` is a reserved word in PostgreSQL, so the column is called `over_no`. The API field is still `over`.
- Seq allocation: `SELECT … FOR UPDATE` on the match row, then `last_seq + 1`, inside the same transaction as the insert. The unique constraint is the final safety net.
- Overs and run rate are derived from `is_legal` balls only.
- Integer `SERIAL` ids are used throughout. At one ball every 2 s the demo produces about 43k balls per day, far inside `INTEGER` range.
