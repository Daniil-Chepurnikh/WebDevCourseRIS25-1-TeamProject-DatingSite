import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveSeedPassword, seedDemo } from '../seeds/001_demo.js';
import { pool } from '../src/db/pool.js';
import { app, authHeader, resetDb } from './helpers.js';
import { likeResponseSchema, matchListSchema, messageListSchema } from './schemas.js';

const SEED_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? 'test-demo-password';

async function tableCounts() {
  const { rows } = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM users) AS users,
       (SELECT count(*)::int FROM cities) AS cities,
       (SELECT count(*)::int FROM interests) AS interests,
       (SELECT count(*)::int FROM likes) AS likes,
       (SELECT count(*)::int FROM matches) AS matches,
       (SELECT count(*)::int FROM messages) AS messages,
       (SELECT count(*)::int FROM cupid_arrows) AS cupid_arrows,
       (SELECT count(*)::int FROM user_interests) AS user_interests`,
  );
  return rows[0];
}

describe('сиды', () => {
  beforeEach(async () => {
    await resetDb();
    await seedDemo(pool);
  });

  it('идемпотентны: повторный прогон не создаёт дубликатов', async () => {
    const before = await tableCounts();
    await seedDemo(pool);
    expect(await tableCounts()).toEqual(before);
  });

  it('demo лайкает Юлю → матч и системное сообщение', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'demo@example.com', password: SEED_PASSWORD })
      .expect(200);
    const token = login.body.token as string;

    const yulia = await pool.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [
      'yulia@example.com',
    ]);
    const yuliaId = yulia.rows[0]?.id;
    expect(yuliaId).toBeDefined();

    const res = await request(app)
      .post('/api/likes')
      .set(authHeader(token))
      .send({ to_user_id: yuliaId, is_like: true })
      .expect(200);
    const body = likeResponseSchema.parse(res.body);
    expect(body.match).not.toBeNull();
    if (body.match === null) throw new Error('Expected the like to create a match');
    const matchId = body.match.id;

    const history = await request(app)
      .get(`/api/matches/${matchId}/messages`)
      .set(authHeader(token))
      .expect(200);
    const messages = messageListSchema.parse(history.body);
    expect(
      messages.filter((m) => m.is_system && m.body === 'У вас взаимная симпатия'),
    ).toHaveLength(1);

    const matches = await request(app).get('/api/matches').set(authHeader(token)).expect(200);
    expect(matchListSchema.parse(matches.body).some((m) => m.id === matchId)).toBe(true);
  });

  it('демо-аккаунт имеет взаимные пары для «Симпатий» и «У костра»', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'demo@example.com', password: SEED_PASSWORD })
      .expect(200);
    const matches = matchListSchema.parse(
      (
        await request(app)
          .get('/api/matches')
          .set(authHeader(login.body.token as string))
          .expect(200)
      ).body,
    );
    expect(matches).toHaveLength(3);
    expect(matches.map((m) => m.user.name).sort()).toEqual(['Анна', 'Игорь', 'Мария']);
    expect(matches.every((m) => m.last_message?.is_system === false)).toBe(true);

    const yulia = await request(app)
      .post('/api/auth/login')
      .send({ email: 'yulia@example.com', password: SEED_PASSWORD })
      .expect(200);
    const yuliaMatches = await request(app)
      .get('/api/matches')
      .set(authHeader(yulia.body.token as string))
      .expect(200);
    expect(yuliaMatches.body).toEqual([]);
  });

  it('демо-аккаунты не входят со старым паролем из исходников', async () => {
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'demo@example.com', password: 'demo1234' })
      .expect(401);
  });
});

describe('защита сидов', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalPassword = process.env.SEED_DEMO_PASSWORD;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    if (originalPassword === undefined) delete process.env.SEED_DEMO_PASSWORD;
    else process.env.SEED_DEMO_PASSWORD = originalPassword;
  });

  it('запрещены в production', async () => {
    process.env.NODE_ENV = 'production';
    await expect(seedDemo(pool)).rejects.toThrow('production');
  });

  it('пароль демо берётся из окружения и не короче 8 символов', () => {
    process.env.SEED_DEMO_PASSWORD = 'short';
    expect(() => resolveSeedPassword()).toThrow('SEED_DEMO_PASSWORD');
    expect(resolveSeedPassword('custom-demo-pass')).toBe('custom-demo-pass');
  });

  it('без переменной окружения генерирует случайный пароль', () => {
    delete process.env.SEED_DEMO_PASSWORD;
    const first = resolveSeedPassword();
    const second = resolveSeedPassword();
    expect(first.length).toBeGreaterThanOrEqual(8);
    expect(first).not.toBe(second);
    expect(first).not.toBe('demo1234');
  });
});
