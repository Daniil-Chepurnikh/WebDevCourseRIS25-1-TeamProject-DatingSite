import argon2 from 'argon2';
import type { PoolClient } from 'pg';
import { signToken } from '../auth/jwt.js';
import { pool } from '../db/pool.js';
import { withTx } from '../db/withTx.js';
import { AppError, isPgError } from '../errors.js';
import type { LoginInput, RegisterInput } from '../validation/schemas.js';

export interface PublicUser {
  id: number;
  email: string;
  name: string;
}

async function assertReferences(c: PoolClient, cityId: number | null, interestIds: number[]): Promise<void> {
  if (cityId !== null) {
    const city = await c.query('SELECT 1 FROM cities WHERE id = $1', [cityId]);
    if (!city.rowCount) throw new AppError(422, 'VALIDATION', 'Город не найден');
  }
  if (interestIds.length > 0) {
    const found = await c.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM interests WHERE id = ANY($1::int[])',
      [interestIds],
    );
    if (found.rows[0]?.count !== interestIds.length) {
      throw new AppError(422, 'VALIDATION', 'Один или несколько интересов не найдены');
    }
  }
}

export async function register(input: RegisterInput): Promise<{ token: string; user: PublicUser }> {
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

  try {
    const user = await withTx(async (c) => {
      const existing = await c.query('SELECT 1 FROM users WHERE email = $1', [input.email]);
      if (existing.rowCount) throw new AppError(409, 'EMAIL_TAKEN', 'Этот email уже зарегистрирован');

      await assertReferences(c, input.city_id ?? null, input.interest_ids);

      const inserted = await c.query<PublicUser>(
        `INSERT INTO users (email, password_hash, name, birth_date, phone, city_id, gender, about, quote, looking_for, photo_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, email, name`,
        [
          input.email,
          passwordHash,
          input.name,
          input.birth_date,
          input.phone ?? null,
          input.city_id ?? null,
          input.gender ?? null,
          input.about ?? null,
          input.quote ?? null,
          input.looking_for ?? null,
          input.photo_url ?? null,
        ],
      );
      const created = inserted.rows[0];
      if (!created) throw new Error('insert user returned no rows');

      if (input.interest_ids.length > 0) {
        await c.query(
          'INSERT INTO user_interests (user_id, interest_id) SELECT $1, unnest($2::int[])',
          [created.id, input.interest_ids],
        );
      }
      return created;
    });

    return { token: signToken(user.id), user };
  } catch (e) {
    if (isPgError(e, '23505')) throw new AppError(409, 'EMAIL_TAKEN', 'Этот email уже зарегистрирован');
    if (isPgError(e, '23514') || isPgError(e, '23503')) {
      throw new AppError(422, 'VALIDATION', 'Некорректные данные профиля');
    }
    throw e;
  }
}

export async function login(input: LoginInput): Promise<{ token: string; user: PublicUser }> {
  const { rows } = await pool.query<PublicUser & { password_hash: string }>(
    'SELECT id, email, name, password_hash FROM users WHERE email = $1',
    [input.email],
  );
  const user = rows[0];
  const invalid = new AppError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль');
  if (!user) throw invalid;

  const valid = await argon2.verify(user.password_hash, input.password).catch(() => false);
  if (!valid) throw invalid;

  return { token: signToken(user.id), user: { id: user.id, email: user.email, name: user.name } };
}
