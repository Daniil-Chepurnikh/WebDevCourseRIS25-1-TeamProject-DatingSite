import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, createMatch, registerUser, resetDb } from './helpers.js';
import { matchHeaderSchema, matchListSchema } from './schemas.js';

describe('Индекс matches(user_b_id)', () => {
  async function userBIndexes(): Promise<string[]> {
    const result = await pool.query<{ indexdef: string }>(
      `SELECT indexdef FROM pg_indexes
       WHERE schemaname = 'public' AND tablename = 'matches' AND indexname = $1`,
      ['idx_matches_user_b_id'],
    );
    return result.rows.map((row) => row.indexdef);
  }

  it('создаётся миграцией 010 и не дублируется при повторном применении', async () => {
    const applied = await pool.query('SELECT 1 FROM schema_migrations WHERE version = $1', [
      '010_matches_user_b_index.sql',
    ]);
    expect(applied.rowCount).toBe(1);

    const afterMigration = await userBIndexes();
    expect(afterMigration).toHaveLength(1);
    expect(afterMigration[0]).toMatch(/\(user_b_id\)/);

    await pool.query('CREATE INDEX IF NOT EXISTS idx_matches_user_b_id ON matches(user_b_id)');
    expect(await userBIndexes()).toHaveLength(1);
  });
});

