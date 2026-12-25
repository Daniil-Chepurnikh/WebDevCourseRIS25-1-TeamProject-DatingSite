import express from 'express';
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

    const testApp = express();

    // This Express app exists only for this Supertest case
    // and is never mounted by the production server.
    // codeql[js/missing-rate-limiting] — test-only Express instance, not exposed to real users
    testApp.get('/set', (_req, res) => {
      setAuthCookie(res, 'token-value');
      res.json({ ok: true });
    });

    // codeql[js/missing-rate-limiting] — test-only Express instance, not exposed to real users
    testApp.post('/clear', (_req, res) => {
      clearAuthCookie(res);
      res.json({ ok: true });
    });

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
