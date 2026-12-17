import { pool } from '../db/pool.js';
import { withTx } from '../db/withTx.js';
import { AppError } from '../errors.js';

interface MessageRow {
  id: number;
  match_id: number;
  sender_id: number;
  body: string;
  is_system: boolean;
  created_at: Date;
}

export interface Message {
  id: number;
  match_id: number;
  sender_id: number;
  body: string;
  is_system: boolean;
  created_at: string;
}

function toMessage(row: MessageRow): Message {
  return { ...row, created_at: row.created_at.toISOString() };
}

export async function listMessages(userId: number, matchId: number): Promise<Message[]> {
  const match = await pool.query(
    'SELECT 1 FROM matches WHERE id = $1 AND ($2 = user_a_id OR $2 = user_b_id)',
    [matchId, userId],
  );
  if (!match.rowCount) throw new AppError(404, 'NOT_FOUND', 'Матч не найден');

  const { rows } = await pool.query<MessageRow>(
    'SELECT id, match_id, sender_id, body, is_system, created_at FROM messages WHERE match_id = $1 ORDER BY created_at ASC, id ASC',
    [matchId],
  );
  return rows.map(toMessage);
}

export async function sendMessage(userId: number, matchId: number, body: string): Promise<Message> {
  return withTx(async (c) => {
    const match = await c.query<{ user_a_id: number; user_b_id: number }>(
      'SELECT user_a_id, user_b_id FROM matches WHERE id = $1 AND ($2 = user_a_id OR $2 = user_b_id)',
      [matchId, userId],
    );
    const row = match.rows[0];
    if (!row) throw new AppError(404, 'NOT_FOUND', 'Матч не найден');

    const recipientId = row.user_a_id === userId ? row.user_b_id : row.user_a_id;

    const users = await c.query<{ is_hidden: boolean }>(
      'SELECT id, is_hidden FROM users WHERE id = ANY($1::int[])',
      [[userId, recipientId]],
    );
    if (users.rows.some((u) => u.is_hidden)) {
      throw new AppError(403, 'HIDDEN', 'Анкета скрыта, новые сообщения недоступны');
    }

    const blocked = await c.query(
      `SELECT 1 FROM blocks
       WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`,
      [userId, recipientId],
    );
    if (blocked.rowCount) throw new AppError(403, 'BLOCKED', 'Пользователь заблокирован');

    const inserted = await c.query<MessageRow>(
      `INSERT INTO messages (match_id, sender_id, body)
       VALUES ($1, $2, $3)
       RETURNING id, match_id, sender_id, body, is_system, created_at`,
      [matchId, userId, body],
    );
    const message = inserted.rows[0];
    if (!message) throw new Error('insert message returned no rows');
    return toMessage(message);
  });
}