describe('GET /api/matches', () => {
  beforeEach(resetDb);

  it('отдаёт матчи с online-статусом и последним сообщением', async () => {
    const a = await registerUser({ name: 'Аня' });
    const b = await registerUser({ name: 'Борис' });
    const matchId = await createMatch(a, b);
    await request(app).post('/api/me/heartbeat').set(authHeader(b.token)).expect(200);

    const res = await request(app).get('/api/matches').set(authHeader(a.token)).expect(200);
    const items = matchListSchema.parse(res.body);

    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe(matchId);
    expect(items[0]?.user.id).toBe(b.id);
    expect(items[0]?.user.online).toBe(true);
    expect(items[0]?.last_message?.is_system).toBe(true);
  });

  it('online = false, если last_seen_at старше 2 минут', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await createMatch(a, b);
    await pool.query("UPDATE users SET last_seen_at = now() - interval '5 minutes' WHERE id = $1", [
      b.id,
    ]);

    const res = await request(app).get('/api/matches').set(authHeader(a.token)).expect(200);
    const items = matchListSchema.parse(res.body);
    expect(items[0]?.user.online).toBe(false);
    expect(items[0]?.user.last_seen_at).toEqual(expect.any(String));
  });

  it('чужие матчи не видны', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const c = await registerUser();
    await createMatch(a, b);

    const res = await request(app).get('/api/matches').set(authHeader(c.token)).expect(200);
    expect(res.body).toEqual([]);
  });

  it('отдаёт анкету партнёра и снимает метку «Новые» только для смотревшего', async () => {
    const a = await registerUser({
      name: 'Аня',
      city_id: 1,
      interest_ids: [2, 3],
      about: 'Люблю кино',
    });
    const b = await registerUser({ name: 'Борис', city_id: 1, interest_ids: [2, 5] });
    const matchId = await createMatch(a, b);

    const before = matchListSchema.parse(
      (await request(app).get('/api/matches').set(authHeader(a.token)).expect(200)).body,
    );
    expect(before[0]?.is_new).toBe(true);
    expect(before[0]?.profile.city).toBe('Москва');
    expect(before[0]?.profile.age).toBe(31);
    expect(before[0]?.profile.zodiac).toEqual(expect.any(String));
    expect(before[0]?.profile.interests).toEqual(['Кино', 'Книги']);
    expect(before[0]?.profile.shared_interests_count).toBe(1);

    await request(app).post(`/api/matches/${matchId}/seen`).set(authHeader(a.token)).expect(200);

    const forA = matchListSchema.parse(
      (await request(app).get('/api/matches').set(authHeader(a.token)).expect(200)).body,
    );
    const forB = matchListSchema.parse(
      (await request(app).get('/api/matches').set(authHeader(b.token)).expect(200)).body,
    );
    expect(forA[0]?.is_new).toBe(false);
    expect(forB[0]?.is_new).toBe(true);
  });

  it('не участнику нельзя отметить матч просмотренным', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const c = await registerUser();
    const matchId = await createMatch(a, b);

    await request(app).post(`/api/matches/${matchId}/seen`).set(authHeader(c.token)).expect(404);
  });

  it('матч без сообщений возвращает last_message: null, метку снимает только отметивший', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);
    await pool.query('DELETE FROM messages WHERE match_id = $1', [matchId]);

    const empty = matchListSchema.parse(
      (await request(app).get('/api/matches').set(authHeader(a.token)).expect(200)).body,
    );
    expect(empty[0]?.last_message).toBeNull();

    await request(app).post(`/api/matches/${matchId}/seen`).set(authHeader(b.token)).expect(200);
    const forA = matchListSchema.parse(
      (await request(app).get('/api/matches').set(authHeader(a.token)).expect(200)).body,
    );
    const forB = matchListSchema.parse(
      (await request(app).get('/api/matches').set(authHeader(b.token)).expect(200)).body,
    );
    expect(forA[0]?.is_new).toBe(true);
    expect(forB[0]?.is_new).toBe(false);
  });

  it('ищет диалоги по имени собеседника и тексту переписки на сервере', async () => {
    const a = await registerUser({ name: 'Аня' });
    const b = await registerUser({ name: 'Борис' });
    const c = await registerUser({ name: 'Вера' });
    const withB = await createMatch(a, b);
    const withC = await createMatch(a, c);
    await request(app)
      .post(`/api/matches/${withB}/messages`)
      .set(authHeader(a.token))
      .send({ body: 'Уникальноеслово в переписке' })
      .expect(201);

    const byName = await request(app)
      .get(`/api/matches?search=${encodeURIComponent('борис')}`)
      .set(authHeader(a.token))
      .expect(200);
    expect(matchListSchema.parse(byName.body).map((m) => m.id)).toEqual([withB]);

    const byText = await request(app)
      .get(`/api/matches?search=${encodeURIComponent('уникальноеслово')}`)
      .set(authHeader(a.token))
      .expect(200);
    expect(matchListSchema.parse(byText.body).map((m) => m.id)).toEqual([withB]);

    const nothing = await request(app)
      .get(`/api/matches?search=${encodeURIComponent('нет такого')}`)
      .set(authHeader(a.token))
      .expect(200);
    expect(nothing.body).toEqual([]);

    const all = await request(app).get('/api/matches').set(authHeader(a.token)).expect(200);
    expect(
      matchListSchema
        .parse(all.body)
        .map((m) => m.id)
        .sort(),
    ).toEqual([withB, withC].sort((x, y) => x - y));
  });
});

describe('GET /api/matches/:id', () => {
  beforeEach(resetDb);

  it('отдаёт шапку чата с собеседником и online', async () => {
    const a = await registerUser({ name: 'Аня' });
    const b = await registerUser({ name: 'Борис' });
    const matchId = await createMatch(a, b);

    const res = await request(app)
      .get(`/api/matches/${matchId}`)
      .set(authHeader(a.token))
      .expect(200);
    const header = matchHeaderSchema.parse(res.body);
    expect(header.user.id).toBe(b.id);
    expect(header.user.name).toBe('Борис');
    expect(header.user.online).toBe(true);
  });

  it('не участнику → 404', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const c = await registerUser();
    const matchId = await createMatch(a, b);

    await request(app).get(`/api/matches/${matchId}`).set(authHeader(c.token)).expect(404);
  });

  it('некорректный id → 422', async () => {
    const a = await registerUser();
    await request(app).get('/api/matches/abc').set(authHeader(a.token)).expect(422);
  });
});
