import { pool } from '../db/pool.js';
import { AppError } from '../errors.js';
import { zodiacForBirthDate } from '../zodiac.js';
import { escapeLike } from './messages.js';

export interface MatchUser {
  id: number;
  name: string;
  photo_url: string | null;
  online: boolean;
  last_seen_at: string;
}

export interface MatchProfile {
  age: number;
  zodiac: string | null;
  city: string | null;
  gender: string | null;
  goal: string | null;
  about: string | null;
  quote: string | null;
  interests: string[];
  shared_interests_count: number;
}

export interface MatchHeader {
  id: number;
  created_at: string;
  is_new: boolean;
  user: MatchUser;
  profile: MatchProfile;
}

export interface MatchListItem extends MatchHeader {
  unread_count: number;
  last_message: {
    id: number;
    sender_id: number;
    body: string;
    is_system: boolean;
    created_at: string;
  } | null;
}

interface MatchRow {
  id: number;
  created_at: Date;
  user_a_id: number;
  user_b_id: number;
  user_a_seen_at: Date | null;
  user_b_seen_at: Date | null;
  user_id: number;
  user_name: string;
  user_photo_url: string | null;
  user_birth_date: string;
  user_age: number;
  user_city: string | null;
  user_gender: string | null;
  user_goal: string | null;
  user_about: string | null;
  user_quote: string | null;
  user_interests: string[];
  shared_interests_count: number;
  last_seen_at: Date;
  online: boolean;
  last_message_id: number | null;
  last_message_sender_id: number | null;
  last_message_body: string | null;
  last_message_is_system: boolean | null;
  last_message_created_at: Date | null;
  unread_count: number;
}

const MATCH_SELECT = `
  SELECT m.id, m.created_at, m.user_a_id, m.user_b_id, m.user_a_seen_at, m.user_b_seen_at,
         other.id AS user_id, other.name AS user_name, other.photo_url AS user_photo_url,
         to_char(other.birth_date, 'YYYY-MM-DD') AS user_birth_date,
         EXTRACT(YEAR FROM age(CURRENT_DATE, other.birth_date))::int AS user_age,
         other.gender AS user_gender, other.goal AS user_goal,
         other.about AS user_about, other.quote AS user_quote,
         c.name_ru AS user_city,
         COALESCE(oi.interests, '{}') AS user_interests,
         COALESCE(si.shared_count, 0)::int AS shared_interests_count,
         other.last_seen_at,
         (other.last_seen_at > now() - interval '2 minutes') AS online,
         lm.id AS last_message_id, lm.sender_id AS last_message_sender_id,
         lm.body AS last_message_body, lm.is_system AS last_message_is_system,
         lm.created_at AS last_message_created_at,
         (SELECT count(*)::int FROM messages msg
          WHERE msg.match_id = m.id
            AND msg.sender_id <> $1
            AND msg.is_system = FALSE
            AND msg.id > CASE WHEN m.user_a_id = $1 THEN m.user_a_read_id ELSE m.user_b_read_id END
         ) AS unread_count
  FROM matches m
  JOIN users other ON other.id = CASE WHEN m.user_a_id = $1 THEN m.user_b_id ELSE m.user_a_id END
  LEFT JOIN cities c ON c.id = other.city_id
  LEFT JOIN LATERAL (
    SELECT COALESCE(array_agg(i.name_ru ORDER BY i.name_ru), '{}') AS interests
    FROM user_interests ui
    JOIN interests i ON i.id = ui.interest_id
    WHERE ui.user_id = other.id
  ) oi ON TRUE
  LEFT JOIN LATERAL (
    SELECT count(*)::int AS shared_count
    FROM user_interests ui
    WHERE ui.user_id = other.id
      AND ui.interest_id IN (SELECT interest_id FROM user_interests WHERE user_id = $1)
  ) si ON TRUE
  LEFT JOIN LATERAL (
    SELECT id, sender_id, body, is_system, created_at
    FROM messages
    WHERE match_id = m.id
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  ) lm ON TRUE
`;

function toMatchHeader(row: MatchRow, viewerId: number): MatchHeader {
  const seenAt = row.user_a_id === viewerId ? row.user_a_seen_at : row.user_b_seen_at;
  return {
    id: row.id,
    created_at: row.created_at.toISOString(),
    is_new: seenAt === null,
    user: {
      id: row.user_id,
      name: row.user_name,
      photo_url: row.user_photo_url,
      online: row.online,
      last_seen_at: row.last_seen_at.toISOString(),
    },
    profile: {
      age: row.user_age,
      zodiac: zodiacForBirthDate(row.user_birth_date),
      city: row.user_city,
      gender: row.user_gender,
      goal: row.user_goal,
      about: row.user_about,
      quote: row.user_quote,
      interests: row.user_interests,
      shared_interests_count: row.shared_interests_count,
    },
  };
}

export async function listMatches(userId: number, search?: string): Promise<MatchListItem[]> {
  const pattern = search !== undefined ? `%${escapeLike(search)}%` : null;
  const { rows } = await pool.query<MatchRow>(
    `${MATCH_SELECT}
     WHERE (m.user_a_id = $1 OR m.user_b_id = $1)
       AND (
         $2::text IS NULL
         OR other.name ILIKE $2 ESCAPE '\\'
         OR EXISTS (
           SELECT 1 FROM messages search_msg
           WHERE search_msg.match_id = m.id AND search_msg.body ILIKE $2 ESCAPE '\\'
         )
       )
     ORDER BY m.created_at DESC, m.id DESC`,
    [userId, pattern],
  );

  return rows.map((row) => ({
    ...toMatchHeader(row, userId),
    unread_count: row.unread_count,
    last_message:
      row.last_message_id !== null &&
      row.last_message_body !== null &&
      row.last_message_is_system !== null &&
      row.last_message_created_at !== null &&
      row.last_message_sender_id !== null
        ? {
            id: row.last_message_id,
            sender_id: row.last_message_sender_id,
            body: row.last_message_body,
            is_system: row.last_message_is_system,
            created_at: row.last_message_created_at.toISOString(),
          }
        : null,
  }));
}

export async function getMatch(userId: number, matchId: number): Promise<MatchHeader> {
  const { rows } = await pool.query<MatchRow>(
    `${MATCH_SELECT}
     WHERE m.id = $2 AND (m.user_a_id = $1 OR m.user_b_id = $1)`,
    [userId, matchId],
  );
  const row = rows[0];
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Матч не найден');
  return toMatchHeader(row, userId);
}

export async function markMatchSeen(userId: number, matchId: number): Promise<void> {
  const { rowCount } = await pool.query(
    `UPDATE matches
     SET user_a_seen_at = CASE WHEN user_a_id = $1 THEN now() ELSE user_a_seen_at END,
         user_b_seen_at = CASE WHEN user_b_id = $1 THEN now() ELSE user_b_seen_at END
     WHERE id = $2 AND (user_a_id = $1 OR user_b_id = $1)`,
    [userId, matchId],
  );
  if (!rowCount) throw new AppError(404, 'NOT_FOUND', 'Матч не найден');
}
