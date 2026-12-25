import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, CITY, INTEREST, likeUser, registerUser, resetDb } from './helpers.js';
import { discoverResponseSchema } from './schemas.js';

async function getDiscover(token: string, query = '') {
  const res = await request(app).get(`/api/discover${query}`).set(authHeader(token)).expect(200);
  return discoverResponseSchema.parse(res.body);
}

function birthDateForAge(age: number): string {
  return `${new Date().getFullYear() - age}-01-01`;
}

describe('GET /api/discover', () => {
  beforeEach(resetDb);

  it('сортирует: мой город → общие интересы → id', async () => {
    const me = await registerUser({
      city_id: CITY.moscow,
      interest_ids: [INTEREST.music, INTEREST.travel],
    });
    const moscow2 = await registerUser({
      city_id: CITY.moscow,
      interest_ids: [INTEREST.music, INTEREST.travel, INTEREST.books],
    });
    const moscow0 = await registerUser({ city_id: CITY.moscow, interest_ids: [INTEREST.sport] });
    const spb1 = await registerUser({ city_id: CITY.spb, interest_ids: [INTEREST.music] });
    const spb3 = await registerUser({
      city_id: CITY.spb,
      interest_ids: [INTEREST.music, INTEREST.travel, INTEREST.books],
    });

    const page = await getDiscover(me.token);
    expect(page.items.map((i) => i.id)).toEqual([moscow2.id, moscow0.id, spb3.id, spb1.id]);
    expect(page.items[0]?.shared_interests_count).toBe(2);
    expect(page.items[2]?.shared_interests_count).toBe(2);
  });

  it('исключает себя, скрытых, лайкнутых, дизлайкнутых и заблокированных', async () => {
    const me = await registerUser();
    const liked = await registerUser();
    const disliked = await registerUser();
    const hidden = await registerUser();
    const blockedByMe = await registerUser();
    const blocksMe = await registerUser();
    const visible = await registerUser();

    await likeUser(me, liked).expect(200);
    await likeUser(me, disliked, false).expect(200);
    await request(app)
      .patch('/api/me')
      .set(authHeader(hidden.token))
      .send({ is_hidden: true })
      .expect(200);
    await request(app)
      .post('/api/blocks')
      .set(authHeader(me.token))
      .send({ blocked_id: blockedByMe.id })
      .expect(200);
    await request(app)
      .post('/api/blocks')
      .set(authHeader(blocksMe.token))
      .send({ blocked_id: me.id })
      .expect(200);

    const page = await getDiscover(me.token);
    expect(page.items.map((i) => i.id)).toEqual([visible.id]);
  });

  it('фильтрует по city_id и пагинирует через cursor/limit', async () => {
    const me = await registerUser({ city_id: CITY.moscow });
    await registerUser({ city_id: CITY.spb });
    await registerUser({ city_id: CITY.spb });
    await registerUser({ city_id: CITY.spb });
    await registerUser({ city_id: CITY.moscow });

    const filtered = await getDiscover(me.token, `?city_id=${CITY.spb}`);
    expect(filtered.items).toHaveLength(3);
    expect(filtered.items.every((i) => i.city?.id === CITY.spb)).toBe(true);

    const first = await getDiscover(me.token, '?limit=2');
    expect(first.items).toHaveLength(2);
    expect(first.next_cursor).not.toBeNull();

    const second = await getDiscover(
      me.token,
      `?limit=2&cursor=${encodeURIComponent(first.next_cursor ?? '')}`,
    );
    expect(second.items).toHaveLength(2);
    expect(second.next_cursor).toBeNull();
  });

  it('применяет возраст, пол, цель и интерес до пагинации и не раскрывает дату рождения', async () => {
    const me = await registerUser({
      gender: 'female',
      looking_for: 'women',
      goal: 'friends',
      interest_ids: [INTEREST.music],
    });
    const firstCandidate = await registerUser({
      birth_date: birthDateForAge(28),
      gender: 'female',
      looking_for: 'women',
      goal: 'friends',
      interest_ids: [INTEREST.music],
    });
    const secondCandidate = await registerUser({
      birth_date: birthDateForAge(28),
      gender: 'female',
      looking_for: 'women',
      goal: 'friends',
      interest_ids: [INTEREST.music],
    });
    await registerUser({
      birth_date: birthDateForAge(40),
      gender: 'female',
      looking_for: 'women',
      goal: 'friends',
      interest_ids: [INTEREST.music],
    });
    await registerUser({
      birth_date: birthDateForAge(28),
      gender: 'female',
      looking_for: 'men',
      goal: 'friends',
      interest_ids: [INTEREST.music],
    });
    await registerUser({
      birth_date: birthDateForAge(28),
      gender: 'male',
      looking_for: 'women',
      goal: 'friends',
      interest_ids: [INTEREST.music],
    });
    await registerUser({
      birth_date: birthDateForAge(28),
      gender: 'female',
      looking_for: 'women',
      goal: 'relationships',
      interest_ids: [INTEREST.music],
    });

    const filters = '?min_age=27&max_age=29&gender=female&goal=friends&interest_id=3&limit=1';
    const firstResponse = await request(app)
      .get(`/api/discover${filters}`)
      .set(authHeader(me.token))
      .expect(200);
    expect(firstResponse.body.items[0]).not.toHaveProperty('birth_date');
    const first = discoverResponseSchema.parse(firstResponse.body);
    expect(first.items).toHaveLength(1);
    expect(first.items[0]).toMatchObject({ id: firstCandidate.id, age: 28, goal: 'friends' });
    expect(first.next_cursor).not.toBeNull();

    await likeUser(me, firstCandidate).expect(200);
    const second = await getDiscover(
      me.token,
      `${filters}&cursor=${encodeURIComponent(first.next_cursor ?? '')}`,
    );
    expect(second.items.map((item) => item.id)).toEqual([secondCandidate.id]);
  });

  it('переключатель «Любой возраст» снимает диапазон, сохраняя ограничения совместимости', async () => {
    const me = await registerUser({ looking_for: 'all' });
    const younger = await registerUser({ birth_date: birthDateForAge(25) });

    expect((await getDiscover(me.token, '?min_age=40&max_age=50')).items).toHaveLength(0);
    const anyAge = await getDiscover(me.token, '?min_age=40&max_age=50&any_age=true');
    expect(anyAge.items.map((item) => item.id)).toEqual([younger.id]);
    expect(anyAge.items[0]?.age).toBe(25);
  });

  it('отдаёт online, но не точный last_seen_at', async () => {
    const me = await registerUser();
    const other = await registerUser();
    await request(app).post('/api/me/heartbeat').set(authHeader(other.token)).expect(200);

    const page = await getDiscover(me.token);
    expect(page.items[0]?.online).toBe(true);
    expect(page.items[0]).not.toHaveProperty('last_seen_at');
  });

  it('некорректный limit → 422', async () => {
    const me = await registerUser();
    const res = await request(app)
      .get('/api/discover?limit=1000')
      .set(authHeader(me.token))
      .expect(422);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('возвращает знак зодиака и цитату существующей анкеты', async () => {
    const me = await registerUser();
    const other = await registerUser({
      birth_date: '1995-04-12',
      interest_ids: [INTEREST.music],
    });
    await pool.query('UPDATE users SET quote = $1 WHERE id = $2', ['Учебная цитата', other.id]);

    const page = await getDiscover(me.token);
    expect(page.items[0]).toMatchObject({
      quote: 'Учебная цитата',
      zodiac: 'Овен',
    });
  });

  it('некорректные city_id и cursor отклоняются', async () => {
    const me = await registerUser();
    await request(app).get('/api/discover?city_id=abc').set(authHeader(me.token)).expect(422);
    await request(app).get('/api/discover?cursor=-1').set(authHeader(me.token)).expect(422);
    await request(app)
      .get('/api/discover?min_age=30&max_age=20')
      .set(authHeader(me.token))
      .expect(422);
    await request(app).get('/api/discover?any_age=maybe').set(authHeader(me.token)).expect(422);
    const invalidPayload = Buffer.from(JSON.stringify({ city_rank: 5, id: 1 })).toString(
      'base64url',
    );
    await request(app)
      .get(`/api/discover?cursor=${invalidPayload}`)
      .set(authHeader(me.token))
      .expect(422);
  });

  it('учитывает предпочтение «мужчин» и совместимость по полу', async () => {
    const me = await registerUser({ gender: 'female', looking_for: 'men' });
    const suitable = await registerUser({
      gender: 'male',
      looking_for: 'women',
      name: 'Подходящий',
    });
    await registerUser({ gender: 'female', looking_for: 'women', name: 'Не тот пол' });
    await registerUser({ gender: 'male', looking_for: 'men', name: 'Не та цель' });

    const page = await getDiscover(me.token);
    expect(page.items.map((item) => item.id)).toEqual([suitable.id]);
  });

  it('пользователь без указанного пола видит анкеты без фильтра совместимости', async () => {
    const me = await registerUser({ gender: null, looking_for: 'all' });
    const candidate = await registerUser({ gender: 'male', looking_for: 'women' });

    const page = await getDiscover(me.token);
    expect(page.items.map((item) => item.id)).toEqual([candidate.id]);
  });

  it('пустые необязательные параметры запроса игнорируются', async () => {
    const me = await registerUser();
    const other = await registerUser();

    const page = await getDiscover(
      me.token,
      '?city_id=&min_age=&max_age=&interest_id=&limit=&cursor=',
    );
    expect(page.items.map((item) => item.id)).toEqual([other.id]);
  });

  it('входящие Стрелы Купидона идут первыми и несут текст сообщения в карточке', async () => {
    const me = await registerUser({ city_id: CITY.spb });
    const sender = await registerUser({ city_id: CITY.spb, name: 'Милена' });
    const other = await registerUser({ city_id: CITY.spb });

    await request(app)
      .post('/api/cupid')
      .set(authHeader(sender.token))
      .send({ to_user_id: me.id, body: 'Привет! Давай познакомимся' })
      .expect(201);

    const page = await getDiscover(me.token);
    expect(page.items[0]?.id).toBe(sender.id);
    expect(page.items[0]?.incoming_arrow).toMatchObject({
      body: 'Привет! Давай познакомимся',
      from_name: 'Милена',
    });
    expect(page.items[1]?.id).toBe(other.id);
    expect(page.items[1]?.incoming_arrow).toBeNull();
  });

  it('входящая стрела показывается, даже если зритель ранее лайкнул отправителя без взаимности', async () => {
    const me = await registerUser({ city_id: CITY.spb, name: 'Катя' });
    const sender = await registerUser({ city_id: CITY.spb, name: 'Даша' });

    // Односторонняя симпатия: матча нет, поэтому стрела разрешена.
    await request(app)
      .post('/api/likes')
      .set(authHeader(me.token))
      .send({ to_user_id: sender.id, is_like: true })
      .expect(200);

    await request(app)
      .post('/api/cupid')
      .set(authHeader(sender.token))
      .send({ to_user_id: me.id, body: 'тестовый Купидон' })
      .expect(201);

    const page = await getDiscover(me.token);
    expect(page.items.map((item) => item.id)).toEqual([sender.id]);
    expect(page.items[0]?.incoming_arrow).toMatchObject({
      body: 'тестовый Купидон',
      from_name: 'Даша',
    });
  });

  it('удалённый пользователь с валидным токеном получает 404', async () => {
    const me = await registerUser();
    await pool.query('DELETE FROM users WHERE id = $1', [me.id]);

    const res = await request(app).get('/api/discover').set(authHeader(me.token)).expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
