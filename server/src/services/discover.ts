import { pool } from '../db/pool.js';
import { AppError } from '../errors.js';
import { discoverCursorSchema, type DiscoverQuery } from '../validation/schemas.js';
import { zodiacForBirthDate } from '../zodiac.js';

export interface DiscoverArrow {
  id: number;
  body: string;
  from_name: string;
  created_at: string;
}

export interface DiscoverItem {
  id: number;
  name: string;
  age: number;
  gender: string | null;
  goal: string | null;
  about: string | null;
  quote: string | null;
  zodiac: string | null;
  photo_url: string | null;
  online: boolean;
  accepts_cupid_arrows: boolean;
  interests: string[];
  city: { id: number; name_ru: string; name_en: string } | null;
  shared_interests_count: number;
  incoming_arrow: DiscoverArrow | null;
}

interface DiscoverRow {
  id: number;
  name: string;
  birth_date: string;
  age: number;
  gender: string | null;
  goal: string | null;
  city_rank: number;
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
  has_arrow: boolean;
  arrow_id: number | null;
  arrow_body: string | null;
  arrow_from_name: string | null;
  arrow_created_at: Date | null;
}

export interface DiscoverPage {
  items: DiscoverItem[];
  next_cursor: string | null;
}

function decodeCursor(value: string | undefined) {
  if (value === undefined) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    const result = discoverCursorSchema.safeParse(parsed);
    if (result.success) return result.data;
  } catch {
    // Invalid cursors are reported as validation errors below.
  }
  throw new AppError(422, 'VALIDATION', 'Некорректный курсор выдачи');
}

function appendParameter(params: unknown[], value: unknown): string {
  params.push(value);
  return `$${params.length}`;
}

