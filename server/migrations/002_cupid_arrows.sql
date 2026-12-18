ALTER TABLE users
  ADD COLUMN accept_cupid_arrows BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE cupid_arrows (
  id            SERIAL PRIMARY KEY,
  from_user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id      INTEGER REFERENCES matches(id) ON DELETE SET NULL,
  body          TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 200),
  status        TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at  TIMESTAMPTZ,
  CHECK (from_user_id <> to_user_id)
);

CREATE UNIQUE INDEX idx_cupid_pending_pair
  ON cupid_arrows (from_user_id, to_user_id) WHERE status = 'pending';
CREATE INDEX idx_cupid_incoming ON cupid_arrows (to_user_id, status, created_at DESC);
CREATE INDEX idx_cupid_sent_month ON cupid_arrows (from_user_id, created_at);
