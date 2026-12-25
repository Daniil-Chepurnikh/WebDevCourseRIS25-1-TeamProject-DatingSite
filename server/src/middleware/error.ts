import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors.js';

type AsyncRoute = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

export function asyncHandler(fn: AsyncRoute): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

function isPayloadTooLarge(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const candidate = err as { type?: unknown; status?: unknown; statusCode?: unknown };
  return (
    candidate.type === 'entity.too.large' ||
    candidate.status === 413 ||
    candidate.statusCode === 413
  );
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    if (err.retryAfterSeconds !== undefined) {
      res.setHeader('Retry-After', err.retryAfterSeconds);
    }
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (isPayloadTooLarge(err)) {
    res.status(413).json({
      error: { code: 'VALIDATION', message: 'Слишком большое тело запроса' },
    });
    return;
  }
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    res
      .status(422)
      .json({ error: { code: 'VALIDATION', message: issue?.message ?? 'Некорректные данные' } });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(422).json({ error: { code: 'VALIDATION', message: 'Некорректный JSON' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' } });
};
