import type { Pool, PoolClient } from 'pg';
import { pool } from '../db/pool.js';
import { withTx } from '../db/withTx.js';
import { AppError, isPgError } from '../errors.js';
import { zodiacForBirthDate } from '../zodiac.js';

type DateStatus = 'active' | 'revealed' | 'closed' | 'reported';
type ViewStatus = 'none' | 'waiting' | DateStatus;
type Rating = 'like' | 'end';
type Queryable = Pool | PoolClient;

interface DateRow {
  id: number;
  user_a_id: number;
  user_b_id: number;
  status: DateStatus;
  a_rating: Rating | null;
  b_rating: Rating | null;
  reporter_id: number | null;
  match_id: number | null;
  created_at: Date;
  partner_id: number;
  partner_name: string;
  partner_birth_date: string;
  partner_age: number;
  partner_city: string | null;
  partner_gender: string | null;
  partner_goal: string | null;
  partner_about: string | null;
  partner_quote: string | null;
  partner_photo_url: string | null;
  partner_interests: string[];
  partner_is_demo: boolean;
}

interface BlindMessageRow {
  id: number;
  sender_id: number;
  body: string;
  is_system: boolean;
  created_at: Date;
}

export interface BlindMessage {
  id: number;
  mine: boolean;
  body: string;
  is_system: boolean;
  created_at: string;
}

export interface BlindDatePartner {
  id: number;
  name: string;
  age: number;
  zodiac: string | null;
  city: string | null;
  gender: string | null;
  goal: string | null;
  about: string | null;
  quote: string | null;
  photo_url: string | null;
  interests: string[];
  is_demo: boolean;
}

export interface BlindDateView {
  id: number;
  status: DateStatus;
  my_rating: Rating | null;
  their_rating: Rating | null;
  partner: BlindDatePartner | null;
  match_id: number | null;
  created_at: string;
}

export interface BlindDateState {
  status: ViewStatus;
  date: BlindDateView | null;
  messages: BlindMessage[];
}

interface UserRow {
  id: number;
  gender: string | null;
  looking_for: string | null;
  is_hidden: boolean;
  is_demo: boolean;
}

const AUTO_REPLIES = [
  'Привет! Рад знакомству. О чём поговорим?',
  'Интересно! Что тебе нравится делать в свободное время?',
  'Звучит здорово, расскажи чуть подробнее 🙂',
  'Мне приятно общаться, спасибо!',
  'А как ты обычно проводишь выходные?',
];

// Глобальная advisory-блокировка подбора пары из очереди blind_date_queue.
const BLIND_DATE_QUEUE_LOCK = 0x626c_6e64;

function genderMatches(lookingFor: string | null | undefined, gender: string | null): boolean {
  const preference = lookingFor?.trim().toLowerCase();
  if (preference === 'women' || preference === 'женщин' || preference === 'female') {
    return gender === 'female';
  }
  if (preference === 'men' || preference === 'мужчин' || preference === 'male') {
    return gender === 'male';
  }
  return true;
}

function isMutuallyCompatible(
  a: Pick<UserRow, 'gender' | 'looking_for'>,
  b: Pick<UserRow, 'gender' | 'looking_for'>,
): boolean {
  return genderMatches(a.looking_for, b.gender) && genderMatches(b.looking_for, a.gender);
}

async function getUserRow(userId: number, db: Queryable = pool): Promise<UserRow> {
  const { rows } = await db.query<UserRow>(
    'SELECT id, gender, looking_for, is_hidden, is_demo FROM users WHERE id = $1',
    [userId],
  );
  const row = rows[0];
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Пользователь не найден');
  return row;
}

async function areBlocked(db: Queryable, a: number, b: number): Promise<boolean> {
  const { rowCount } = await db.query(
    `SELECT 1 FROM blocks
     WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`,
    [a, b],
  );
  return (rowCount ?? 0) > 0;
}

async function isWaiting(userId: number): Promise<boolean> {
  const { rowCount } = await pool.query('SELECT 1 FROM blind_date_queue WHERE user_id = $1', [
    userId,
  ]);
  return (rowCount ?? 0) > 0;
}

