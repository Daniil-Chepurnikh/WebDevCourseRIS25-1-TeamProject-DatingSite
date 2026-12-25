-- Общие жалобы пользователей (SEC-08).
CREATE TABLE reports (
  id           SERIAL PRIMARY KEY,
  reporter_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  context      TEXT NOT NULL DEFAULT 'profile'
                 CHECK (context IN ('profile', 'chat', 'blind_date', 'cupid')),
  reason       TEXT NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 500),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (reporter_id <> reported_id)
);
CREATE INDEX idx_reports_reported ON reports(reported_id, created_at DESC);
CREATE INDEX idx_reports_reporter ON reports(reporter_id, created_at DESC);

-- Очередь «Свидания вслепую» хранится в PostgreSQL (OPS-01).
CREATE TABLE blind_date_queue (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_blind_date_queue_created ON blind_date_queue(created_at, user_id);

-- Повторное свидание той же пары создаёт новую запись и не затирает историю (DATA-01).
ALTER TABLE blind_dates DROP CONSTRAINT blind_dates_user_a_id_user_b_id_key;
CREATE UNIQUE INDEX idx_blind_dates_active_pair
  ON blind_dates (user_a_id, user_b_id) WHERE status = 'active';
