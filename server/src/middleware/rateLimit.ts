import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors.js';

interface RateLimitOptions {
  windowMs: number;
  limit: number;
  key?: (req: Request) => string | null;
}

interface Entry {
  count: number;
  resetAt: number;
}

const buckets: Array<Map<string, Entry>> = [];

export function resetRateLimits(): void {
  for (const bucket of buckets) bucket.clear();
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  const hits = new Map<string, Entry>();
  buckets.push(hits);

  return (req, _res, next) => {
    const now = Date.now();
    if (hits.size > 10000) {
      for (const [key, entry] of hits) {
        if (entry.resetAt <= now) hits.delete(key);
      }
    }

    const subject = options.key ? options.key(req) : (req.ip ?? req.socket.remoteAddress ?? null);
    if (!subject) {
      next(new Error('request IP is unavailable'));
      return;
    }
    const key = `${req.baseUrl}${req.path}:${subject}`;
    const current = hits.get(key);
    if (!current || current.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    current.count += 1;
    if (current.count >= options.limit) {
      const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          'Слишком много запросов. Повторите попытку позже',
          retryAfterSeconds,
        ),
      );
      return;
    }

    next();
  };
}
