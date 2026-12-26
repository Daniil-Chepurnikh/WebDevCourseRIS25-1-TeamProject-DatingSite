ALTER TABLE users
ADD COLUMN goal TEXT CHECK (goal IN ('relationships', 'friends', 'interests'));

ALTER TABLE users
ALTER COLUMN looking_for SET DEFAULT 'all';

UPDATE users
SET
  looking_for = CASE lower(trim(looking_for))
    WHEN 'всех' THEN 'all'
    WHEN 'все' THEN 'all'
    WHEN 'женщин' THEN 'women'
    WHEN 'мужчин' THEN 'men'
    ELSE looking_for
  END
WHERE looking_for IS NOT NULL;
