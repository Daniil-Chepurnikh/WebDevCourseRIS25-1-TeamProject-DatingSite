ALTER TABLE matches
ADD COLUMN user_a_read_id INTEGER NOT NULL DEFAULT 0,
ADD COLUMN user_b_read_id INTEGER NOT NULL DEFAULT 0;

UPDATE matches m
SET
  user_a_read_id = coalesce((
    SELECT max(id) FROM messages
    WHERE match_id = m.id
  ), 0),
  user_b_read_id = coalesce((
    SELECT max(id) FROM messages
    WHERE match_id = m.id
  ), 0);
