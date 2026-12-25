import type { PoolClient } from 'pg';
import { pool } from '../db/pool.js';
import { withTx } from '../db/withTx.js';
import { AppError } from '../errors.js';

export const CUPID_LIMIT = 3;

interface ArrowRow {
  id: number;
  from_user_id: number;
  to_user_id: number;
  body: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: Date;
  sender_name: string;
  sender_photo_url: string | null;
  sender_city: string | null;
}

export interface ArrowView {
  id: number;
  body: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
  from: { id: number; name: string; photo_url: string | null; city: string | null };
}

export interface CupidOverview {
  limit: number;
  remaining: number;
  incoming: ArrowView[];
}

function toView(row: ArrowRow): ArrowView {
  return {
    id: row.id,
    body: row.body,
    status: row.status,
    created_at: row.created_at.toISOString(),
    from: {
      id: row.from_user_id,
      name: row.sender_name,
      photo_url: row.sender_photo_url,
      city: row.sender_city,
    },
  };
}

async function remainingInWeek(c: PoolClient, fromUserId: number): Promise<number> {
  const { rows } = await c.query<{ used: number }>(
    `SELECT count(*)::int AS used
     FROM cupid_arrows
     WHERE from_user_id = $1
       AND created_at >= date_trunc('week', now())
       AND created_at < date_trunc('week', now()) + interval '1 week'`,
    [fromUserId],
  );
  return Math.max(0, CUPID_LIMIT - (rows[0]?.used ?? 0));
}

export async function getCupid(userId: number): Promise<CupidOverview> {
  const { rows: arrowRows } = await pool.query<{ used: number }>(
    `SELECT count(*)::int AS used
     FROM cupid_arrows
     WHERE from_user_id = $1
       AND created_at >= date_trunc('week', now())
       AND created_at < date_trunc('week', now()) + interval '1 week'`,
    [userId],
  );
  const { rows } = await pool.query<ArrowRow>(
    `SELECT ca.id, ca.from_user_id, ca.to_user_id, ca.body, ca.status, ca.created_at,
            u.name AS sender_name, u.photo_url AS sender_photo_url, c.name_ru AS sender_city
     FROM cupid_arrows ca
     JOIN users u ON u.id = ca.from_user_id
     LEFT JOIN cities c ON c.id = u.city_id
     WHERE ca.to_user_id = $1 AND ca.status = 'pending'
       AND NOT EXISTS (
         SELECT 1 FROM blocks b
         WHERE (b.blocker_id = $1 AND b.blocked_id = ca.from_user_id)
            OR (b.blocker_id = ca.from_user_id AND b.blocked_id = $1)
       )
     ORDER BY ca.created_at DESC, ca.id DESC`,
    [userId],
  );

  return {
    limit: CUPID_LIMIT,
    remaining: Math.max(0, CUPID_LIMIT - (arrowRows[0]?.used ?? 0)),
    incoming: rows.map(toView),
  };
}

