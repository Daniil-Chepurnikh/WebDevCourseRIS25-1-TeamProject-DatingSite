import { withTx } from '../db/withTx.js';
import { AppError } from '../errors.js';
import type { LikeInput } from '../validation/schemas.js';

export interface LikeResult {
  liked: true;
  is_like: boolean;
  match: { id: number } | null;
}

export async function likeUser(userId: number, input: LikeInput): Promise<LikeResult> {
  const toUserId = input.to_user_id;
  if (toUserId === userId) throw new AppError(422, 'VALIDATION', 'Нельзя лайкнуть самого себя');

  const a = Math.min(userId, toUserId);
  const b = Math.max(userId, toUserId);

  return withTx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock($1::int, $2::int)', [a, b]);

    const target = await c.query<{ is_hidden: boolean }>(
      'SELECT id, is_hidden FROM users WHERE id = $1 FOR SHARE',
      [toUserId],
    );
    const targetRow = target.rows[0];
    if (!targetRow || targetRow.is_hidden) {
      throw new AppError(404, 'NOT_FOUND', 'Пользователь не найден');
    }

    const blocked = await c.query(
      `SELECT 1 FROM blocks
       WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`,
      [userId, toUserId],
    );
    if (blocked.rowCount) throw new AppError(403, 'BLOCKED', 'Действие недоступно');

    if (!input.is_like) {
      const matched = await c.query(
        'SELECT 1 FROM matches WHERE user_a_id = $1 AND user_b_id = $2',
        [a, b],
      );
      if (matched.rowCount) {
        throw new AppError(409, 'ALREADY_MATCHED', 'У вас уже есть матч с этим пользователем');
      }
    }

    const reverse = await c.query(
      'SELECT 1 FROM likes WHERE from_user_id = $1 AND to_user_id = $2 AND is_like = TRUE FOR UPDATE',
      [toUserId, userId],
    );
    const incomingArrow = await c.query<{ id: number }>(
      `SELECT id FROM cupid_arrows
       WHERE from_user_id = $1 AND to_user_id = $2 AND status = 'pending'
       FOR UPDATE`,
      [toUserId, userId],
    );
    const arrowId = incomingArrow.rows[0]?.id ?? null;

    await c.query(
      `INSERT INTO likes (from_user_id, to_user_id, is_like)
       VALUES ($1, $2, $3)
       ON CONFLICT (from_user_id, to_user_id) DO UPDATE SET is_like = EXCLUDED.is_like`,
      [userId, toUserId, input.is_like],
    );

    let matchId: number | null = null;
    if (input.is_like && (reverse.rowCount || arrowId !== null)) {
      const created = await c.query<{ id: number }>(
        `INSERT INTO matches (user_a_id, user_b_id)
         VALUES ($1, $2)
         ON CONFLICT (user_a_id, user_b_id) DO NOTHING
         RETURNING id`,
        [a, b],
      );
      matchId = created.rows[0]?.id ?? null;

      if (matchId !== null) {
        await c.query(
          `INSERT INTO messages (match_id, sender_id, body, is_system)
           VALUES ($1, $2, $3, TRUE)`,
          [matchId, a, arrowId !== null ? 'Стрела Купидона принята' : 'У вас взаимная симпатия'],
        );
      }
    }

    if (arrowId !== null) {
      await c.query(
        `UPDATE cupid_arrows
         SET status = $2, responded_at = now(), match_id = COALESCE($3, match_id)
         WHERE id = $1`,
        [arrowId, input.is_like ? 'accepted' : 'declined', matchId],
      );
    }

    return {
      liked: true,
      is_like: input.is_like,
      match: matchId !== null ? { id: matchId } : null,
    };
  });
}
