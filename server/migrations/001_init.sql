CREATE TABLE cities (
  id       SERIAL PRIMARY KEY,
  name_ru  TEXT NOT NULL UNIQUE,
  name_en  TEXT NOT NULL UNIQUE
);

CREATE TABLE interests (
  id       SERIAL PRIMARY KEY,
  name_ru  TEXT NOT NULL UNIQUE,
  name_en  TEXT NOT NULL UNIQUE
);

CREATE TABLE users (
  id             SERIAL PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  name           TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  birth_date     DATE NOT NULL,
  phone          TEXT,
  city_id        INTEGER REFERENCES cities(id) ON DELETE SET NULL,
  gender         TEXT CHECK (gender IN ('male','female','other')),
  about          TEXT,
  looking_for    TEXT,
  photo_url      TEXT,
  is_hidden      BOOLEAN NOT NULL DEFAULT FALSE,
  last_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (birth_date <= CURRENT_DATE - INTERVAL '18 years'),
  CHECK (birth_date >= CURRENT_DATE - INTERVAL '100 years')
);
CREATE INDEX idx_users_last_seen ON users(last_seen_at);
CREATE INDEX idx_users_city ON users(city_id) WHERE is_hidden = FALSE;

CREATE TABLE user_interests (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest_id INTEGER NOT NULL REFERENCES interests(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, interest_id)
);

CREATE TABLE likes (
  id            SERIAL PRIMARY KEY,
  from_user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_like       BOOLEAN NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (from_user_id, to_user_id),
  CHECK (from_user_id <> to_user_id)
);
CREATE INDEX idx_likes_to_user_like ON likes(to_user_id) WHERE is_like = TRUE;

CREATE TABLE matches (
  id          SERIAL PRIMARY KEY,
  user_a_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_a_id, user_b_id),
  CHECK (user_a_id < user_b_id)
);

CREATE TABLE messages (
  id          SERIAL PRIMARY KEY,
  match_id    INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  sender_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body        TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  is_system   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_messages_match_created ON messages(match_id, created_at);

CREATE TABLE blocks (
  blocker_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_users_touch BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
