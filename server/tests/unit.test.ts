import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { TOKEN_ISSUER, signToken, verifyToken } from '../src/auth/jwt.js';
import { config } from '../src/config.js';
import { requireUserId } from '../src/auth/middleware.js';
import { pool } from '../src/db/pool.js';
import { AppError } from '../src/errors.js';
import { authRateLimit } from '../src/middleware/authRateLimit.js';
import { errorHandler } from '../src/middleware/error.js';
import { consumeAuthRateLimit } from '../src/services/authRateLimit.js';
import { zodiacForBirthDate } from '../src/zodiac.js';
import { resetDb } from './helpers.js';

const rateLimitTest = config.AUTH_RATE_LIMIT_ENABLED ? it : it.skip;

function mockResponse() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    setHeader: vi.fn(),
  };
  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

describe('zodiacForBirthDate', () => {
  it('определяет все 12 знаков на границах периодов', () => {
    const cases: Array<[string, string]> = [
      ['1990-03-21', 'Овен'],
      ['1990-04-19', 'Овен'],
      ['1990-04-20', 'Телец'],
      ['1990-05-20', 'Телец'],
      ['1990-05-21', 'Близнецы'],
      ['1990-06-21', 'Близнецы'],
      ['1990-06-22', 'Рак'],
      ['1990-07-22', 'Рак'],
      ['1990-07-23', 'Лев'],
      ['1990-08-22', 'Лев'],
      ['1990-08-23', 'Дева'],
      ['1990-09-22', 'Дева'],
      ['1990-09-23', 'Весы'],
      ['1990-10-22', 'Весы'],
      ['1990-10-23', 'Скорпион'],
      ['1990-11-21', 'Скорпион'],
      ['1990-11-22', 'Стрелец'],
      ['1990-12-21', 'Стрелец'],
      ['1990-12-22', 'Козерог'],
      ['1991-01-19', 'Козерог'],
      ['1991-01-20', 'Водолей'],
      ['1991-02-18', 'Водолей'],
      ['1991-02-19', 'Рыбы'],
      ['1991-03-20', 'Рыбы'],
    ];
    for (const [birthDate, expected] of cases) {
      expect(zodiacForBirthDate(birthDate), birthDate).toBe(expected);
    }
  });

  it('возвращает null для некорректного формата и несуществующих дат', () => {
    for (const value of [
      '',
      'not-a-date',
      '1990-1-1',
      '1990-13-01',
      '1990-00-10',
      '1990-01-00',
      '1990-02-30',
      '1991-02-29',
      '2000-02-29',
    ]) {
      const expected = value === '2000-02-29' ? 'Рыбы' : null;
      expect(zodiacForBirthDate(value), value).toBe(expected);
    }
  });
});

describe('JWT', () => {
  it('signToken и verifyToken возвращают id пользователя', () => {
    expect(verifyToken(signToken(42))).toBe(42);
  });

  it('отклоняет некорректные payload и неверную подпись или issuer', () => {
    const secret = process.env.JWT_SECRET as string;
    const options = { algorithm: 'HS256' as const, expiresIn: 3600, issuer: TOKEN_ISSUER };
    const tokens = [
      jwt.sign({ role: 'admin' }, secret, options),
      jwt.sign({ sub: 'abc' }, secret, options),
      jwt.sign({ sub: '0' }, secret, options),
      jwt.sign({ sub: '1.5' }, secret, options),
      jwt.sign('string-payload', secret, { algorithm: 'HS256' }),
      jwt.sign({ sub: '1' }, 'wrong-secret-at-least-16-chars', options),
      jwt.sign({ sub: '1' }, secret, { ...options, issuer: 'other-database' }),
    ];
    for (const token of tokens) {
      expect(() => verifyToken(token)).toThrow();
    }
  });
});

describe('requireUserId', () => {
  it('возвращает id из запроса или бросает 401 UNAUTHORIZED', () => {
    expect(requireUserId({ userId: 7 } as Request)).toBe(7);
    expect(() => requireUserId({} as Request)).toThrow(AppError);
    try {
      requireUserId({} as Request);
    } catch (error) {
      expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    }
  });
});

describe('errorHandler', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('для пустого ZodError отдаёт 422 с общим сообщением', () => {
    const res = mockResponse();
    const next = vi.fn();

    errorHandler(new ZodError([]), {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'VALIDATION', message: 'Некорректные данные' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('для неизвестной ошибки отдаёт 500 без раскрытия деталей', () => {
    const res = mockResponse();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    errorHandler(new Error('secret failure'), {} as Request, res, vi.fn());

    expect(consoleError).toHaveBeenCalledOnce();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' },
    });
  });
});

describe('authRateLimit middleware', () => {
  beforeEach(resetDb);

  rateLimitTest('использует адрес сокета как запасной и отклоняет запрос без IP', async () => {
    const middleware = authRateLimit('login-ip', 5, 60_000);
    const res = mockResponse();

    const nextFromSocket = vi.fn();
    middleware(
      { ip: undefined, socket: { remoteAddress: '127.0.0.3' } } as unknown as Request,
      res,
      nextFromSocket,
    );
    await vi.waitFor(() => expect(nextFromSocket).toHaveBeenCalled());
    expect(nextFromSocket).toHaveBeenCalledWith();

    const nextWithoutIp = vi.fn();
    middleware(
      { ip: undefined, socket: { remoteAddress: undefined } } as unknown as Request,
      res,
      nextWithoutIp,
    );
    await vi.waitFor(() => expect(nextWithoutIp).toHaveBeenCalled());
    expect(nextWithoutIp.mock.calls[0]?.[0]).toEqual(new Error('request IP is unavailable'));
  });
});

describe('consumeAuthRateLimit', () => {
  beforeEach(resetDb);

  it('пробрасывает ошибку очистки и повторяет очистку при следующем вызове', async () => {
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60 * 60 * 1000 + 1);
    const spy = vi.spyOn(pool, 'query').mockRejectedValueOnce(new Error('cleanup failed'));
    try {
      await expect(
        consumeAuthRateLimit('test-scope', 'subject', 5, 60_000, 60_000),
      ).rejects.toThrow('cleanup failed');
    } finally {
      spy.mockRestore();
      nowSpy.mockRestore();
    }

    await expect(consumeAuthRateLimit('test-scope', 'subject', 5, 60_000, 60_000)).resolves.toEqual(
      { blocked: false, retryAfterSeconds: 0 },
    );
  });
});
