import type { PoolClient } from 'pg';
import { pool } from '../db/pool.js';
import { withTx } from '../db/withTx.js';
import { AppError } from '../errors.js';
import type { UpdateMeInput } from '../validation/schemas.js';
import { zodiacForBirthDate } from '../zodiac.js';

interface MeRow {
  id: number;
  email: string;
  name: string;
  birth_date: string;
  phone: string | null;
  gender: string | null;
  goal: string | null;
  about: string | null;
  quote: string | null;
  looking_for: string | null;
  photo_url: string | null;
  is_hidden: boolean;
  accept_cupid_arrows: boolean;
  last_seen_at: Date;
  created_at: Date;
  city_id: number | null;
  city_name_ru: string | null;
  city_name_en: string | null;
}

export interface MeProfile {
  id: number;
  email: string;
  name: string;
  birth_date: string;
  phone: string | null;
  gender: string | null;
  goal: string | null;
  about: string | null;
  quote: string | null;
  zodiac: string | null;
  looking_for: string | null;
  photo_url: string | null;
  is_hidden: boolean;
  accept_cupid_arrows: boolean;
  last_seen_at: string;
  created_at: string;
  city: { id: number; name_ru: string; name_en: string } | null;
  interests: Array<{ id: number; name_ru: string; name_en: string }>;
}

export async function getMe(userId: number): Promise<MeProfile> {
  const { rows } = await pool.query<MeRow>(
    `SELECT u.id, u.email, u.name, to_char(u.birth_date, 'YYYY-MM-DD') AS birth_date,
            u.phone, u.gender, u.goal, u.about, u.quote, u.looking_for, u.photo_url, u.is_hidden,
            u.accept_cupid_arrows, u.last_seen_at, u.created_at,
            c.id AS city_id, c.name_ru AS city_name_ru, c.name_en AS city_name_en
     FROM users u
     LEFT JOIN cities c ON c.id = u.city_id
     WHERE u.id = $1`,
    [userId],
  );
  const row = rows[0];
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Пользователь не найден');

  const interests = await pool.query<{ id: number; name_ru: string; name_en: string }>(
    `SELECT i.id, i.name_ru, i.name_en
     FROM user_interests ui
     JOIN interests i ON i.id = ui.interest_id
     WHERE ui.user_id = $1
     ORDER BY i.id`,
    [userId],
  );

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    birth_date: row.birth_date,
    phone: row.phone,
    gender: row.gender,
    goal: row.goal,
    about: row.about,
    quote: row.quote,
    zodiac: zodiacForBirthDate(row.birth_date),
    looking_for: row.looking_for,
    photo_url: row.photo_url,
    is_hidden: row.is_hidden,
    accept_cupid_arrows: row.accept_cupid_arrows,
    last_seen_at: row.last_seen_at.toISOString(),
    created_at: row.created_at.toISOString(),
    city:
      row.city_id !== null && row.city_name_ru !== null && row.city_name_en !== null
        ? { id: row.city_id, name_ru: row.city_name_ru, name_en: row.city_name_en }
        : null,
    interests: interests.rows,
  };
}

const COLUMNS = {
  name: 'name',
  phone: 'phone',
  city_id: 'city_id',
  gender: 'gender',
  goal: 'goal',
  about: 'about',
  quote: 'quote',
  looking_for: 'looking_for',
  photo_url: 'photo_url',
  is_hidden: 'is_hidden',
  accept_cupid_arrows: 'accept_cupid_arrows',
} as const;

type EditableKey = keyof typeof COLUMNS;

async function assertCity(c: PoolClient, cityId: number): Promise<void> {
  const city = await c.query('SELECT 1 FROM cities WHERE id = $1', [cityId]);
  if (!city.rowCount) throw new AppError(422, 'VALIDATION', 'Город не найден');
}

async function assertInterests(c: PoolClient, interestIds: number[]): Promise<void> {
  if (interestIds.length === 0) return;
  const found = await c.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM interests WHERE id = ANY($1::int[])',
    [interestIds],
  );
  if (found.rows[0]?.count !== interestIds.length) {
    throw new AppError(422, 'VALIDATION', 'Один или несколько интересов не найдены');
  }
}

export async function updateMe(userId: number, input: UpdateMeInput): Promise<MeProfile> {
  const entries = Object.entries(input).filter(
    ([key, value]) => key !== 'interest_ids' && value !== undefined,
  ) as Array<[EditableKey, unknown]>;
  const interestIds = input.interest_ids;

  if (entries.length === 0 && interestIds === undefined) return getMe(userId);

  await withTx(async (c) => {
    const city = entries.find(([key]) => key === 'city_id');
    if (city && city[1] !== null) await assertCity(c, city[1] as number);
    if (interestIds !== undefined) await assertInterests(c, interestIds);

    if (entries.length > 0) {
      const sets = entries.map(([key], i) => `${COLUMNS[key]} = $${i + 1}`);
      const values = entries.map(([, value]) => value);
      await c.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${entries.length + 1}`, [
        ...values,
        userId,
      ]);
    }

    if (interestIds !== undefined) {
      await c.query('DELETE FROM user_interests WHERE user_id = $1', [userId]);
      if (interestIds.length > 0) {
        await c.query(
          'INSERT INTO user_interests (user_id, interest_id) SELECT $1, unnest($2::int[])',
          [userId, interestIds],
        );
      }
    }
  });

  return getMe(userId);
}

export async function heartbeat(
  userId: number,
): Promise<{ last_seen_at: string; online: boolean }> {
  const { rows } = await pool.query<{ last_seen_at: Date }>(
    'UPDATE users SET last_seen_at = now() WHERE id = $1 RETURNING last_seen_at',
    [userId],
  );
  const row = rows[0];
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Пользователь не найден');
  return { last_seen_at: row.last_seen_at.toISOString(), online: true };
}
