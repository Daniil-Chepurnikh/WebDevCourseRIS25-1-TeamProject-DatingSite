import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { config } from '../src/config.js';
import { pool } from '../src/db/pool.js';
import { register } from '../src/services/auth.js';
import { app, authHeader, registerUser, resetDb } from './helpers.js';
import { authResponseSchema, errorSchema } from './schemas.js';

const rateLimitTest = config.AUTH_RATE_LIMIT_ENABLED ? it : it.skip;

let seq = 0;

function registerBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  seq += 1;
  return {
    email: `new${seq}@example.com`,
    password: 'password123',
    name: 'Новый пользователь',
    birth_date: '1995-05-15',
    gender: 'female',
    looking_for: 'all',
    goal: 'relationships',
    ...overrides,
  };
}

function birthDateForAge(age: number): string {
  const today = new Date();
  const year = today.getUTCFullYear() - age;
  const month = today.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(today.getUTCDate(), lastDay);
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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

  it('дубликат email → 409 EMAIL_TAKEN без учёта регистра', async () => {
    const body = registerBody({ email: 'dup@example.com' });
    await request(app).post('/api/auth/register').send(body).expect(201);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, email: '  DUP@Example.COM ' })
      .expect(409);
    errorSchema.parse(res.body);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('хранит только argon2id-хеш пароля и не возвращает его в ответах', async () => {
    const body = registerBody({ email: 'hash@example.com', password: 'very-secret-password' });
    const res = await request(app).post('/api/auth/register').send(body).expect(201);
    const parsed = authResponseSchema.parse(res.body);
    expect(Object.keys(parsed.user).sort()).toEqual(['email', 'id', 'name']);
    expect(JSON.stringify(res.body)).not.toContain(body.password);
    expect(JSON.stringify(res.body)).not.toContain('password_hash');
    const cookie = res.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('blizko_session=');
    expect(cookie.toLowerCase()).toContain('httponly');
    expect(cookie.toLowerCase()).toContain('samesite=lax');
    expect(cookie).toContain('Path=/');

    const stored = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [res.body.user.id],
    );
    const hash = stored.rows[0]?.password_hash ?? '';
    expect(hash).not.toBe('very-secret-password');
    expect(hash).toMatch(/^\$argon2id\$/);

    const me = await request(app).get('/api/me').set(authHeader(res.body.token)).expect(200);
    expect(me.body).not.toHaveProperty('password_hash');
    expect(JSON.stringify(me.body)).not.toContain('very-secret-password');
  });

  rateLimitTest('ограничивает частоту попыток регистрации по IP', async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await request(app).post('/api/auth/register').send({}).expect(422);
    }
    const res = await request(app).post('/api/auth/register').send({}).expect(429);
    errorSchema.parse(res.body);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('возраст 18 и 100 принимается', async () => {
    const res18 = await request(app)
      .post('/api/auth/register')
      .send(registerBody({ birth_date: birthDateForAge(18) }))
      .expect(201);
    const res100 = await request(app)
      .post('/api/auth/register')
      .send(registerBody({ birth_date: birthDateForAge(100) }))
      .expect(201);

    const me18 = await request(app).get('/api/me').set(authHeader(res18.body.token)).expect(200);
    expect(me18.body.birth_date).toBe(birthDateForAge(18));
    const me100 = await request(app).get('/api/me').set(authHeader(res100.body.token)).expect(200);
    expect(me100.body.birth_date).toBe(birthDateForAge(100));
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

  it('за день до 18-летия регистрация отклоняется', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const birthDate = [
      tomorrow.getFullYear() - 18,
      String(tomorrow.getMonth() + 1).padStart(2, '0'),
      String(tomorrow.getDate()).padStart(2, '0'),
    ].join('-');
    const res = await request(app)
      .post('/api/auth/register')
      .send(registerBody({ birth_date: birthDate }))
      .expect(422);
    expect(res.body.error.code).toBe('VALIDATION');
    expect(res.body.error.message).toContain('от 18 до 100 лет');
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

  it('отклоняет несуществующую дату, отсутствующие поля и неизвестные справочники', async () => {
    await request(app)
      .post('/api/auth/register')
      .send(registerBody({ birth_date: '2024-02-30' }))
      .expect(422);
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'missing@example.com', password: 'password123' })
      .expect(422);
    await request(app)
      .post('/api/auth/register')
      .send(registerBody({ city_id: 999 }))
      .expect(422);
    await request(app)
      .post('/api/auth/register')
      .send(registerBody({ interest_ids: [999] }))
      .expect(422);
  });

  it('минимальная анкета сохраняется с пустыми необязательными полями', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'minimal@example.com',
        password: 'password123',
        name: '  Минимальная анкета  ',
        birth_date: '1995-05-15',
        looking_for: 'all',
        goal: 'relationships',
        gender: null,
        city_id: null,
      })
      .expect(201);

    const me = await request(app).get('/api/me').set(authHeader(res.body.token)).expect(200);
    expect(me.body).toMatchObject({
      name: 'Минимальная анкета',
      email: 'minimal@example.com',
      phone: null,
      gender: null,
      about: null,
      quote: null,
      photo_url: null,
      city: null,
      interests: [],
    });
  });

  it('отклоняет значения вне допустимых границ полей', async () => {
    const cases: Array<Record<string, unknown>> = [
      { name: '   ' },
      { name: 'Имя'.repeat(40) },
      { password: 'x'.repeat(129) },
      { phone: '89991234567' },
    ];
    for (const overrides of cases) {
      const res = await request(app)
        .post('/api/auth/register')
        .send(registerBody(overrides))
        .expect(422);
      expect(res.body.error.code).toBe('VALIDATION');
    }
  });

  it('отклоняет слишком длинные about и quote', async () => {
    for (const overrides of [{ about: 'x'.repeat(2001) }, { quote: 'x'.repeat(201) }]) {
      const res = await request(app)
        .post('/api/auth/register')
        .send(registerBody(overrides))
        .expect(422);
      expect(res.body.error.code).toBe('VALIDATION');
    }
  });

  it('сервис регистрации преобразует нарушение CHECK БД в 422 VALIDATION и откатывает транзакцию', async () => {
    await expect(
      register({
        email: 'db-check@example.com',
        password: 'password123',
        name: 'Проверка БД',
        birth_date: birthDateForAge(17),
        gender: 'female',
        looking_for: 'all',
        goal: 'relationships',
        interest_ids: [],
      }),
    ).rejects.toMatchObject({
      status: 422,
      code: 'VALIDATION',
      message: 'Некорректные данные профиля',
    });

    const { rows } = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM users',
    );
    expect(rows[0]?.count).toBe(0);
  });

  it('одновременная регистрация одного email создаёт только одного пользователя', async () => {
    const input = {
      email: 'race@example.com',
      password: 'password123',
      name: 'Гонка',
      birth_date: '1995-05-15',
      gender: 'female' as const,
      looking_for: 'all' as const,
      goal: 'relationships' as const,
      interest_ids: [],
    };
    const results = await Promise.allSettled([register(input), register(input)]);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toMatchObject({
      status: 409,
      code: 'EMAIL_TAKEN',
    });
    const { rows } = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM users',
    );
    expect(rows[0]?.count).toBe(1);
  });

  it('сохраняет необязательные поля анкеты и нормализует набор интересов', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(
        registerBody({
          phone: '+79991234567',
          city_id: 1,
          gender: 'female',
          about: 'Учебная анкетная информация',
          quote: 'Открыта к общению',
          looking_for: 'all',
          goal: 'friends',
          photo_url: null,
          interest_ids: [3, 3, 4],
        }),
      )
      .expect(201);

    expect(res.body.user.id).toBeGreaterThan(0);
    const me = await request(app).get('/api/me').set(authHeader(res.body.token)).expect(200);
    expect(me.body).toMatchObject({
      phone: '+79991234567',
      gender: 'female',
      about: 'Учебная анкетная информация',
      quote: 'Открыта к общению',
      looking_for: 'all',
      goal: 'friends',
      city: { id: 1 },
    });
    expect(me.body.interests.map((item: { id: number }) => item.id)).toEqual([3, 4]);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(resetDb);

  it('верный пароль → 200 и JWT, email нормализуется', async () => {
    const user = await registerUser({ email: 'login@example.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: '  LOGIN@Example.COM ', password: user.password })
      .expect(200);
    const body = authResponseSchema.parse(res.body);
    expect(body.user.id).toBe(user.id);
    expect(body.user.email).toBe('login@example.com');
    expect(JSON.stringify(res.body)).not.toContain('password_hash');
  });

  it('неверный пароль → 401 INVALID_CREDENTIALS с единым сообщением', async () => {
    const user = await registerUser({ email: 'login@example.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' })
      .expect(401);
    errorSchema.parse(res.body);
    expect(res.body.error).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Неверная почта или пароль',
    });
  });

  it('несуществующий email → тот же 401 и то же сообщение', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' })
      .expect(401);
    errorSchema.parse(res.body);
    expect(res.body.error).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Неверная почта или пароль',
    });
  });

  rateLimitTest('успешный вход очищает счётчик неудачных попыток', async () => {
    const user = await registerUser({ email: 'clear@example.com' });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'wrong-password' })
        .expect(401);
    }
    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'wrong-password' })
        .expect(401);
    }
    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
  });

  rateLimitTest('блокировка входа снимается через 15 минут', async () => {
    const user = await registerUser({ email: 'expired@example.com' });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'wrong-password' })
        .expect(401);
    }
    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(429);

    await pool.query(
      `UPDATE auth_rate_limits
       SET blocked_until = now() - interval '1 second',
           window_started_at = now() - interval '25 hours',
           updated_at = now() - interval '25 hours'
       WHERE scope = 'login-email'`,
    );

    const retry = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' })
      .expect(401);
    expect(retry.body.error.message).toBe('Неверная почта или пароль');
    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
  });

  rateLimitTest(
    'после 5 неудачных проверок блокирует только эту почту на 15 минут и пускает другие аккаунты',
    async () => {
      const locked = await registerUser({ email: 'locked@example.com' });
      const other = await registerUser({ email: 'other@example.com' });
      const attempts = [
        { email: locked.email, password: 'wrong-1' },
        { email: 'unknown-1@example.com', password: 'wrong-2' },
        { email: locked.email, password: 'wrong-3' },
        { email: 'unknown-2@example.com', password: 'wrong-4' },
        { email: locked.email, password: 'wrong-5' },
        { email: other.email, password: 'wrong-6' },
        { email: locked.email, password: 'wrong-7' },
        { email: locked.email, password: 'wrong-8' },
      ];
      for (const body of attempts) {
        const failed = await request(app).post('/api/auth/login').send(body).expect(401);
        expect(failed.body.error.message).toBe('Неверная почта или пароль');
      }

      const blocked = await request(app)
        .post('/api/auth/login')
        .send({ email: locked.email, password: locked.password })
        .expect(429);
      expect(blocked.body.error).toEqual({
        code: 'RATE_LIMITED',
        message: 'Слишком много попыток. Повторите попытку позже',
      });
      const retryAfter = Number(blocked.headers['retry-after']);
      expect(retryAfter).toBeGreaterThan(840);
      expect(retryAfter).toBeLessThanOrEqual(900);

      await request(app)
        .post('/api/auth/login')
        .send({ email: other.email, password: other.password })
        .expect(200);
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'unknown-1@example.com', password: 'wrong-again' })
        .expect(401);

      const stored = await pool.query<{ attempts: number; scope: string }>(
        'SELECT attempts, scope FROM auth_rate_limits WHERE scope = $1',
        ['login-email'],
      );
      expect(stored.rows).toEqual(
        expect.arrayContaining([expect.objectContaining({ attempts: 5, scope: 'login-email' })]),
      );
    },
  );

  it('некорректные поля входа не тратят попытки проверки логин+пароль', async () => {
    for (let attempt = 0; attempt < 7; attempt += 1) {
      await request(app).post('/api/auth/login').send({}).expect(422);
    }
    const emailAttempts = await pool.query(
      "SELECT 1 FROM auth_rate_limits WHERE scope = 'login-email'",
    );
    expect(emailAttempts.rowCount).toBe(0);
  });

  rateLimitTest('ограничивает частоту попыток входа по IP: 20 запросов за 15 минут', async () => {
    for (let attempt = 0; attempt < 19; attempt += 1) {
      await request(app).post('/api/auth/login').send({}).expect(422);
    }
    const blocked = await request(app).post('/api/auth/login').send({}).expect(429);
    errorSchema.parse(blocked.body);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    const retryAfter = Number(blocked.headers['retry-after']);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(900);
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
    expect(cookie.toLowerCase()).toContain('samesite=lax');
    expect(cookie).toContain('Path=/');
    expect(cookie.toLowerCase()).not.toContain('secure');

    await request(app).get('/api/me').expect(401);
    await request(app)
      .get('/api/me')
      .set('Cookie', cookie.split(';')[0] ?? '')
      .expect(200);

    const logout = await request(app).post('/api/auth/logout').expect(200);
    const clearCookie = logout.headers['set-cookie']?.[0] ?? '';
    expect(clearCookie).toMatch(/^blizko_session=;/);
    expect(clearCookie.toLowerCase()).toContain('httponly');
    expect(clearCookie.toLowerCase()).toContain('samesite=lax');
    expect(clearCookie).toContain('Path=/');
    expect(clearCookie.toLowerCase()).toMatch(/expires=thu, 01 jan 1970/);
    expect(clearCookie.toLowerCase()).not.toContain('secure');
  });
});

describe('GET /api/reference', () => {
  it('отдаёт справочники городов и интересов без авторизации', async () => {
    const res = await request(app).get('/api/reference').expect(200);
    expect(Array.isArray(res.body.cities)).toBe(true);
    expect(Array.isArray(res.body.interests)).toBe(true);
    expect(res.body.cities.map((city: { name_ru: string }) => city.name_ru)).toEqual(
      expect.arrayContaining(['Москва', 'Санкт-Петербург', 'Казань']),
    );
    expect(res.body.interests.map((interest: { name_ru: string }) => interest.name_ru)).toEqual(
      expect.arrayContaining(['Музыка', 'Книги', 'Спорт']),
    );
  });
});