async function dequeue(userId: number): Promise<void> {
  await pool.query('DELETE FROM blind_date_queue WHERE user_id = $1', [userId]);
}

async function cleanupQueue(db: Queryable): Promise<void> {
  await db.query(
    `DELETE FROM blind_date_queue q
     USING users u
     WHERE u.id = q.user_id AND u.is_hidden = TRUE`,
  );
}

async function findLatestDate(userId: number): Promise<DateRow | null> {
  const { rows } = await pool.query<DateRow>(
    `SELECT bd.id, bd.user_a_id, bd.user_b_id, bd.status, bd.a_rating, bd.b_rating,
            bd.reporter_id, bd.match_id, bd.created_at,
            p.id AS partner_id, p.name AS partner_name,
            to_char(p.birth_date, 'YYYY-MM-DD') AS partner_birth_date,
            EXTRACT(YEAR FROM age(CURRENT_DATE, p.birth_date))::int AS partner_age,
            c.name_ru AS partner_city, p.gender AS partner_gender, p.goal AS partner_goal,
            p.about AS partner_about, p.quote AS partner_quote,
            p.photo_url AS partner_photo_url, p.is_demo AS partner_is_demo,
            COALESCE(oi.interests, '{}') AS partner_interests
     FROM blind_dates bd
     JOIN users p ON p.id = CASE WHEN bd.user_a_id = $1 THEN bd.user_b_id ELSE bd.user_a_id END
     LEFT JOIN cities c ON c.id = p.city_id
     LEFT JOIN LATERAL (
       SELECT COALESCE(array_agg(i.name_ru ORDER BY i.name_ru), '{}') AS interests
       FROM user_interests ui JOIN interests i ON i.id = ui.interest_id
       WHERE ui.user_id = p.id
     ) oi ON TRUE
     WHERE bd.user_a_id = $1 OR bd.user_b_id = $1
     ORDER BY bd.id DESC
     LIMIT 1`,
    [userId],
  );
  return rows[0] ?? null;
}

async function listMessages(dateId: number, viewerId: number): Promise<BlindMessage[]> {
  const { rows } = await pool.query<BlindMessageRow>(
    `SELECT id, sender_id, body, is_system, created_at
     FROM blind_messages WHERE blind_date_id = $1
     ORDER BY created_at ASC, id ASC`,
    [dateId],
  );
  return rows.map((row) => ({
    id: row.id,
    mine: row.sender_id === viewerId,
    body: row.body,
    is_system: row.is_system,
    created_at: row.created_at.toISOString(),
  }));
}

function toState(
  row: DateRow | null,
  viewerId: number,
  messages: BlindMessage[],
  waiting = false,
): BlindDateState {
  if (waiting) return { status: 'waiting', date: null, messages: [] };
  if (!row) return { status: 'none', date: null, messages: [] };

  const isA = row.user_a_id === viewerId;
  const status: DateStatus =
    row.status === 'reported' && row.reporter_id !== viewerId ? 'closed' : row.status;
  return {
    status,
    date: {
      id: row.id,
      status,
      my_rating: isA ? row.a_rating : row.b_rating,
      their_rating: isA ? row.b_rating : row.a_rating,
      partner:
        status === 'revealed'
          ? {
              id: row.partner_id,
              name: row.partner_name,
              age: row.partner_age,
              zodiac: zodiacForBirthDate(row.partner_birth_date),
              city: row.partner_city,
              gender: row.partner_gender,
              goal: row.partner_goal,
              about: row.partner_about,
              quote: row.partner_quote,
              photo_url: row.partner_photo_url,
              interests: row.partner_interests,
              is_demo: row.partner_is_demo,
            }
          : null,
      match_id: status === 'revealed' ? row.match_id : null,
      created_at: row.created_at.toISOString(),
    },
    messages,
  };
}

async function stateFor(userId: number): Promise<BlindDateState> {
  if (await isWaiting(userId)) return toState(null, userId, [], true);
  const row = await findLatestDate(userId);
  if (!row) return toState(null, userId, []);
  const blocked = await areBlocked(pool, userId, row.partner_id);
  // После блокировки не раскрываем анкету и не показываем матч.
  const effective =
    blocked && (row.status === 'active' || row.status === 'revealed')
      ? { ...row, status: 'closed' as DateStatus, match_id: null }
      : row;
  const messages = await listMessages(row.id, userId);
  return toState(effective, userId, messages);
}