export async function discover(userId: number, query: DiscoverQuery): Promise<DiscoverPage> {
  const params: unknown[] = [userId];
  const baseFilters = ['u.id <> viewer.id', 'u.is_hidden = FALSE'];
  const matchFilters: string[] = [];
  const currentUser = await pool.query<{ gender: string | null; looking_for: string | null }>(
    'SELECT gender, looking_for FROM users WHERE id = $1',
    [userId],
  );
  const viewer = currentUser.rows[0];
  if (!viewer) throw new AppError(404, 'NOT_FOUND', 'Пользователь не найден');

  const preference = viewer.looking_for?.trim().toLowerCase();
  if (preference === 'women' || preference === 'женщин' || preference === 'female') {
    matchFilters.push(`u.gender = ${appendParameter(params, 'female')}`);
  } else if (preference === 'men' || preference === 'мужчин' || preference === 'male') {
    matchFilters.push(`u.gender = ${appendParameter(params, 'male')}`);
  }
  if (query.gender !== undefined) {
    matchFilters.push(`u.gender = ${appendParameter(params, query.gender)}`);
  }
  if (viewer.gender !== null) {
    const viewerGender = appendParameter(params, viewer.gender);
    matchFilters.push(`(
      u.looking_for IS NULL
      OR lower(trim(u.looking_for)) NOT IN ('women', 'женщин', 'female', 'men', 'мужчин', 'male')
      OR (lower(trim(u.looking_for)) IN ('women', 'женщин', 'female') AND ${viewerGender} = 'female')
      OR (lower(trim(u.looking_for)) IN ('men', 'мужчин', 'male') AND ${viewerGender} = 'male')
    )`);
  }

  if (!query.any_age) {
    const minAge = appendParameter(params, query.min_age);
    const maxAge = appendParameter(params, query.max_age);
    matchFilters.push(
      `EXTRACT(YEAR FROM age(CURRENT_DATE, u.birth_date))::int BETWEEN ${minAge} AND ${maxAge}`,
    );
  }
  if (query.city_id !== undefined) {
    matchFilters.push(`u.city_id = ${appendParameter(params, query.city_id)}`);
  }
  if (query.interest_id !== undefined) {
    const interestId = appendParameter(params, query.interest_id);
    matchFilters.push(
      `EXISTS (
        SELECT 1 FROM user_interests candidate_interest
        WHERE candidate_interest.user_id = u.id AND candidate_interest.interest_id = ${interestId}
      )`,
    );
  }
  if (query.goal !== undefined) {
    matchFilters.push(`u.goal = ${appendParameter(params, query.goal)}`);
  }
  const matchCondition =
    matchFilters.length > 0 ? `(${matchFilters.join('\n           AND ')})` : 'TRUE';

  const cursor = decodeCursor(query.cursor);
  const cursorFilter = cursor
    ? `WHERE has_arrow < ${appendParameter(params, cursor.has_arrow)}
       OR (
         has_arrow = ${appendParameter(params, cursor.has_arrow)}
         AND (
           city_rank > ${appendParameter(params, cursor.city_rank)}
           OR (
             city_rank = ${appendParameter(params, cursor.city_rank)}
             AND (
               shared_interests_count < ${appendParameter(params, cursor.shared_interests_count)}
               OR (
                 shared_interests_count = ${appendParameter(params, cursor.shared_interests_count)}
                 AND id > ${appendParameter(params, cursor.id)}
               )
             )
           )
         )
       )`
    : '';
  const limit = appendParameter(params, query.limit + 1);
  const { rows } = await pool.query<DiscoverRow>(
    `WITH candidates AS (
       SELECT u.id, u.name, to_char(u.birth_date, 'YYYY-MM-DD') AS birth_date,
              EXTRACT(YEAR FROM age(CURRENT_DATE, u.birth_date))::int AS age,
              u.gender, u.goal, u.about, u.quote, u.photo_url,
              u.accept_cupid_arrows AS accepts_cupid_arrows,
              (u.last_seen_at > now() - interval '2 minutes') AS online,
              c.id AS city_id, c.name_ru AS city_name_ru, c.name_en AS city_name_en,
              COALESCE(array_agg(DISTINCT i.name_ru) FILTER (WHERE i.id IS NOT NULL), '{}') AS interests,
              count(DISTINCT shared.interest_id)::int AS shared_interests_count,
              CASE
                WHEN u.city_id = viewer.city_id AND u.city_id IS NOT NULL THEN 0
                WHEN u.city_id IS NULL THEN 2
                ELSE 1
              END AS city_rank,
              (arrow.id IS NOT NULL) AS has_arrow,
              arrow.id AS arrow_id,
              arrow.body AS arrow_body,
              u.name AS arrow_from_name,
              arrow.created_at AS arrow_created_at
       FROM users u
       JOIN users viewer ON viewer.id = $1
       LEFT JOIN cities c ON c.id = u.city_id
       LEFT JOIN LATERAL (
         SELECT ca.id, ca.body, ca.created_at
         FROM cupid_arrows ca
         WHERE ca.to_user_id = $1 AND ca.from_user_id = u.id AND ca.status = 'pending'
         ORDER BY ca.created_at DESC, ca.id DESC
         LIMIT 1
       ) arrow ON TRUE
       LEFT JOIN user_interests ui ON ui.user_id = u.id
       LEFT JOIN interests i ON i.id = ui.interest_id
       LEFT JOIN user_interests shared
         ON shared.user_id = u.id
        AND shared.interest_id IN (SELECT interest_id FROM user_interests WHERE user_id = $1)
       WHERE ${baseFilters.join('\n         AND ')}
         AND (arrow.id IS NOT NULL OR ${matchCondition})
         AND NOT EXISTS (
           SELECT 1 FROM matches m
           WHERE (m.user_a_id = $1 AND m.user_b_id = u.id)
              OR (m.user_a_id = u.id AND m.user_b_id = $1)
         )
         AND (
           arrow.id IS NOT NULL
           OR (
             NOT EXISTS (SELECT 1 FROM likes l WHERE l.from_user_id = $1 AND l.to_user_id = u.id)
             AND NOT EXISTS (SELECT 1 FROM cupid_arrows ca WHERE ca.from_user_id = $1 AND ca.to_user_id = u.id)
           )
         )
         AND NOT EXISTS (
           SELECT 1 FROM blocks b
           WHERE (b.blocker_id = $1 AND b.blocked_id = u.id)
              OR (b.blocker_id = u.id AND b.blocked_id = $1)
         )
       GROUP BY u.id, c.id, viewer.city_id, arrow.id, arrow.body, arrow.created_at
     )
     SELECT * FROM candidates
     ${cursorFilter}
     ORDER BY has_arrow DESC, city_rank ASC, shared_interests_count DESC, id ASC
     LIMIT ${limit}`,
    params,
  );

  const hasMore = rows.length > query.limit;
  const items = rows.slice(0, query.limit);
  const lastItem = items.at(-1);
  return {
    items: items.map((row) => ({
      id: row.id,
      name: row.name,
      age: row.age,
      gender: row.gender,
      goal: row.goal,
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
      incoming_arrow:
        row.arrow_id !== null &&
        row.arrow_body !== null &&
        row.arrow_from_name !== null &&
        row.arrow_created_at !== null
          ? {
              id: row.arrow_id,
              body: row.arrow_body,
              from_name: row.arrow_from_name,
              created_at: row.arrow_created_at.toISOString(),
            }
          : null,
    })),
    next_cursor:
      hasMore && lastItem
        ? Buffer.from(
            JSON.stringify({
              has_arrow: lastItem.has_arrow,
              city_rank: lastItem.city_rank,
              shared_interests_count: lastItem.shared_interests_count,
              id: lastItem.id,
            }),
          ).toString('base64url')
        : null,
  };
}
