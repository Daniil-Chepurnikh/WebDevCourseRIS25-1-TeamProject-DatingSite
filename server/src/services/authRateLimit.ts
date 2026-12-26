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

const LOGIN_ATTEMPT_LIMIT = 5;
const LOGIN_BLOCK_MS = 15 * 60 * 1000;
const LOGIN_SCOPE = 'login-email';

// Счётчик неудачных проверок логин+пароль ведётся по почте, а не по IP.
// Пятая неудачная проверка ещё отдаёт 401 и временно блокирует почту на 15 минут;
// следующая попытка этой же почты получает 429. Другие почты не затрагиваются.
// Отдельный IP-лимит входа (20 запросов за 15 минут) подключается middleware.
// Старые записи login-blocked-email и login-ip.blocked_email_hash остаются
// в силе, чтобы уже заблокированная почта не разблокировалась сменой ключа.
export async function checkLoginBlock(email: string): Promise<RateLimitDecision> {
  await cleanupExpiredLimits();
  const emailHash = hashSubject(email);
  const { rows } = await pool.query<{ blocked_until: Date }>(
    `SELECT blocked_until FROM auth_rate_limits
     WHERE blocked_until > now()
       AND (
         (scope = $1 AND subject_hash = $2)
         OR (scope = 'login-blocked-email' AND subject_hash = $2)
         OR (scope = 'login-ip' AND blocked_email_hash = $2)
       )
     ORDER BY blocked_until DESC
     LIMIT 1`,
    [LOGIN_SCOPE, emailHash],
  );
  const blockedUntil = rows[0]?.blocked_until ?? null;
  if (!blockedUntil) return { blocked: false, retryAfterSeconds: 0 };
  return decision(blockedUntil, true);
}

export async function recordFailedLogin(email: string): Promise<void> {
  await consumeAuthRateLimit(
    LOGIN_SCOPE,
    email,
    LOGIN_ATTEMPT_LIMIT,
    LOGIN_BLOCK_MS,
    LOGIN_BLOCK_MS,
  );
}

export async function clearLoginFailures(email: string): Promise<void> {
  await pool.query(
    `DELETE FROM auth_rate_limits
     WHERE scope = $1 AND subject_hash = $2
       AND (blocked_until IS NULL OR blocked_until <= now())`,
    [LOGIN_SCOPE, hashSubject(email)],
  );
}
