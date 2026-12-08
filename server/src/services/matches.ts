import { pool } from '../db/pool.js';
import { AppError } from '../errors.js';

export interface MatchUser {
  id: number;
  name: string;
  photo_url: string | null;
  online: boolean;
  last_seen_at: string;
}

export interface MatchHeader {
  id: number;
  created_at: string;
  user: MatchUser;
}

export interface MatchListItem extends MatchHeader {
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
  user_id: number;
  user_name: string;
  user_photo_url: string | null;
  last_seen_at: Date;
  online: boolean;
  last_message_id: number | null;
  last_message_sender_id: number | null;
  last_message_body: string | null;
  last_message_is_system: boolean | null;
  last_message_created_at: Date | null;
}

const MATCH_SELECT = `
  SELECT m.id, m.created_at,
         other.id AS user_id, other.name AS user_name, other.photo_url AS user_photo_url,
         other.last_seen_at,
         (other.last_seen_at > now() - interval '2 minutes') AS online,
         lm.id AS last_message_id, lm.sender_id AS last_message_sender_id,
         lm.body AS last_message_body, lm.is_system AS last_message_is_system,
         lm.created_at AS last_message_created_at
  FROM matches m
  JOIN users other ON other.id = CASE WHEN m.user_a_id = $1 THEN m.user_b_id ELSE m.user_a_id END
  LEFT JOIN LATERAL (
    SELECT id, sender_id, body, is_system, created_at
    FROM messages
    WHERE match_id = m.id
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  ) lm ON TRUE
`;

function toMatchHeader(row: MatchRow): MatchHeader {
  return {
    id: row.id,
    created_at: row.created_at.toISOString(),
    user: {
      id: row.user_id,
      name: row.user_name,
      photo_url: row.user_photo_url,
      online: row.online,
      last_seen_at: row.last_seen_at.toISOString(),
    },
  };
}

export async function listMatches(userId: number): Promise<MatchListItem[]> {
  const { rows } = await pool.query<MatchRow>(
    `${MATCH_SELECT}
     WHERE m.user_a_id = $1 OR m.user_b_id = $1
     ORDER BY m.created_at DESC, m.id DESC`,
    [userId],
  );

  return rows.map((row) => ({
    ...toMatchHeader(row),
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
  return toMatchHeader(row);
}