async function findLiveCandidate(
  c: PoolClient,
  viewer: UserRow,
  candidates: number[],
): Promise<UserRow | null> {
  for (const id of candidates) {
    if (id === viewer.id) continue;
    const candidate = await getUserRow(id, c);
    if (candidate.is_hidden || !isMutuallyCompatible(viewer, candidate)) continue;
    if (await areBlocked(c, viewer.id, candidate.id)) continue;
    const a = Math.min(viewer.id, candidate.id);
    const b = Math.max(viewer.id, candidate.id);
    const previous = await c.query(
      "SELECT 1 FROM blind_dates WHERE user_a_id = $1 AND user_b_id = $2 AND status = 'active'",
      [a, b],
    );
    if (previous.rowCount) continue;
    await c.query('DELETE FROM blind_date_queue WHERE user_id = $1', [id]);
    return candidate;
  }
  return null;
}

async function findDemoCandidate(c: PoolClient, viewer: UserRow): Promise<UserRow | null> {
  const { rows } = await c.query<UserRow>(
    `SELECT id, gender, looking_for, is_hidden, is_demo
     FROM users
     WHERE is_demo = TRUE AND is_hidden = FALSE AND id <> $1
       AND NOT EXISTS (
         SELECT 1 FROM blocks b
         WHERE (b.blocker_id = $1 AND b.blocked_id = users.id)
            OR (b.blocker_id = users.id AND b.blocked_id = $1)
       )
     ORDER BY random()
     LIMIT 30`,
    [viewer.id],
  );
  for (const candidate of rows) {
    if (isMutuallyCompatible(viewer, candidate)) return candidate;
  }
  return null;
}

async function createBlindDate(c: PoolClient, aId: number, bId: number): Promise<number> {
  const a = Math.min(aId, bId);
  const b = Math.max(aId, bId);
  try {
    const { rows } = await c.query<{ id: number }>(
      'INSERT INTO blind_dates (user_a_id, user_b_id) VALUES ($1, $2) RETURNING id',
      [a, b],
    );
    const id = rows[0]?.id;
    if (id === undefined) throw new Error('insert blind date returned no rows');
    return id;
  } catch (e) {
    if (isPgError(e, '23505')) {
      throw new AppError(409, 'ALREADY_ANSWERED', 'Свидание уже создано');
    }
    throw e;
  }
}

export async function startBlindDate(userId: number): Promise<BlindDateState> {
  const viewer = await getUserRow(userId);
  if (viewer.is_hidden) throw new AppError(403, 'HIDDEN', 'Скрытая анкета не участвует в свидании');

  const latest = await findLatestDate(userId);
  if (latest?.status === 'active') return stateFor(userId);
  if (await isWaiting(userId)) return stateFor(userId);

  await withTx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock($1::int)', [BLIND_DATE_QUEUE_LOCK]);
    await cleanupQueue(c);
    await c.query('DELETE FROM blind_date_queue WHERE user_id = $1', [userId]);

    const queued = await c.query<{ user_id: number }>(
      `SELECT q.user_id FROM blind_date_queue q
       JOIN users u ON u.id = q.user_id
       WHERE u.is_hidden = FALSE
       ORDER BY q.created_at ASC, q.user_id ASC`,
    );
    const live = await findLiveCandidate(
      c,
      viewer,
      queued.rows.map((row) => row.user_id),
    );
    if (live) {
      await createBlindDate(c, viewer.id, live.id);
      return;
    }

    const demo = await findDemoCandidate(c, viewer);
    if (demo) {
      await createBlindDate(c, viewer.id, demo.id);
      return;
    }

    await c.query('INSERT INTO blind_date_queue (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [
      userId,
    ]);
  });

  return stateFor(userId);
}

export async function getBlindDate(userId: number): Promise<BlindDateState> {
  return stateFor(userId);
}

export async function leaveBlindDateQueue(userId: number): Promise<{ ok: true }> {
  await dequeue(userId);
  return { ok: true };
}

