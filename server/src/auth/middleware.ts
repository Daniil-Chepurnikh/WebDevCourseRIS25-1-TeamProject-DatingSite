import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors.js';
import { readAuthCookie } from './cookies.js';
import { verifyToken } from './jwt.js';

declare global {
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}

export function auth(req: Request, _res: Response, next: NextFunction): void {
  const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? '')?.[1];
  const token = bearer ?? readAuthCookie(req);

  if (!token) {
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
