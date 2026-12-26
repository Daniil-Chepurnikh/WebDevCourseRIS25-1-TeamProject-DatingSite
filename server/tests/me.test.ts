import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { TOKEN_ISSUER } from '../src/auth/jwt.js';
import { pool } from '../src/db/pool.js';
import { app, authHeader, CITY, INTEREST, registerUser, resetDb } from './helpers.js';
import { errorSchema, meSchema } from './schemas.js';

describe('GET /api/me', () => {
  beforeEach(resetDb);

  it('возвращает профиль, город и интересы', async () => {
    const user = await registerUser({
      city_id: CITY.moscow,
      interest_ids: [INTEREST.travel, INTEREST.music],
    });

    const res = await request(app).get('/api/me').set(authHeader(user.token)).expect(200);
    const body = meSchema.parse(res.body);
    expect(body.id).toBe(user.id);
    expect(body.city?.name_ru).toBe('Москва');
    expect(body.interests.map((i) => i.id)).toEqual([INTEREST.music, INTEREST.travel]);
  });

  it('удалённый пользователь с валидным токеном получает 404', async () => {
    const user = await registerUser();
    await pool.query('DELETE FROM users WHERE id = $1', [user.id]);

    const res = await request(app).get('/api/me').set(authHeader(user.token)).expect(404);
    expect(errorSchema.parse(res.body).error.code).toBe('NOT_FOUND');
  });

  it('cookie без сессии игнорируется → 401', async () => {
    await request(app).get('/api/me').set('Cookie', 'theme=dark; other=value').expect(401);
  });
});

describe('PATCH /api/me', () => {
  beforeEach(resetDb);

  it('обновляет поля профиля и интересы', async () => {
    const user = await registerUser({ interest_ids: [INTEREST.sport] });

    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ name: 'Новое имя', is_hidden: true, interest_ids: [INTEREST.books, INTEREST.art] })
      .expect(200);

    const body = meSchema.parse(res.body);
    expect(body.name).toBe('Новое имя');
    expect(body.is_hidden).toBe(true);
    expect(body.interests.map((i) => i.id)).toEqual([INTEREST.books, INTEREST.art]);
  });

  it('меняет город и сохраняет его при повторном GET, затем очищает', async () => {
    const user = await registerUser({ city_id: CITY.moscow });

    const changed = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ city_id: CITY.kazan })
      .expect(200);
    expect(changed.body.city).toEqual({ id: CITY.kazan, name_ru: 'Казань', name_en: 'Kazan' });

    const afterChange = await request(app).get('/api/me').set(authHeader(user.token)).expect(200);
    expect(meSchema.parse(afterChange.body).city).toEqual({
      id: CITY.kazan,
      name_ru: 'Казань',
      name_en: 'Kazan',
    });

    const cleared = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ city_id: null })
      .expect(200);
    expect(cleared.body.city).toBeNull();

    const afterClear = await request(app).get('/api/me').set(authHeader(user.token)).expect(200);
    expect(meSchema.parse(afterClear.body).city).toBeNull();
  });

  it('пустой PATCH возвращает текущий профиль без изменений', async () => {
    const user = await registerUser({ city_id: CITY.spb, name: 'Исходное имя' });
    const before = meSchema.parse(
      (await request(app).get('/api/me').set(authHeader(user.token)).expect(200)).body,
    );

    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({})
      .expect(200);
    const after = meSchema.parse(res.body);
    expect(after).toMatchObject({
      id: before.id,
      name: 'Исходное имя',
      city: before.city,
      interests: before.interests,
      is_hidden: before.is_hidden,
    });
  });

  it('обновление только интересов не сбрасывает остальные поля', async () => {
    const user = await registerUser({
      name: 'Анна',
      city_id: CITY.moscow,
      about: 'Описание',
      interest_ids: [INTEREST.sport],
      gender: 'female',
      looking_for: 'men',
      goal: 'friends',
    });

    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ interest_ids: [INTEREST.books, INTEREST.books, INTEREST.music] })
      .expect(200);
    const body = meSchema.parse(res.body);
    expect(body.name).toBe('Анна');
    expect(body.city?.id).toBe(CITY.moscow);
    expect(body.about).toBe('Описание');
    expect(body.gender).toBe('female');
    expect(body.looking_for).toBe('men');
    expect(body.goal).toBe('friends');
    expect(body.interests.map((i) => i.id)).toEqual([INTEREST.music, INTEREST.books]);
  });

  it('частичное обновление нормализует имя, очищает телефон и не затирает поля', async () => {
    const user = await registerUser({
      phone: '+79990000000',
      city_id: CITY.moscow,
      interest_ids: [INTEREST.music],
    });

    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ name: '  Обновлённое имя  ', phone: null })
      .expect(200);
    const body = meSchema.parse(res.body);
    expect(body.name).toBe('Обновлённое имя');
    expect(body.phone).toBeNull();
    expect(body.city?.id).toBe(CITY.moscow);
    expect(body.interests.map((i) => i.id)).toEqual([INTEREST.music]);
  });

  it('несуществующий город → 422', async () => {
    const user = await registerUser();
    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ city_id: 999 })
      .expect(422);
    expect(errorSchema.parse(res.body).error.code).toBe('VALIDATION');
  });

  it('невалидные интересы откатывают всё обновление целиком', async () => {
    const user = await registerUser({ name: 'Было', interest_ids: [INTEREST.music] });

    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ name: 'Стало', interest_ids: [INTEREST.books, 999] })
      .expect(422);
    expect(res.body.error.code).toBe('VALIDATION');

    const me = meSchema.parse(
      (await request(app).get('/api/me').set(authHeader(user.token)).expect(200)).body,
    );
    expect(me.name).toBe('Было');
    expect(me.interests.map((i) => i.id)).toEqual([INTEREST.music]);
  });

  it('отклоняет пустое имя и слишком длинные about/quote', async () => {
    const user = await registerUser();
    for (const payload of [
      { name: '   ' },
      { name: 'x'.repeat(101) },
      { about: 'x'.repeat(2001) },
      { quote: 'x'.repeat(201) },
    ]) {
      await request(app).patch('/api/me').set(authHeader(user.token)).send(payload).expect(422);
    }
  });

  it('обновляет настройки стрел и необязательные поля, но отклоняет внешний photo_url', async () => {
    const user = await registerUser();
    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({
        accept_cupid_arrows: false,
        phone: '+79991112233',
        quote: 'Короткая цитата',
        looking_for: 'women',
        goal: 'interests',
      })
      .expect(200);

    expect(res.body).toMatchObject({
      accept_cupid_arrows: false,
      phone: '+79991112233',
      photo_url: null,
      quote: 'Короткая цитата',
      looking_for: 'women',
      goal: 'interests',
    });

    for (const photoUrl of ['https://example.com/avatar.png', '/test-avatar.png']) {
      await request(app)
        .patch('/api/me')
        .set(authHeader(user.token))
        .send({ photo_url: photoUrl })
        .expect(422);
    }
  });

  it('город null очищает город, пустой массив интересов очищает интересы', async () => {
    const user = await registerUser({ city_id: CITY.moscow, interest_ids: [INTEREST.music] });
    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ city_id: null, interest_ids: [] })
      .expect(200);

    expect(res.body.city).toBeNull();
    expect(res.body.interests).toEqual([]);
  });

  it('невалидный телефон и неизвестный интерес отклоняются', async () => {
    const user = await registerUser();
    await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ phone: '89991112233' })
      .expect(422);
    await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ interest_ids: [999] })
      .expect(422);
  });
});

