-- Krikbuzz Live schema v1
-- NOTE: "over" is a reserved word in PostgreSQL, so the column is called over_no.

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 50),
  role          TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email));

CREATE TABLE matches (
  id                TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  title             TEXT NOT NULL,
  team_a            TEXT NOT NULL,
  team_b            TEXT NOT NULL,
  venue             TEXT,
  overs_per_innings INTEGER NOT NULL DEFAULT 5 CHECK (overs_per_innings BETWEEN 1 AND 50),
  status            TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('scheduled', 'live', 'paused', 'completed')),
  sim_enabled       BOOLEAN NOT NULL DEFAULT TRUE,
  loop              BOOLEAN NOT NULL DEFAULT TRUE,
  ball_interval_ms  INTEGER NOT NULL DEFAULT 2000 CHECK (ball_interval_ms BETWEEN 200 AND 3000),
  last_seq          INTEGER NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  state             JSONB NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE players (
  id            SERIAL PRIMARY KEY,
  match_id      TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  team          TEXT NOT NULL,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'batter',
  batting_order INTEGER NOT NULL CHECK (batting_order BETWEEN 1 AND 11),
  UNIQUE (match_id, team, name),
  UNIQUE (match_id, team, batting_order)
);

CREATE TABLE innings (
  id               SERIAL PRIMARY KEY,
  match_id         TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  innings_no       INTEGER NOT NULL CHECK (innings_no > 0),
  cycle            INTEGER NOT NULL CHECK (cycle > 0),
  innings_of_cycle INTEGER NOT NULL CHECK (innings_of_cycle IN (1, 2)),
  batting_team     TEXT NOT NULL,
  bowling_team     TEXT NOT NULL,
  target           INTEGER,
  runs             INTEGER NOT NULL DEFAULT 0,
  wickets          INTEGER NOT NULL DEFAULT 0 CHECK (wickets BETWEEN 0 AND 10),
  legal_balls      INTEGER NOT NULL DEFAULT 0,
  extras           INTEGER NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'completed')),
  summary          JSONB,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at         TIMESTAMPTZ,
  UNIQUE (match_id, innings_no)
);
CREATE INDEX innings_match_cycle_idx ON innings (match_id, cycle);

CREATE TABLE balls (
  id                SERIAL PRIMARY KEY,
  match_id          TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  seq               INTEGER NOT NULL CHECK (seq > 0),
  cycle             INTEGER NOT NULL,
  innings           INTEGER NOT NULL,
  over_no           INTEGER NOT NULL CHECK (over_no >= 0),
  ball_in_over      INTEGER NOT NULL CHECK (ball_in_over BETWEEN 1 AND 6),
  batting_team      TEXT NOT NULL,
  bowling_team      TEXT NOT NULL,
  batter            TEXT NOT NULL,
  non_striker       TEXT NOT NULL,
  bowler            TEXT NOT NULL,
  runs_bat          INTEGER NOT NULL DEFAULT 0 CHECK (runs_bat BETWEEN 0 AND 6),
  extras            INTEGER NOT NULL DEFAULT 0 CHECK (extras >= 0),
  extra_type        TEXT CHECK (extra_type IN ('wide', 'noball', 'bye', 'legbye')),
  is_legal          BOOLEAN NOT NULL,
  is_wicket         BOOLEAN NOT NULL DEFAULT FALSE,
  wicket_kind       TEXT,
  player_out        TEXT,
  score_runs        INTEGER NOT NULL,
  score_wickets     INTEGER NOT NULL,
  score_legal_balls INTEGER NOT NULL,
  payload           JSONB NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT balls_match_seq_uq UNIQUE (match_id, seq),
  CONSTRAINT balls_innings_fk FOREIGN KEY (match_id, innings) REFERENCES innings (match_id, innings_no)
);
CREATE INDEX balls_match_innings_over_idx ON balls (match_id, innings, over_no);
CREATE INDEX balls_match_cycle_idx ON balls (match_id, cycle);

CREATE TABLE ai_commentary (
  id         SERIAL PRIMARY KEY,
  match_id   TEXT NOT NULL,
  seq        INTEGER NOT NULL,
  text       TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 300),
  source     TEXT NOT NULL CHECK (source IN ('ai', 'template')),
  model      TEXT,
  latency_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ai_commentary_ball_uq UNIQUE (match_id, seq),
  CONSTRAINT ai_commentary_ball_fk FOREIGN KEY (match_id, seq) REFERENCES balls (match_id, seq) ON DELETE CASCADE
);

CREATE TABLE predictions (
  id          SERIAL PRIMARY KEY,
  match_id    TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  innings     INTEGER NOT NULL CHECK (innings > 0),
  over_no     INTEGER NOT NULL CHECK (over_no >= 0),
  bucket      TEXT NOT NULL CHECK (bucket IN ('0-5', '6-10', '11+')),
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'scored', 'void')),
  actual_runs INTEGER,
  points      INTEGER,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  scored_at   TIMESTAMPTZ,
  CONSTRAINT predictions_one_per_over_uq UNIQUE (match_id, user_id, innings, over_no)
);
CREATE INDEX predictions_over_status_idx ON predictions (match_id, innings, over_no, status);
CREATE INDEX predictions_user_idx ON predictions (user_id, match_id, created_at DESC);

CREATE TABLE prediction_scores (
  match_id   TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  points     INTEGER NOT NULL DEFAULT 0,
  correct    INTEGER NOT NULL DEFAULT 0,
  near       INTEGER NOT NULL DEFAULT 0,
  scored     INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (match_id, user_id)
);
CREATE INDEX prediction_scores_rank_idx ON prediction_scores (match_id, points DESC, correct DESC);

CREATE TABLE chat_messages (
  id         SERIAL PRIMARY KEY,
  match_id   TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text       TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 280),
  moderation TEXT NOT NULL DEFAULT 'local' CHECK (moderation IN ('local', 'ai')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_match_idx ON chat_messages (match_id, id DESC);
