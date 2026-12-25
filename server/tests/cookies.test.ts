import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('auth cookie в production', () => {
  it('установка и очистка отправляют согласованные атрибуты с Secure', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    const { setAuthCookie, clearAuthCookie } = await import('../src/auth/cookies.js');

    const setCookieHandler: RequestHandler = (_req, res) => {
      setAuthCookie(res, 'token-value');
      res.json({ ok: true });
    };

    const clearCookieHandler: RequestHandler = (_req, res) => {
      clearAuthCookie(res);
      res.json({ ok: true });
    };

    const testApp = express();

    // Test-only Express instance; not exposed to production traffic.
    // codeql[js/missing-rate-limiting]
    testApp.get('/set', setCookieHandler);

    // Test-only Express instance; not exposed to production traffic.
    // codeql[js/missing-rate-limiting]
    testApp.post('/clear', clearCookieHandler);

    const login = await request(testApp).get('/set').expect(200);
    const logout = await request(testApp).post('/clear').expect(200);
    const setCookie = login.headers['set-cookie']?.[0] ?? '';
    const clearCookie = logout.headers['set-cookie']?.[0] ?? '';

    for (const header of [setCookie, clearCookie]) {
      expect(header).toContain('blizko_session=');
      expect(header.toLowerCase()).toContain('httponly');
      expect(header.toLowerCase()).toContain('secure');
      expect(header.toLowerCase()).toContain('samesite=lax');
      expect(header).toContain('Path=/');
    }
    expect(clearCookie).toMatch(/^blizko_session=;/);
    expect(clearCookie.toLowerCase()).toMatch(/expires=thu, 01 jan 1970/);
  });
});
