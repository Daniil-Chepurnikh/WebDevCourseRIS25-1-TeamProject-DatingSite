import { pool } from '../db/pool.js';
import { withTx } from '../db/withTx.js';
import { AppError } from '../errors.js';

export async function blockUser(userId: number, blockedId: number): Promise<{ blocked: true }> {
  if (blockedId === userId)
    throw new AppError(422, 'VALIDATION', 'Нельзя заблокировать самого себя');

  await withTx(async (c) => {
    const target = await c.query('SELECT 1 FROM users WHERE id = $1', [blockedId]);
    if (!target.rowCount) throw new AppError(404, 'NOT_FOUND', 'Пользователь не найден');

    await c.query(
      'INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, blockedId],
    );
    await c.query(
      `DELETE FROM likes
       WHERE (from_user_id = $1 AND to_user_id = $2) OR (from_user_id = $2 AND to_user_id = $1)`,
      [userId, blockedId],
    );
    await c.query('DELETE FROM matches WHERE user_a_id = $1 AND user_b_id = $2', [
      Math.min(userId, blockedId),
      Math.max(userId, blockedId),
    ]);
    // Ожидающие Стрелы Купидона в обе стороны закрываются и не могут быть приняты.
    await c.query(
      `UPDATE cupid_arrows
       SET status = 'declined', responded_at = now()
       WHERE status = 'pending'
         AND ((from_user_id = $1 AND to_user_id = $2) OR (from_user_id = $2 AND to_user_id = $1))`,
      [userId, blockedId],
    );
    // Активное «Свидание вслепую» пары завершается, участники убираются из очереди.
    await c.query(
      `UPDATE blind_dates SET status = 'closed'
       WHERE status = 'active' AND user_a_id = $1 AND user_b_id = $2`,
      [Math.min(userId, blockedId), Math.max(userId, blockedId)],
    );
    await c.query('DELETE FROM blind_date_queue WHERE user_id IN ($1, $2)', [userId, blockedId]);
  });

  return { blocked: true };
}

export async function unblockUser(userId: number, blockedId: number): Promise<{ blocked: false }> {
  await pool.query('DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [
    userId,
    blockedId,
  ]);
  return { blocked: false };
}
