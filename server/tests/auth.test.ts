import { format, subYears } from 'date-fns';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, registerUser, resetDb } from './helpers.js';
import { authResponseSchema, errorSchema } from './schemas.js';

let seq = 0;

function registerBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  seq += 1;
  return {
    email: `new${seq}@example.com`,
    password: 'password123',
    name: 'Новый пользователь',
    birth_date: '1995-05-15',
    ...overrides,
  };
}

function birthDateForAge(age: number): string {
  const currentYear = new Date().getFullYear();
  if (age === 18) return `${currentYear - 18}-01-15`;
  if (age === 100) return `${currentYear - 99}-06-15`;
  const year = currentYear - age;
  return `${year}-06-15`;
}

describe('POST /api/auth/register', () => {
  beforeEach(resetDb);

  it('создаёт пользователя и возвращает JWT', async () => {
    const res = await request(app).post('/api/auth/register').send(registerBody()).expect(201);
    const body = authResponseSchema.parse(res.body);
    expect(body.user.id).toBeGreaterThan(0);
  });

  it('нормализует email: trim + lower case', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(registerBody({ email: '  Mixed@Example.COM ' }))
      .expect(201);
    expect(res.body.user.email).toBe('mixed@example.com');
  });

  it('дубликат email → 409 EMAIL_TAKEN', async () => {
    const body = registerBody({ email: 'dup@example.com' });
    await request(app).post('/api/auth/register').send(body).expect(201);
    const res = await request(app).post('/api/auth/register').send(body).expect(409);
    errorSchema.parse(res.body);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('возраст 18 и 100 принимается', async () => {
    await request(app)
      .post('/api/auth/register')
      .send(registerBody({ birth_date: birthDateForAge(18) }))
      .expect(201);
    await request(app)
      .post('/api/auth/register')
      .send(registerBody({ birth_date: birthDateForAge(100) }))
      .expect(201);
  });

  it('возраст 17 и 101 отклоняется → 422 VALIDATION', async () => {
    for (const age of [17, 101]) {
      const res = await request(app)
        .post('/api/auth/register')
        .send(registerBody({ birth_date: birthDateForAge(age) }))
        .expect(422);
      errorSchema.parse(res.body);
      expect(res.body.error.code).toBe('VALIDATION');
    }
  });

  it('некорректный email → 422', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(registerBody({ email: 'demo.example.com' }))
      .expect(422);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('короткий пароль → 422', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(registerBody({ password: 'short' }))
      .expect(422);
    expect(res.body.error.code).toBe('VALIDATION');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(resetDb);

  it('верный пароль → 200 и JWT', async () => {
    const user = await registerUser({ email: 'login@example.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
    const body = authResponseSchema.parse(res.body);
    expect(body.user.id).toBe(user.id);
  });

  it('неверный пароль → 401 INVALID_CREDENTIALS', async () => {
    const user = await registerUser({ email: 'login@example.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' })
      .expect(401);
    errorSchema.parse(res.body);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('несуществующий email → тот же 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' })
      .expect(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('вход ставит httpOnly-cookie, она пускает в /api/me, logout её сбрасывает', async () => {
    const user = await registerUser({ email: 'cookie@example.com' });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
    const cookie = login.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('blizko_session=');
    expect(cookie.toLowerCase()).toContain('httponly');

    await request(app).get('/api/me').expect(401);
    await request(app).get('/api/me').set('Cookie', cookie.split(';')[0] ?? '').expect(200);

    const logout = await request(app).post('/api/auth/logout').expect(200);
    expect(logout.headers['set-cookie']?.[0] ?? '').toContain('blizko_session=;');
  });
});

describe('GET /api/reference', () => {
  it('отдаёт справочники без авторизации', async () => {
    const res = await request(app).get('/api/reference').expect(200);
    expect(Array.isArray(res.body.cities)).toBe(true);
    expect(Array.isArray(res.body.interests)).toBe(true);
  });
});