export async function sendBlindMessage(
  userId: number,
  body: string,
): Promise<{ message: BlindMessage; reply: BlindMessage | null }> {
  return withTx(async (c) => {
    const found = await c.query<{
      id: number;
      user_a_id: number;
      user_b_id: number;
      status: DateStatus;
    }>(
      `SELECT id, user_a_id, user_b_id, status FROM blind_dates
       WHERE (user_a_id = $1 OR user_b_id = $1) AND status = 'active'
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [userId],
    );
    const date = found.rows[0];
    if (!date) throw new AppError(409, 'BLIND_DATE_CLOSED', 'Свидание завершено');

    const partnerId = date.user_a_id === userId ? date.user_b_id : date.user_a_id;
    const partner = await getUserRow(partnerId, c);
    if (await areBlocked(c, userId, partnerId)) {
      throw new AppError(403, 'BLOCKED', 'Пользователь заблокирован');
    }

    const inserted = await c.query<BlindMessageRow>(
      `INSERT INTO blind_messages (blind_date_id, sender_id, body)
       VALUES ($1, $2, $3)
       RETURNING id, sender_id, body, is_system, created_at`,
      [date.id, userId, body],
    );
    const row = inserted.rows[0];
    if (!row) throw new Error('insert blind message returned no rows');
    const message = toBlindMessage(row, userId);

    let reply: BlindMessage | null = null;
    if (partner.is_demo) {
      const { rows } = await c.query<{ count: number }>(
        'SELECT count(*)::int AS count FROM blind_messages WHERE blind_date_id = $1',
        [date.id],
      );
      const text =
        AUTO_REPLIES[Math.max(0, (rows[0]?.count ?? 1) - 1) % AUTO_REPLIES.length] ??
        AUTO_REPLIES[0];
      const replied = await c.query<BlindMessageRow>(
        `INSERT INTO blind_messages (blind_date_id, sender_id, body)
         VALUES ($1, $2, $3)
         RETURNING id, sender_id, body, is_system, created_at`,
        [date.id, partnerId, text],
      );
      const replyRow = replied.rows[0];
      if (replyRow) reply = toBlindMessage(replyRow, userId);
    }

    return { message, reply };
  });
}

function toBlindMessage(row: BlindMessageRow, viewerId: number): BlindMessage {
  return {
    id: row.id,
    mine: row.sender_id === viewerId,
    body: row.body,
    is_system: row.is_system,
    created_at: row.created_at.toISOString(),
  };
}

async function revealDate(
  c: PoolClient,
  dateId: number,
  aId: number,
  bId: number,
): Promise<number> {
  await c.query('SELECT pg_advisory_xact_lock($1::int, $2::int)', [aId, bId]);
  if (await areBlocked(c, aId, bId)) {
    throw new AppError(403, 'BLOCKED', 'Пользователь заблокирован');
  }

  await c.query(
    `INSERT INTO likes (from_user_id, to_user_id, is_like) VALUES ($1, $2, TRUE), ($2, $1, TRUE)
     ON CONFLICT (from_user_id, to_user_id) DO UPDATE SET is_like = TRUE`,
    [aId, bId],
  );

  const created = await c.query<{ id: number }>(
    `INSERT INTO matches (user_a_id, user_b_id) VALUES ($1, $2)
     ON CONFLICT (user_a_id, user_b_id) DO NOTHING
     RETURNING id`,
    [aId, bId],
  );
  let matchId = created.rows[0]?.id ?? null;
  if (matchId === null) {
    const existing = await c.query<{ id: number }>(
      'SELECT id FROM matches WHERE user_a_id = $1 AND user_b_id = $2',
      [aId, bId],
    );
    matchId = existing.rows[0]?.id ?? null;
  }
  if (matchId === null) throw new Error('failed to create match for blind date');

  await c.query(
    `INSERT INTO messages (match_id, sender_id, body, is_system, created_at)
     SELECT $1, sender_id, body, is_system, created_at
     FROM blind_messages WHERE blind_date_id = $2
     ORDER BY created_at ASC, id ASC`,
    [matchId, dateId],
  );
  // История анонимного чата уже прочитана — не подсвечиваем её как новую в «Сообщениях».
  await c.query(
    `UPDATE matches
     SET user_a_read_id = (SELECT COALESCE(max(id), 0) FROM messages WHERE match_id = $1),
         user_b_read_id = (SELECT COALESCE(max(id), 0) FROM messages WHERE match_id = $1)
     WHERE id = $1`,
    [matchId],
  );
  await c.query(
    `INSERT INTO messages (match_id, sender_id, body, is_system)
     VALUES ($1, $2, 'Свидание понравилось обоим — анкеты раскрыты', TRUE)`,
    [matchId, aId],
  );
  await c.query("UPDATE blind_dates SET status = 'revealed', match_id = $1 WHERE id = $2", [
    matchId,
    dateId,
  ]);
  return matchId;
}

export async function rateBlindDate(userId: number, rating: Rating): Promise<BlindDateState> {
  await withTx(async (c) => {
    const found = await c.query<{
      id: number;
      user_a_id: number;
      user_b_id: number;
      status: DateStatus;
      a_rating: Rating | null;
      b_rating: Rating | null;
    }>(
      `SELECT id, user_a_id, user_b_id, status, a_rating, b_rating FROM blind_dates
       WHERE (user_a_id = $1 OR user_b_id = $1) AND status = 'active'
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [userId],
    );
    const date = found.rows[0];
    if (!date) throw new AppError(409, 'BLIND_DATE_CLOSED', 'Свидание уже завершено');

    const isA = date.user_a_id === userId;
    const partnerId = isA ? date.user_b_id : date.user_a_id;
    const otherRating = isA ? date.b_rating : date.a_rating;
    const partner = await getUserRow(partnerId, c);
    await c.query('DELETE FROM blind_date_queue WHERE user_id IN ($1, $2)', [userId, partnerId]);
    if (await areBlocked(c, userId, partnerId)) {
      throw new AppError(403, 'BLOCKED', 'Пользователь заблокирован');
    }

    if (rating === 'end' || otherRating === 'end') {
      await c.query(
        `UPDATE blind_dates
         SET ${isA ? 'a_rating' : 'b_rating'} = $2, status = 'closed'
         WHERE id = $1`,
        [date.id, rating],
      );
      return;
    }

    const bothLiked = rating === 'like' && (partner.is_demo || otherRating === 'like');
    if (!bothLiked) {
      await c.query(`UPDATE blind_dates SET ${isA ? 'a_rating' : 'b_rating'} = $2 WHERE id = $1`, [
        date.id,
        rating,
      ]);
      return;
    }

    await c.query(
      `UPDATE blind_dates SET a_rating = 'like', b_rating = 'like', status = 'revealed' WHERE id = $1`,
      [date.id],
    );
    await revealDate(c, date.id, date.user_a_id, date.user_b_id);
  });
  return stateFor(userId);
}

