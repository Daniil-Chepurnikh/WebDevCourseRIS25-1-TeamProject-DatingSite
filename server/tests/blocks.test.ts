import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, createMatch, likeUser, registerUser, resetDb } from './helpers.js';

async function count(table: string): Promise<number> {
  const { rows } = await pool.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM ${table}`,
  );
  return rows[0]?.count ?? -1;
}

describe('POST /api/blocks', () => {
  beforeEach(resetDb);

  it('удаляет матч, сообщения и лайки в обе стороны', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);

    const res = await request(app)
      .post('/api/blocks')
      .set(authHeader(a.token))
      .send({ blocked_id: b.id })
      .expect(200);
    expect(res.body).toEqual({ blocked: true });

    expect(await count('blocks')).toBe(1);
    expect(await count('likes')).toBe(0);
    expect(await count('matches')).toBe(0);
    expect(await count('messages')).toBe(0);

    await request(app)
      .post(`/api/matches/${matchId}/messages`)
      .set(authHeader(b.token))
      .send({ body: 'Есть кто?' })
      .expect(404);
  });

  it('удаляет односторонний лайк', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await likeUser(a, b).expect(200);

    await request(app)
      .post('/api/blocks')
      .set(authHeader(a.token))
      .send({ blocked_id: b.id })
      .expect(200);
    expect(await count('likes')).toBe(0);
  });

  it('повторная блокировка идемпотентна', async () => {
    const a = await registerUser();
    const b = await registerUser();

    await request(app)
      .post('/api/blocks')
      .set(authHeader(a.token))
      .send({ blocked_id: b.id })
      .expect(200);
    await request(app)
      .post('/api/blocks')
      .set(authHeader(a.token))
      .send({ blocked_id: b.id })
      .expect(200);
    expect(await count('blocks')).toBe(1);
  });

  it('блок самого себя → 422, несуществующий → 404', async () => {
    const a = await registerUser();
    await request(app)
      .post('/api/blocks')
      .set(authHeader(a.token))
      .send({ blocked_id: a.id })
      .expect(422);
    await request(app)
      .post('/api/blocks')
      .set(authHeader(a.token))
      .send({ blocked_id: 999 })
      .expect(404);
  });

  it('отклоняет ожидающие Стрелы Купидона в обе стороны и убирает из очереди свидания', async () => {
    const a = await registerUser({ gender: 'male', looking_for: 'women' });
    const b = await registerUser({ gender: 'female', looking_for: 'men' });
    await request(app)
      .post('/api/cupid')
      .set(authHeader(a.token))
      .send({ to_user_id: b.id, body: 'Привет!' })
      .expect(201);
    await request(app)
      .post('/api/cupid')
      .set(authHeader(b.token))
      .send({ to_user_id: a.id, body: 'И тебе привет' })
      .expect(201);
    await request(app).post('/api/blind-date/start').set(authHeader(a.token)).expect(200);
    expect(await count('blind_date_queue')).toBe(1);

    await request(app)
      .post('/api/blocks')
      .set(authHeader(a.token))
      .send({ blocked_id: b.id })
      .expect(200);

    const arrows = await pool.query<{ status: string }>('SELECT status FROM cupid_arrows');
    expect(arrows.rows).toEqual([{ status: 'declined' }, { status: 'declined' }]);
    expect(await count('blind_date_queue')).toBe(0);
    expect(await count('reports')).toBe(0);
  });
});

describe('DELETE /api/blocks/:blocked_id', () => {
  beforeEach(resetDb);

  it('снимает блок, но не восстанавливает матч', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await createMatch(a, b);
    await request(app)
      .post('/api/blocks')
      .set(authHeader(a.token))
      .send({ blocked_id: b.id })
      .expect(200);

    const res = await request(app)
      .delete(`/api/blocks/${b.id}`)
      .set(authHeader(a.token))
      .expect(200);
    expect(res.body).toEqual({ blocked: false });
    expect(await count('blocks')).toBe(0);
    expect(await count('matches')).toBe(0);
  });

  it('повторное снятие несуществующего блока идемпотентно', async () => {
    const a = await registerUser();
    const b = await registerUser();

    const res = await request(app)
      .delete(`/api/blocks/${b.id}`)
      .set(authHeader(a.token))
      .expect(200);
    expect(res.body).toEqual({ blocked: false });
    expect(await count('blocks')).toBe(0);
  });
});
