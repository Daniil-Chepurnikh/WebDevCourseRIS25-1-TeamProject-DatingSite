ALTER TABLE matches
  ADD COLUMN user_a_seen_at TIMESTAMPTZ,
  ADD COLUMN user_b_seen_at TIMESTAMPTZ;
