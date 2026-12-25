import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, createMatch, likeUser, registerUser, resetDb } from './helpers.js';
import { errorSchema, likeResponseSchema } from './schemas.js';

async function count(sql: string, params: unknown[] = []): Promise<number> {
  const { rows } = await pool.query<{ count: number }>(sql, params);
  return rows[0]?.count ?? -1;
}

const countMatches = () => count('SELECT count(*)::int AS count FROM matches');
const countSystemMessages = () =>
  count('SELECT count(*)::int AS count FROM messages WHERE is_system = TRUE');

describe('POST /api/likes', () => {
  beforeEach(resetDb);

  it('лайк без взаимности не создаёт матч и системное сообщение', async () => {
    const a = await registerUser();
    const b = await registerUser();

    const res = await likeUser(a, b).expect(200);
    const body = likeResponseSchema.parse(res.body);
    expect(body.match).toBeNull();
    expect(await countMatches()).toBe(0);
    expect(await countSystemMessages()).toBe(0);
  });

  it('взаимный лайк создаёт ровно один матч и одно системное сообщение', async () => {
    const a = await registerUser();
    const b = await registerUser();

    await likeUser(a, b).expect(200);
    const res = await likeUser(b, a).expect(200);
    const body = likeResponseSchema.parse(res.body);
    expect(body.match).not.toBeNull();

    expect(await countMatches()).toBe(1);
    expect(await countSystemMessages()).toBe(1);

    const message = await pool.query<{ body: string }>(
      'SELECT body FROM messages WHERE is_system = TRUE',
    );
    expect(message.rows[0]?.body).toBe('У вас взаимная симпатия');
  });

  it('повторный лайк идемпотентен: второй матч и второе сообщение не создаются', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await createMatch(a, b);

    const res = await likeUser(a, b).expect(200);
    expect(res.body.match).toBeNull();
    expect(await countMatches()).toBe(1);
    expect(await countSystemMessages()).toBe(1);
  });

  it('дизлайк после матча → 409 ALREADY_MATCHED', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await createMatch(a, b);

    const res = await likeUser(a, b, false).expect(409);
    expect(errorSchema.parse(res.body).error.code).toBe('ALREADY_MATCHED');
    expect(await count('SELECT count(*)::int AS count FROM likes')).toBe(2);
  });

  it('лайк самого себя → 422', async () => {
    const a = await registerUser();
    const res = await request(app)
      .post('/api/likes')
      .set(authHeader(a.token))
      .send({ to_user_id: a.id, is_like: true })
      .expect(422);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('несуществующий пользователь → 404', async () => {
    const a = await registerUser();
    await request(app)
      .post('/api/likes')
      .set(authHeader(a.token))
      .send({ to_user_id: 999, is_like: true })
      .expect(404);
  });

  it('скрытая анкета → 404', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await request(app)
      .patch('/api/me')
      .set(authHeader(b.token))
      .send({ is_hidden: true })
      .expect(200);

    await likeUser(a, b).expect(404);
  });

  it('заблокированный пользователь → 403 BLOCKED', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [a.id, b.id]);

    const res = await likeUser(a, b).expect(403);
    expect(errorSchema.parse(res.body).error.code).toBe('BLOCKED');
  });

  it('одновременные встречные лайки создают один матч', async () => {
    const a = await registerUser();
    const b = await registerUser();

    const responses = await Promise.all([likeUser(a, b), likeUser(b, a)]);
    expect(responses.every((res) => res.status === 200)).toBe(true);
    expect(await countMatches()).toBe(1);
    expect(await countSystemMessages()).toBe(1);
  });

  it('дизлайк может заменить предыдущее одностороннее решение', async () => {
    const a = await registerUser();
    const b = await registerUser();

    await likeUser(a, b).expect(200);
    const changed = await likeUser(a, b, false).expect(200);
    expect(changed.body).toMatchObject({ liked: true, is_like: false, match: null });
    expect(await countMatches()).toBe(0);
  });

  it('лайк на входящую стрелу Купидона принимает её и создаёт матч', async () => {
    const sender = await registerUser();
    const recipient = await registerUser();

    await request(app)
      .post('/api/cupid')
      .set(authHeader(sender.token))
      .send({ to_user_id: recipient.id, body: 'привет' })
      .expect(201);

    const res = await likeUser(recipient, sender).expect(200);
    expect(res.body.match).not.toBeNull();
    expect(await countMatches()).toBe(1);
    expect(await countSystemMessages()).toBe(1);
    const arrow = await pool.query<{ status: string; match_id: number | null }>(
      'SELECT status, match_id FROM cupid_arrows WHERE from_user_id = $1 AND to_user_id = $2',
      [sender.id, recipient.id],
    );
    expect(arrow.rows[0]).toMatchObject({ status: 'accepted', match_id: res.body.match?.id });
    const message = await pool.query<{ body: string }>(
      'SELECT body FROM messages WHERE is_system = TRUE',
    );
    expect(message.rows[0]?.body).toBe('Стрела Купидона принята');
  });

  it('пропуск анкеты с входящей стрелой отклоняет стрелу без матча', async () => {
    const sender = await registerUser();
    const recipient = await registerUser();

    await request(app)
      .post('/api/cupid')
      .set(authHeader(sender.token))
      .send({ to_user_id: recipient.id, body: 'привет' })
      .expect(201);

    const res = await likeUser(recipient, sender, false).expect(200);
    expect(res.body.match).toBeNull();
    expect(await countMatches()).toBe(0);
    const arrow = await pool.query<{ status: string }>(
      'SELECT status FROM cupid_arrows WHERE from_user_id = $1 AND to_user_id = $2',
      [sender.id, recipient.id],
    );
    expect(arrow.rows[0]?.status).toBe('declined');
  });
});
