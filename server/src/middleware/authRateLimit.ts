import type { RequestHandler } from 'express';
import { config } from '../config.js';
import { AppError } from '../errors.js';
import { asyncHandler } from './error.js';
import { consumeAuthRateLimit } from '../services/authRateLimit.js';

export function authRateLimit(
  scope: 'login-ip' | 'register-ip',
  limit: number,
  windowMs: number,
): RequestHandler {
  return asyncHandler(async (req, _res, next) => {
    if (!config.AUTH_RATE_LIMIT_ENABLED) {
      next();
      return;
    }
    const subject = req.ip ?? req.socket.remoteAddress;
    if (!subject) throw new Error('request IP is unavailable');
    const result = await consumeAuthRateLimit(scope, subject, limit, windowMs, windowMs);
    if (result.blocked) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Слишком много попыток. Повторите попытку позже',
        result.retryAfterSeconds,
      );
    }
    next();
  });
}
