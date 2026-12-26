import type { Request, RequestHandler } from 'express';
import rateLimitLib, { MemoryStore } from 'express-rate-limit';
import { AppError } from '../errors.js';

interface RateLimitOptions {
  windowMs: number;
  limit: number;
  key?: (req: Request) => string | null;
}

const stores: MemoryStore[] = [];

export function resetRateLimits(): void {
  for (const store of stores) {
    void store.resetAll();
  }
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  const store = new MemoryStore();
  stores.push(store);

  return rateLimitLib({
    windowMs: options.windowMs,
    limit: options.limit,
    store,
    standardHeaders: false,
    legacyHeaders: false,
    keyGenerator: (req: Request) => {
      const subject = options.key
        ? options.key(req)
        : (req.ip ?? req.socket.remoteAddress ?? 'unknown');
      return subject ?? 'unknown';
    },
    handler: (_req, _res, next) => {
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          'Слишком много запросов. Повторите попытку позже',
          Math.ceil(options.windowMs / 1000),
        ),
      );
    },
  }) as unknown as RequestHandler;
}
