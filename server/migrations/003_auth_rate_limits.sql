CREATE TABLE auth_rate_limits (
  scope             TEXT NOT NULL,
  subject_hash      CHAR(64) NOT NULL,
  attempts          INTEGER NOT NULL CHECK (attempts > 0),
  window_started_at TIMESTAMPTZ NOT NULL,
  blocked_until     TIMESTAMPTZ,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (scope, subject_hash)
);

CREATE INDEX idx_auth_rate_limits_updated_at ON auth_rate_limits(updated_at);