export async function reportBlindDate(userId: number, reason: string): Promise<BlindDateState> {
  if (await isWaiting(userId)) {
    await dequeue(userId);
    return { status: 'reported', date: null, messages: [] };
  }
  await withTx(async (c) => {
    const found = await c.query<{ id: number; user_a_id: number; user_b_id: number }>(
      `SELECT id, user_a_id, user_b_id FROM blind_dates
       WHERE (user_a_id = $1 OR user_b_id = $1) AND status = 'active'
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [userId],
    );
    const date = found.rows[0];
    if (!date) throw new AppError(409, 'BLIND_DATE_CLOSED', 'Свидание уже завершено');
    const isA = date.user_a_id === userId;
    const partnerId = isA ? date.user_b_id : date.user_a_id;
    await c.query(
      `UPDATE blind_dates
       SET status = 'reported', reporter_id = $2, report_reason = $3,
           ${isA ? 'a_rating' : 'b_rating'} = 'end'
       WHERE id = $1`,
      [date.id, userId, reason],
    );
    await c.query(
      `INSERT INTO reports (reporter_id, reported_id, context, reason)
       VALUES ($1, $2, 'blind_date', $3)`,
      [userId, partnerId, reason],
    );
  });
  await dequeue(userId);
  return stateFor(userId);
}
