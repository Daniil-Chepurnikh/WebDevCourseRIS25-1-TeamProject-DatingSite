import { pool } from '../db/pool.js';
import type { DiscoverQuery } from '../validation/schemas.js';
import { zodiacForBirthDate } from '../zodiac.js';

export interface DiscoverItem {
  id: number;
  name: string;
  birth_date: string;
  gender: string | null;
  looking_for: string | null;
  about: string | null;
  quote: string | null;
  zodiac: string | null;
  photo_url: string | null;
  online: boolean;
  accepts_cupid_arrows: boolean;
  interests: string[];
  city: { id: number; name_ru: string; name_en: string } | null;
  shared_interests_count: number;
}

interface DiscoverRow {
  id: number;
  name: string;
  birth_date: string;
  gender: string | null;
  looking_for: string | null;
  about: string | null;
  quote: string | null;
  photo_url: string | null;
  online: boolean;
  accepts_cupid_arrows: boolean;
  interests: string[];
  city_id: number | null;
  city_name_ru: string | null;
  city_name_en: string | null;
  shared_interests_count: number;
}

export interface DiscoverPage {
  items: DiscoverItem[];
  next_cursor: number | null;
}

export async function discover(userId: number, query: DiscoverQuery): Promise<DiscoverPage> {
  const params: unknown[] = [userId];
  let cityFilter = '';
  if (query.city_id !== undefined) {
    params.push(query.city_id);
    cityFilter = `AND u.city_id = $${params.length}`;
  }
  params.push(query.limit + 1, query.cursor);
  const limitParam = params.length - 1;
  const offsetParam = params.length;

  const { rows } = await pool.query<DiscoverRow>(
    `SELECT u.id, u.name, to_char(u.birth_date, 'YYYY-MM-DD') AS birth_date,
            u.gender, u.looking_for, u.about, u.quote, u.photo_url,
            u.accept_cupid_arrows AS accepts_cupid_arrows,
            (u.last_seen_at > now() - interval '2 minutes') AS online,
            c.id AS city_id, c.name_ru AS city_name_ru, c.name_en AS city_name_en,
            COALESCE(array_agg(DISTINCT i.name_ru) FILTER (WHERE i.id IS NOT NULL), '{}') AS interests,
            count(DISTINCT shared.interest_id)::int AS shared_interests_count
     FROM users u
     LEFT JOIN cities c ON c.id = u.city_id
     LEFT JOIN user_interests ui ON ui.user_id = u.id
     LEFT JOIN interests i ON i.id = ui.interest_id
     LEFT JOIN user_interests shared
       ON shared.user_id = u.id
      AND shared.interest_id IN (SELECT interest_id FROM user_interests WHERE user_id = $1)
     WHERE u.id <> $1
       AND u.is_hidden = FALSE
       AND NOT EXISTS (SELECT 1 FROM likes l WHERE l.from_user_id = $1 AND l.to_user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM cupid_arrows ca WHERE ca.from_user_id = $1 AND ca.to_user_id = u.id)
       AND NOT EXISTS (
         SELECT 1 FROM blocks b
         WHERE (b.blocker_id = $1 AND b.blocked_id = u.id)
            OR (b.blocker_id = u.id AND b.blocked_id = $1)
       )
       ${cityFilter}
     GROUP BY u.id, c.id
     ORDER BY (u.city_id = (SELECT city_id FROM users WHERE id = $1)) DESC NULLS LAST,
              shared_interests_count DESC,
              u.id ASC
     LIMIT $${limitParam} OFFSET $${offsetParam}`,
    params,
  );

  const hasMore = rows.length > query.limit;
  return {
    items: rows.slice(0, query.limit).map((row) => ({
      id: row.id,
      name: row.name,
      birth_date: row.birth_date,
      gender: row.gender,
      looking_for: row.looking_for,
      about: row.about,
      quote: row.quote,
      zodiac: zodiacForBirthDate(row.birth_date),
      photo_url: row.photo_url,
      online: row.online,
      accepts_cupid_arrows: row.accepts_cupid_arrows,
      interests: row.interests,
      city:
        row.city_id !== null && row.city_name_ru !== null && row.city_name_en !== null
          ? { id: row.city_id, name_ru: row.city_name_ru, name_en: row.city_name_en }
          : null,
      shared_interests_count: row.shared_interests_count,
    })),
    next_cursor: hasMore ? query.cursor + query.limit : null,
  };
}
