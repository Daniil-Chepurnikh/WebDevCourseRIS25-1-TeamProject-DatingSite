import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors.js';
import { verifyToken } from './jwt.js';

declare global {
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}

export function auth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const [scheme, token] = header?.split(' ') ?? [];

  if (scheme !== 'Bearer' || !token) {
    next(new AppError(401, 'UNAUTHORIZED', 'Требуется авторизация'));
    return;
  }

  try {
    req.userId = verifyToken(token);
    next();
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Недействительный токен'));
  }
}

export function requireUserId(req: Request): number {
  if (req.userId === undefined) throw new AppError(401, 'UNAUTHORIZED', 'Требуется авторизация');
  return req.userId;
}