describe('POST /api/me/heartbeat', () => {
  beforeEach(resetDb);

  it('обновляет last_seen_at', async () => {
    const user = await registerUser();
    const res = await request(app)
      .post('/api/me/heartbeat')
      .set(authHeader(user.token))
      .expect(200);
    expect(res.body.online).toBe(true);
    expect(Date.parse(res.body.last_seen_at)).toBeGreaterThan(Date.now() - 60_000);
  });

  it('удалённый пользователь получает 404', async () => {
    const user = await registerUser();
    await pool.query('DELETE FROM users WHERE id = $1', [user.id]);

    const res = await request(app)
      .post('/api/me/heartbeat')
      .set(authHeader(user.token))
      .expect(404);
    expect(errorSchema.parse(res.body).error.code).toBe('NOT_FOUND');
  });
});

describe('Bearer-авторизация', () => {
  beforeEach(resetDb);

  it('без заголовка → 401 UNAUTHORIZED', async () => {
    const res = await request(app).get('/api/me').expect(401);
    expect(errorSchema.parse(res.body).error.code).toBe('UNAUTHORIZED');
  });

  it('просроченный токен → 401', async () => {
    const token = jwt.sign({ sub: '1' }, process.env.JWT_SECRET as string, {
      algorithm: 'HS256',
      expiresIn: '-1s',
      issuer: TOKEN_ISSUER,
    });
    const res = await request(app).get('/api/me').set(authHeader(token)).expect(401);
    expect(errorSchema.parse(res.body).error.code).toBe('UNAUTHORIZED');
  });

  it('битый токен → 401', async () => {
    await request(app).get('/api/me').set(authHeader('not-a-jwt')).expect(401);
  });

  it('токен из другой базы → 401 вместо чужого профиля', async () => {
    const token = jwt.sign({ sub: '1' }, process.env.JWT_SECRET as string, {
      algorithm: 'HS256',
      expiresIn: '1h',
      issuer: 'other-database',
    });
    const res = await request(app).get('/api/me').set(authHeader(token)).expect(401);
    expect(errorSchema.parse(res.body).error.code).toBe('UNAUTHORIZED');
  });
});
