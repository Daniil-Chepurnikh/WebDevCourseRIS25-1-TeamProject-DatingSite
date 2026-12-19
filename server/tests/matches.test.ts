import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, createMatch, registerUser, resetDb } from './helpers.js';
import { matchHeaderSchema, matchListSchema } from './schemas.js';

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
