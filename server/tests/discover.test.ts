import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, CITY, INTEREST, likeUser, registerUser, resetDb } from './helpers.js';
import { discoverResponseSchema } from './schemas.js';

async function getDiscover(token: string, query = '') {
  const res = await request(app).get(`/api/discover${query}`).set(authHeader(token)).expect(200);
  return discoverResponseSchema.parse(res.body);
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
    expect(first.next_cursor).toBe(2);

    const second = await getDiscover(me.token, '?limit=2&cursor=2');
    expect(second.items).toHaveLength(2);
    expect(second.next_cursor).toBeNull();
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
    await pool.query(
      'UPDATE users SET quote = $1 WHERE id = $2',
      ['Учебная цитата', other.id],
    );

    const page = await getDiscover(me.token);
    expect(page.items[0]).toMatchObject({
      quote: 'Учебная цитата',
      zodiac: 'Овен',
    });
  });

  it('некорректные city_id и cursor отклоняются', async () => {
    const me = await registerUser();
    await request(app)
      .get('/api/discover?city_id=abc')
      .set(authHeader(me.token))
      .expect(422);
    await request(app)
      .get('/api/discover?cursor=-1')
      .set(authHeader(me.token))
      .expect(422);
  });
});
