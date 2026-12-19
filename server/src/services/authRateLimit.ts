import { createHmac } from 'node:crypto';
import { config } from '../config.js';
import { pool } from '../db/pool.js';

export interface RateLimitDecision {
  blocked: boolean;
  retryAfterSeconds: number;
}

const cleanupIntervalMs = 60 * 60 * 1000;
const retentionMs = 24 * 60 * 60 * 1000;
let lastCleanupAt = 0;

function hashSubject(subject: string): string {
  return createHmac('sha256', config.JWT_SECRET).update(subject).digest('hex');
}

async function cleanupExpiredLimits(): Promise<void> {
  const now = Date.now();
  if (now - lastCleanupAt < cleanupIntervalMs) return;

  lastCleanupAt = now;
  try {
    await pool.query(
      `DELETE FROM auth_rate_limits
       WHERE updated_at < now() - ($1::double precision * INTERVAL '1 millisecond')`,
      [retentionMs],
    );
  } catch (error) {
    lastCleanupAt = 0;
    throw error;
  }
}

function decision(blockedUntil: Date | null, blocked: boolean): RateLimitDecision {
  const retryAfterSeconds =
    blockedUntil === null
      ? 0
      : Math.max(1, Math.ceil((blockedUntil.getTime() - Date.now()) / 1000));
  return { blocked, retryAfterSeconds };
}

export async function consumeAuthRateLimit(
  scope: string,
  subject: string,
  limit: number,
  windowMs: number,
  blockMs: number,
): Promise<RateLimitDecision> {
  await cleanupExpiredLimits();
  const { rows } = await pool.query<{ blocked_until: Date | null; blocked: boolean }>(
    `INSERT INTO auth_rate_limits (scope, subject_hash, attempts, window_started_at, blocked_until, updated_at)
     VALUES (
       $1, $2, 1, now(),
       CASE WHEN $4 <= 1
         THEN now() + ($5::double precision * INTERVAL '1 millisecond')
         ELSE NULL
       END,
       now()
     )
     ON CONFLICT (scope, subject_hash) DO UPDATE SET
       attempts = CASE
         WHEN auth_rate_limits.blocked_until > now() THEN auth_rate_limits.attempts
         WHEN auth_rate_limits.window_started_at <= now() - ($3::double precision * INTERVAL '1 millisecond') THEN 1
         ELSE auth_rate_limits.attempts + 1
       END,
       window_started_at = CASE
         WHEN auth_rate_limits.blocked_until > now() THEN auth_rate_limits.window_started_at
         WHEN auth_rate_limits.window_started_at <= now() - ($3::double precision * INTERVAL '1 millisecond') THEN now()
         ELSE auth_rate_limits.window_started_at
       END,
       blocked_until = CASE
         WHEN auth_rate_limits.blocked_until > now() THEN auth_rate_limits.blocked_until
         WHEN auth_rate_limits.window_started_at <= now() - ($3::double precision * INTERVAL '1 millisecond')
           THEN CASE WHEN 1 >= $4
             THEN now() + ($5::double precision * INTERVAL '1 millisecond')
             ELSE NULL
           END
         WHEN auth_rate_limits.attempts + 1 >= $4
           THEN now() + ($5::double precision * INTERVAL '1 millisecond')
         ELSE NULL
       END,
       updated_at = CASE
         WHEN auth_rate_limits.blocked_until > now() THEN auth_rate_limits.updated_at
         ELSE now()
       END
     RETURNING blocked_until, COALESCE(blocked_until > now(), FALSE) AS blocked`,
    [scope, hashSubject(subject), windowMs, limit, blockMs],
  );
  const row = rows[0];
  if (!row) throw new Error('rate limit update returned no rows');
  return decision(row.blocked_until, row.blocked);
}

export async function isLoginLocked(email: string): Promise<RateLimitDecision> {
  await cleanupExpiredLimits();
  const { rows } = await pool.query<{ blocked_until: Date | null; blocked: boolean }>(
    `SELECT blocked_until, COALESCE(blocked_until > now(), FALSE) AS blocked
     FROM auth_rate_limits
     WHERE scope = 'login-email' AND subject_hash = $1`,
    [hashSubject(email)],
  );
  const row = rows[0];
  return decision(row?.blocked_until ?? null, row?.blocked ?? false);
}

export async function recordFailedLogin(email: string): Promise<RateLimitDecision> {
  return consumeAuthRateLimit('login-email', email, 5, 15 * 60 * 1000, 15 * 60 * 1000);
}

export async function clearLoginFailures(email: string): Promise<void> {
  await pool.query('DELETE FROM auth_rate_limits WHERE scope = $1 AND subject_hash = $2', [
    'login-email',
    hashSubject(email),
  ]);
}
