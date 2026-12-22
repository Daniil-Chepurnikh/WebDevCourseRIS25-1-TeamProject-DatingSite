import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { TOKEN_ISSUER } from '../src/auth/jwt.js';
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

  it('несуществующий город → 422', async () => {
    const user = await registerUser();
    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ city_id: 999 })
      .expect(422);
    expect(errorSchema.parse(res.body).error.code).toBe('VALIDATION');
  });

  it('обновляет настройки стрел, фото и необязательные поля', async () => {
    const user = await registerUser();
    const res = await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({
        accept_cupid_arrows: false,
        phone: '+79991112233',
        photo_url: '/test-avatar.png',
        quote: 'Короткая цитата',
        looking_for: 'women',
        goal: 'interests',
      })
      .expect(200);

    expect(res.body).toMatchObject({
      accept_cupid_arrows: false,
      phone: '+79991112233',
      photo_url: '/test-avatar.png',
      quote: 'Короткая цитата',
      looking_for: 'women',
      goal: 'interests',
    });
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
