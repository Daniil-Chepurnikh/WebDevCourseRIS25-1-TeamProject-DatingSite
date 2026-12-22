import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../src/config.js';
import { pool } from '../src/db/pool.js';
import { app, authHeader, registerUser, resetDb } from './helpers.js';
import { errorSchema } from './schemas.js';

describe('инфраструктура HTTP', () => {
  beforeEach(resetDb);

  it('отвечает на health-check и не раскрывает x-powered-by', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(res.headers['x-powered-by']).toBeUndefined();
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
