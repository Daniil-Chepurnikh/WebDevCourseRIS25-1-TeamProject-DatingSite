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

export interface ListMessagesOptions {
  search?: string;
  limit?: number;
  before?: number;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function listMessages(
  userId: number,
  matchId: number,
  options: ListMessagesOptions = {},
): Promise<Message[]> {
  const match = await pool.query(
    'SELECT 1 FROM matches WHERE id = $1 AND ($2 = user_a_id OR $2 = user_b_id)',
    [matchId, userId],
  );
  if (!match.rowCount) throw new AppError(404, 'NOT_FOUND', 'Матч не найден');

  const params: unknown[] = [matchId];
  const filters: string[] = [];
  if (options.search !== undefined) {
    params.push(`%${escapeLike(options.search)}%`);
    filters.push(`body ILIKE $${params.length} ESCAPE '\\'`);
  }
  if (options.before !== undefined) {
    params.push(options.before);
    filters.push(`id < $${params.length}`);
  }
  const where = `match_id = $1${filters.map((filter) => ` AND ${filter}`).join('')}`;

  if (options.limit !== undefined) {
    params.push(options.limit);
    const { rows } = await pool.query<MessageRow>(
      `SELECT id, match_id, sender_id, body, is_system, created_at FROM (
         SELECT id, match_id, sender_id, body, is_system, created_at
         FROM messages WHERE ${where}
         ORDER BY created_at DESC, id DESC
         LIMIT $${params.length}
       ) recent
       ORDER BY created_at ASC, id ASC`,
      params,
    );
    return rows.map(toMessage);
  }

  const { rows } = await pool.query<MessageRow>(
    `SELECT id, match_id, sender_id, body, is_system, created_at
     FROM messages WHERE ${where}
     ORDER BY created_at ASC, id ASC`,
    params,
  );
  return rows.map(toMessage);
}

export interface UnreadChat {
  match_id: number;
  unread_count: number;
}

export interface UnreadOverview {
  senders: number;
  messages: number;
  chats: UnreadChat[];
}

export async function getUnreadOverview(userId: number): Promise<UnreadOverview> {
  const { rows } = await pool.query<UnreadChat>(
    `SELECT m.id AS match_id, count(msg.id)::int AS unread_count
     FROM matches m
     JOIN messages msg
       ON msg.match_id = m.id
      AND msg.sender_id <> $1
      AND msg.is_system = FALSE
      AND msg.id > CASE WHEN m.user_a_id = $1 THEN m.user_a_read_id ELSE m.user_b_read_id END
     WHERE m.user_a_id = $1 OR m.user_b_id = $1
     GROUP BY m.id
     HAVING count(msg.id) > 0
     ORDER BY m.id`,
    [userId],
  );
  return {
    senders: rows.length,
    messages: rows.reduce((sum, row) => sum + row.unread_count, 0),
    chats: rows,
  };
}

export async function markMessagesRead(userId: number, matchId: number): Promise<void> {
  const { rowCount } = await pool.query(
    `UPDATE matches
     SET user_a_read_id = CASE
           WHEN user_a_id = $1
           THEN (SELECT COALESCE(max(id), 0) FROM messages WHERE match_id = $2)
           ELSE user_a_read_id END,
         user_b_read_id = CASE
           WHEN user_b_id = $1
           THEN (SELECT COALESCE(max(id), 0) FROM messages WHERE match_id = $2)
           ELSE user_b_read_id END
     WHERE id = $2 AND (user_a_id = $1 OR user_b_id = $1)`,
    [userId, matchId],
  );
  if (!rowCount) throw new AppError(404, 'NOT_FOUND', 'Матч не найден');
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
