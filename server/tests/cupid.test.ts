import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, createMatch, likeUser, registerUser, resetDb } from './helpers.js';
import { matchListSchema, messageListSchema } from './schemas.js';

function send(_userId: number, token: string, toUserId: number, body = 'Привет!)') {
  return request(app)
    .post('/api/cupid')
    .set(authHeader(token))
    .send({ to_user_id: toUserId, body });
}

function cupid(token: string) {
  return request(app).get('/api/cupid').set(authHeader(token));
}

describe('Стрелы Купидона', () => {
  beforeEach(resetDb);

  it('отправляет стрелу и списывает лимит', async () => {
    const a = await registerUser();
    const b = await registerUser();

    const res = await send(a.id, a.token, b.id).expect(201);
    expect(res.body.remaining).toBe(2);
    expect(res.body.arrow.status).toBe('pending');

    const overview = await cupid(a.token).expect(200);
    expect(overview.body).toMatchObject({ limit: 3, remaining: 2, incoming: [] });
  });

  it('входящая заявка видна получателю, повтор до ответа запрещён', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await send(a.id, a.token, b.id).expect(201);

    const overview = await cupid(b.token).expect(200);
    expect(overview.body.incoming).toHaveLength(1);
    expect(overview.body.incoming[0].from.id).toBe(a.id);
    expect(overview.body.incoming[0].body).toBe('Привет!)');

    const duplicate = await send(a.id, a.token, b.id).expect(409);
    expect(duplicate.body.error.code).toBe('ALREADY_REQUESTED');
  });

  it('лимит — 3 стрелы в календарную неделю', async () => {
    const a = await registerUser();
    for (let i = 0; i < 3; i += 1) {
      const target = await registerUser();
      await send(a.id, a.token, target.id).expect(201);
    }
    const target = await registerUser();
    const res = await send(a.id, a.token, target.id).expect(403);
    expect(res.body.error.code).toBe('CUPID_LIMIT');
  });

  it('принятие стрелы после уже созданного матча переиспользует его без второго сообщения', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await send(a.id, a.token, b.id).expect(201);
    const arrowId = (await cupid(b.token).expect(200)).body.incoming[0].id as number;

    // Матч создан напрямую, чтобы стрела осталась pending и можно было проверить /accept.
    const [firstId, secondId] = [a.id, b.id].sort((x, y) => x - y);
    const created = await pool.query<{ id: number }>(
      'INSERT INTO matches (user_a_id, user_b_id) VALUES ($1, $2) RETURNING id',
      [firstId, secondId],
    );
    const matchId = created.rows[0]?.id as number;
    await pool.query(
      `INSERT INTO messages (match_id, sender_id, body, is_system)
       VALUES ($1, $2, 'У вас взаимная симпатия', TRUE)`,
      [matchId, firstId],
    );
    const accepted = await request(app)
      .post(`/api/cupid/${arrowId}/accept`)
      .set(authHeader(b.token))
      .expect(200);
    expect(accepted.body).toEqual({ status: 'accepted', match: { id: matchId } });

    const { rows: matchRows } = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM matches',
    );
    const { rows: messageRows } = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM messages WHERE is_system = TRUE',
    );
    const { rows: arrowRows } = await pool.query<{ status: string; match_id: number | null }>(
      'SELECT status, match_id FROM cupid_arrows WHERE id = $1',
      [arrowId],
    );
    expect(matchRows[0]?.count).toBe(1);
    expect(messageRows[0]?.count).toBe(1);
    expect(arrowRows[0]).toEqual({ status: 'accepted', match_id: matchId });
  });

  it('лимит стрел считается в пределах текущей календарной недели', async () => {
    const a = await registerUser();
    for (let i = 0; i < 3; i += 1) {
      const target = await registerUser();
      await send(a.id, a.token, target.id).expect(201);
    }
    await pool.query(
      "UPDATE cupid_arrows SET created_at = date_trunc('week', now()) - interval '1 day'",
    );
    const nextTarget = await registerUser();
    const res = await send(a.id, a.token, nextTarget.id).expect(201);
    expect(res.body.remaining).toBe(2);
  });

  it('после принятия создаётся матч с системным сообщением', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await send(a.id, a.token, b.id).expect(201);
    const overview = await cupid(b.token).expect(200);
    const arrowId = overview.body.incoming[0].id as number;

    const accepted = await request(app)
      .post(`/api/cupid/${arrowId}/accept`)
      .set(authHeader(b.token))
      .expect(200);
    expect(accepted.body.status).toBe('accepted');
    const matchId = accepted.body.match.id as number;

    const messages = await request(app)
      .get(`/api/matches/${matchId}/messages`)
      .set(authHeader(a.token))
      .expect(200);
    expect(messageListSchema.parse(messages.body)).toEqual([
      expect.objectContaining({ is_system: true, body: 'Стрела Купидона принята' }),
    ]);

    const matches = await request(app).get('/api/matches').set(authHeader(a.token)).expect(200);
    expect(matchListSchema.parse(matches.body)).toHaveLength(1);
    expect((await cupid(b.token).expect(200)).body.incoming).toHaveLength(0);
  });

  it('после отклонения матча нет, повторный ответ → 409', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await send(a.id, a.token, b.id).expect(201);
    const arrowId = (await cupid(b.token).expect(200)).body.incoming[0].id as number;

    await request(app).post(`/api/cupid/${arrowId}/decline`).set(authHeader(b.token)).expect(200);
    const repeated = await request(app)
      .post(`/api/cupid/${arrowId}/accept`)
      .set(authHeader(b.token))
      .expect(409);
    expect(repeated.body.error.code).toBe('ALREADY_ANSWERED');

    const { rows } = await pool.query('SELECT id FROM matches');
    expect(rows).toHaveLength(0);
  });

  it('нельзя слать стрелу после матча, заблокированному, себе и при отключённом приёме', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const c = await registerUser();
    const d = await registerUser();

    await createMatch(a, b);
    expect((await send(a.id, a.token, b.id).expect(409)).body.error.code).toBe('ALREADY_MATCHED');
    expect((await send(a.id, a.token, a.id).expect(422)).body.error.code).toBe('VALIDATION');

    await pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [a.id, c.id]);
    expect((await send(a.id, a.token, c.id).expect(403)).body.error.code).toBe('BLOCKED');

    await request(app)
      .patch('/api/me')
      .set(authHeader(d.token))
      .send({ accept_cupid_arrows: false })
      .expect(200);
    expect((await send(a.id, a.token, d.id).expect(403)).body.error.code).toBe('CUPID_DISABLED');

    const me = await request(app).get('/api/me').set(authHeader(d.token)).expect(200);
    expect(me.body.accept_cupid_arrows).toBe(false);
  });

  it('тело стрелы ограничено 200 символами и не может быть пустым', async () => {
    const a = await registerUser();
    const b = await registerUser();
    for (const body of ['x'.repeat(201), '   ']) {
      const res = await send(a.id, a.token, b.id, body).expect(422);
      expect(res.body.error.code).toBe('VALIDATION');
    }
  });

  it('отправленная стрела убирает анкету из discover', async () => {
    const a = await registerUser();
    const b = await registerUser();
    await send(a.id, a.token, b.id).expect(201);

    const discover = await request(app).get('/api/discover').set(authHeader(a.token)).expect(200);
    expect(discover.body.items).toHaveLength(0);
  });

  it('hidden и несуществующие пользователи недоступны для стрелы', async () => {
    const sender = await registerUser();
    const hidden = await registerUser();
    await request(app)
      .patch('/api/me')
      .set(authHeader(hidden.token))
      .send({ is_hidden: true })
      .expect(200);

    await send(sender.id, sender.token, hidden.id).expect(404);
    await send(sender.id, sender.token, 999999).expect(404);
  });

  it('чужой ответ на заявку отклоняется, а заявка сохраняется в pending', async () => {
    const sender = await registerUser();
    const recipient = await registerUser();
    const outsider = await registerUser();
    await send(sender.id, sender.token, recipient.id).expect(201);
    const arrowId = (await cupid(recipient.token).expect(200)).body.incoming[0].id as number;

    await request(app)
      .post(`/api/cupid/${arrowId}/accept`)
      .set(authHeader(outsider.token))
      .expect(404);

    const incoming = (await cupid(recipient.token).expect(200)).body.incoming;
    expect(incoming).toHaveLength(1);
    expect(incoming[0].status).toBe('pending');
  });

  it('одновременное принятие стрелы и взаимные лайки создают один матч', async () => {
    const sender = await registerUser();
    const recipient = await registerUser();
    await send(sender.id, sender.token, recipient.id).expect(201);
    const arrowId = (await cupid(recipient.token).expect(200)).body.incoming[0].id as number;

    const responses = await Promise.all([
      request(app)
        .post(`/api/cupid/${arrowId}/accept`)
        .set(authHeader(recipient.token))
        .expect(200),
      likeUser(sender, recipient).expect(200),
      likeUser(recipient, sender).expect(200),
    ]);
    expect(responses).toHaveLength(3);

    const { rows: matchRows } = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM matches',
    );
    const { rows: messageRows } = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM messages WHERE is_system = TRUE',
    );
    const { rows: arrowRows } = await pool.query<{ match_id: number }>(
      'SELECT match_id FROM cupid_arrows WHERE id = $1',
      [arrowId],
    );
    expect(matchRows[0]?.count).toBe(1);
    expect(messageRows[0]?.count).toBe(1);
    expect(arrowRows[0]?.match_id).not.toBeNull();
  });

  it('после блокировки входящие стрелы скрыты и их нельзя принять или отклонить', async () => {
    const sender = await registerUser();
    const recipient = await registerUser();
    await send(sender.id, sender.token, recipient.id).expect(201);
    const arrowId = (await cupid(recipient.token).expect(200)).body.incoming[0].id as number;

    await request(app)
      .post('/api/blocks')
      .set(authHeader(recipient.token))
      .send({ blocked_id: sender.id })
      .expect(200);

    const overview = await cupid(recipient.token).expect(200);
    expect(overview.body.incoming).toEqual([]);

    const accept = await request(app)
      .post(`/api/cupid/${arrowId}/accept`)
      .set(authHeader(recipient.token))
      .expect(403);
    expect(accept.body.error.code).toBe('BLOCKED');

    const decline = await request(app)
      .post(`/api/cupid/${arrowId}/decline`)
      .set(authHeader(recipient.token))
      .expect(403);
    expect(decline.body.error.code).toBe('BLOCKED');

    const matches = await pool.query('SELECT 1 FROM matches');
    expect(matches.rowCount).toBe(0);
  });
});
