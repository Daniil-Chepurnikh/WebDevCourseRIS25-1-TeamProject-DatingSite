import { pool } from '../db/pool.js';
import { withTx } from '../db/withTx.js';
import { AppError } from '../errors.js';
import { getMe, type MeProfile } from './me.js';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export function photoUrlFor(userId: number): string {
  return `/api/photos/${userId}`;
}

export function isWebp(data: Buffer): boolean {
  return (
    data.length >= 12 &&
    data.subarray(0, 4).toString('ascii') === 'RIFF' &&
    data.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

export async function saveUserPhoto(userId: number, data: Buffer): Promise<MeProfile> {
  if (!isWebp(data)) throw new AppError(422, 'VALIDATION', 'Фото должно быть в формате WebP');
  if (data.length > MAX_PHOTO_BYTES) throw new AppError(413, 'VALIDATION', 'Фото слишком большое');

  await withTx(async (c) => {
    await c.query(
      `INSERT INTO user_photos (user_id, data) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [userId, data],
    );
    await c.query('UPDATE users SET photo_url = $2 WHERE id = $1', [userId, photoUrlFor(userId)]);
  });

  return getMe(userId);
}

export async function getUserPhoto(
  userId: number,
): Promise<{ data: Buffer; updated_at: Date } | null> {
  const { rows } = await pool.query<{ data: Buffer; updated_at: Date }>(
    'SELECT data, updated_at FROM user_photos WHERE user_id = $1',
    [userId],
  );
  return rows[0] ?? null;
}
