CREATE TABLE user_photos (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data       BYTEA NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 2097152),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
