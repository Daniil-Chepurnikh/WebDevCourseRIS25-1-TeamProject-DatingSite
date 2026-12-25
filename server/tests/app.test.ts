import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../src/config.js';
import { pool } from '../src/db/pool.js';
import { securityHeaders } from '../src/middleware/securityHeaders.js';
import { app, authHeader, registerUser, resetDb } from './helpers.js';
import { errorSchema } from './schemas.js';

describe('инфраструктура HTTP', () => {
  beforeEach(resetDb);

  it('отвечает на health-check и не раскрывает x-powered-by', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('выставляет базовые security-заголовки для ответов API', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['permissions-policy']).toBe(
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    );
    expect(res.headers['strict-transport-security']).toBeUndefined();

    const missing = await request(app).get('/api/unknown').expect(404);
    expect(missing.headers['x-content-type-options']).toBe('nosniff');
  });

  it('не отправляет HSTS в production по обычному HTTP, но отправляет по HTTPS', async () => {
    const httpApp = express();
    httpApp.use(securityHeaders({ production: true }));
    httpApp.get('/', (_req, res) => res.json({ ok: true }));
    const insecure = await request(httpApp).get('/').expect(200);
    expect(insecure.headers['strict-transport-security']).toBeUndefined();

    const proxiedApp = express();
    proxiedApp.set('trust proxy', 1);
    proxiedApp.use(securityHeaders({ production: true }));
    proxiedApp.get('/', (_req, res) => res.json({ ok: true }));
    const secure = await request(proxiedApp).get('/').set('X-Forwarded-Proto', 'https').expect(200);
    expect(secure.headers['strict-transport-security']).toBe('max-age=31536000');
  });

  it('слишком большое JSON-тело → 413 в едином формате ошибки', async () => {
    const body = JSON.stringify({
      email: 'user@example.com',
      password: 'x'.repeat(110 * 1024),
    });
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send(body)
      .expect(413);
    expect(errorSchema.parse(res.body).error).toEqual({
      code: 'VALIDATION',
      message: 'Слишком большое тело запроса',
    });
  });

  it('JSON допустимого размера продолжает обрабатываться штатно', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'x'.repeat(50 * 1024) })
      .expect(422);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('настраивает CORS только для разрешённого origin и обрабатывает preflight', async () => {
    const preflight = await request(app)
      .options('/api/me')
      .set('Origin', config.CORS_ORIGIN)
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'Content-Type')
      .expect(204);

    expect(preflight.headers['access-control-allow-origin']).toBe(config.CORS_ORIGIN);
    expect(preflight.headers['access-control-allow-credentials']).toBe('true');
    expect(preflight.headers.vary).toBe('Origin');
    expect(preflight.headers['access-control-allow-methods']).toContain('PATCH');
    expect(preflight.headers['access-control-allow-headers']).toBe('Authorization, Content-Type');

    const foreign = await request(app)
      .get('/api/health')
      .set('Origin', 'https://foreign.example')
      .expect(200);
    expect(foreign.headers['access-control-allow-origin']).toBeUndefined();
    expect(foreign.headers.vary).toBe('Origin');
  });

  it('неизвестный маршрут → 404 NOT_FOUND', async () => {
    const res = await request(app).get('/api/unknown').expect(404);
    expect(errorSchema.parse(res.body).error).toEqual({
      code: 'NOT_FOUND',
      message: 'Маршрут не найден',
    });
  });

  it('некорректный JSON → 422 VALIDATION без утечки стека', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(422);
    expect(res.body).toEqual({
      error: { code: 'VALIDATION', message: 'Некорректный JSON' },
    });
  });

  it('ошибка БД → 500 INTERNAL без деталей исключения', async () => {
    const user = await registerUser();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const querySpy = vi
      .spyOn(pool, 'query')
      .mockRejectedValueOnce(new Error('secret database failure'));

    try {
      const res = await request(app).get('/api/me').set(authHeader(user.token)).expect(500);
      expect(res.body).toEqual({
        error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' },
      });
      expect(JSON.stringify(res.body)).not.toContain('secret');
      expect(consoleError).toHaveBeenCalledOnce();
    } finally {
      querySpy.mockRestore();
      consoleError.mockRestore();
    }
  });
});