export async function sendArrow(userId: number, toUserId: number, body: string) {
  if (toUserId === userId) throw new AppError(422, 'VALIDATION', 'Нельзя отправить стрелу себе');

  return withTx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock($1::int)', [userId]);

    const target = await c.query<{ is_hidden: boolean; accept_cupid_arrows: boolean }>(
      'SELECT id, is_hidden, accept_cupid_arrows FROM users WHERE id = $1 FOR SHARE',
      [toUserId],
    );
    const targetRow = target.rows[0];
    if (!targetRow || targetRow.is_hidden) {
      throw new AppError(404, 'NOT_FOUND', 'Пользователь не найден');
    }
    if (!targetRow.accept_cupid_arrows) {
      throw new AppError(403, 'CUPID_DISABLED', 'Пользователь не принимает Стрелы Купидона');
    }

    const blocked = await c.query(
      `SELECT 1 FROM blocks
       WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`,
      [userId, toUserId],
    );
    if (blocked.rowCount) throw new AppError(403, 'BLOCKED', 'Пользователь заблокирован');

    const a = Math.min(userId, toUserId);
    const b = Math.max(userId, toUserId);
    const matched = await c.query('SELECT 1 FROM matches WHERE user_a_id = $1 AND user_b_id = $2', [
      a,
      b,
    ]);
    if (matched.rowCount) {
      throw new AppError(409, 'ALREADY_MATCHED', 'У вас уже есть матч с этим пользователем');
    }

    const pending = await c.query(
      "SELECT 1 FROM cupid_arrows WHERE from_user_id = $1 AND to_user_id = $2 AND status = 'pending'",
      [userId, toUserId],
    );
    if (pending.rowCount) {
      throw new AppError(409, 'ALREADY_REQUESTED', 'Заявка уже отправлена и ожидает ответа');
    }

    const remaining = await remainingInWeek(c, userId);
    if (remaining <= 0) {
      throw new AppError(403, 'CUPID_LIMIT', 'Лимит Стрел Купидона на эту неделю исчерпан');
    }

    const inserted = await c.query<{ id: number; created_at: Date }>(
      `INSERT INTO cupid_arrows (from_user_id, to_user_id, body, status)
       VALUES ($1, $2, $3, 'pending')
       RETURNING id, created_at`,
      [userId, toUserId, body],
    );
    const arrow = inserted.rows[0];
    if (!arrow) throw new Error('insert cupid arrow returned no rows');

    return {
      arrow: {
        id: arrow.id,
        to_user_id: toUserId,
        body,
        status: 'pending' as const,
        created_at: arrow.created_at.toISOString(),
      },
      remaining: remaining - 1,
    };
  });
}

export async function respondToArrow(userId: number, arrowId: number, accept: boolean) {
  return withTx(async (c) => {
    const found = await c.query<{ from_user_id: number; status: string }>(
      `SELECT id, from_user_id, status FROM cupid_arrows
       WHERE id = $1 AND to_user_id = $2 FOR UPDATE`,
      [arrowId, userId],
    );
    const arrow = found.rows[0];
    if (!arrow) throw new AppError(404, 'NOT_FOUND', 'Заявка не найдена');
    const blocked = await c.query(
      `SELECT 1 FROM blocks
       WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`,
      [userId, arrow.from_user_id],
    );
    if (blocked.rowCount) throw new AppError(403, 'BLOCKED', 'Пользователь заблокирован');
    if (arrow.status !== 'pending') {
      throw new AppError(409, 'ALREADY_ANSWERED', 'На эту заявку уже дан ответ');
    }

    if (!accept) {
      await c.query(
        "UPDATE cupid_arrows SET status = 'declined', responded_at = now() WHERE id = $1",
        [arrowId],
      );
      return { status: 'declined' as const, match: null as { id: number } | null };
    }

    const a = Math.min(userId, arrow.from_user_id);
    const b = Math.max(userId, arrow.from_user_id);
    await c.query('SELECT pg_advisory_xact_lock($1::int, $2::int)', [a, b]);

    const created = await c.query<{ id: number }>(
      `INSERT INTO matches (user_a_id, user_b_id)
       VALUES ($1, $2)
       ON CONFLICT (user_a_id, user_b_id) DO NOTHING
       RETURNING id`,
      [a, b],
    );
    let matchId = created.rows[0]?.id ?? null;
    if (matchId === null) {
      const existing = await c.query<{ id: number }>(
        'SELECT id FROM matches WHERE user_a_id = $1 AND user_b_id = $2',
        [a, b],
      );
      matchId = existing.rows[0]?.id ?? null;
    }

    if (created.rows[0] !== undefined && matchId !== null) {
      await c.query(
        `INSERT INTO messages (match_id, sender_id, body, is_system)
         VALUES ($1, $2, $3, TRUE)`,
        [matchId, a, 'Стрела Купидона принята'],
      );
    }

    await c.query(
      `UPDATE cupid_arrows SET status = 'accepted', responded_at = now(), match_id = COALESCE($2, match_id)
       WHERE id = $1`,
      [arrowId, matchId],
    );

    return { status: 'accepted' as const, match: matchId !== null ? { id: matchId } : null };
  });
}
