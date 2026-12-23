ALTER TABLE users
  ADD COLUMN is_demo BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE blind_dates (
  id             SERIAL PRIMARY KEY,
  user_a_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status         TEXT NOT NULL DEFAULT 'active'
                   CHECK (status IN ('active', 'revealed', 'closed', 'reported')),
  a_rating       TEXT CHECK (a_rating IN ('like', 'end')),
  b_rating       TEXT CHECK (b_rating IN ('like', 'end')),
  reporter_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  report_reason  TEXT,
  match_id       INTEGER REFERENCES matches(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_a_id, user_b_id),
  CHECK (user_a_id < user_b_id)
);
CREATE INDEX idx_blind_dates_a ON blind_dates(user_a_id, id DESC);
CREATE INDEX idx_blind_dates_b ON blind_dates(user_b_id, id DESC);
CREATE TRIGGER trg_blind_dates_touch BEFORE UPDATE ON blind_dates
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TABLE blind_messages (
  id             SERIAL PRIMARY KEY,
  blind_date_id  INTEGER NOT NULL REFERENCES blind_dates(id) ON DELETE CASCADE,
  sender_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body           TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  is_system      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_blind_messages_date ON blind_messages(blind_date_id, created_at, id);
