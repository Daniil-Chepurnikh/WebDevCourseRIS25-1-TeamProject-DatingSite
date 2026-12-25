import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, authHeader, registerUser, resetDb } from './helpers.js';
import { pool } from '../src/db/pool.js';

describe('свидание вслепую', () => {
  beforeEach(resetDb);

  it('соединяет с демо-собеседником, не раскрывает анкету до «Понравилось» и переносит чат в Сообщения', async () => {
    const me = await registerUser({ gender: 'male', looking_for: 'women' });
    const demo = await registerUser({ name: 'Юля', gender: 'female' });
    await pool.query('UPDATE users SET is_demo = TRUE WHERE id = $1', [demo.id]);

    const before = await request(app).get('/api/blind-date').set(authHeader(me.token)).expect(200);
    expect(before.body).toEqual({ status: 'none', date: null, messages: [] });

    const started = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(me.token))
      .expect(200);
    expect(started.body.status).toBe('active');
    expect(started.body.date.partner).toBeNull();
    expect(started.body.date.match_id).toBeNull();

    const sent = await request(app)
      .post('/api/blind-date/messages')
      .set(authHeader(me.token))
      .send({ body: 'Привет!' })
      .expect(201);
    expect(sent.body.message).toMatchObject({ mine: true, body: 'Привет!', is_system: false });
    expect(sent.body.reply).toMatchObject({ mine: false, is_system: false });
    expect(sent.body.reply.body.length).toBeGreaterThan(0);

    const liked = await request(app)
      .post('/api/blind-date/rate')
      .set(authHeader(me.token))
      .send({ rating: 'like' })
      .expect(200);
    expect(liked.body.status).toBe('revealed');
    expect(liked.body.date).toMatchObject({ my_rating: 'like', their_rating: 'like' });
    expect(liked.body.date.partner).toMatchObject({ id: demo.id, name: 'Юля', is_demo: true });
    expect(liked.body.date.match_id).toBeTypeOf('number');
    expect(liked.body.messages).toHaveLength(2);

    const matches = await request(app).get('/api/matches').set(authHeader(me.token)).expect(200);
    expect(matches.body.map((m: { id: number }) => m.id)).toContain(liked.body.date.match_id);

    const history = await request(app)
      .get(`/api/matches/${liked.body.date.match_id}/messages`)
      .set(authHeader(me.token))
      .expect(200);
    expect(history.body.map((m: { body: string }) => m.body)).toContain('Привет!');

    // Перенесённая история уже прочитана в анонимном чате.
    const unread = await request(app)
      .get('/api/messages/unread')
      .set(authHeader(me.token))
      .expect(200);
    expect(unread.body.messages).toBe(0);
  });

  it('подбирает пару из живой очереди и раскрывает анкеты только при взаимном «Понравилось»', async () => {
    const a = await registerUser({ gender: 'male', looking_for: 'women' });
    const b = await registerUser({ gender: 'female', looking_for: 'men' });

    const waiting = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(a.token))
      .expect(200);
    expect(waiting.body).toEqual({ status: 'waiting', date: null, messages: [] });

    const paired = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(b.token))
      .expect(200);
    expect(paired.body.status).toBe('active');
    expect(paired.body.date.partner).toBeNull();

    const aState = await request(app).get('/api/blind-date').set(authHeader(a.token)).expect(200);
    expect(aState.body.status).toBe('active');
    expect(aState.body.date.id).toBe(paired.body.date.id);

    await request(app)
      .post('/api/blind-date/messages')
      .set(authHeader(a.token))
      .send({ body: 'Привет, собеседник' })
      .expect(201);
    const bState = await request(app).get('/api/blind-date').set(authHeader(b.token)).expect(200);
    expect(bState.body.messages).toHaveLength(1);
    expect(bState.body.messages[0]).toMatchObject({ mine: false, body: 'Привет, собеседник' });
    expect(bState.body.date.partner).toBeNull();

    const aLike = await request(app)
      .post('/api/blind-date/rate')
      .set(authHeader(a.token))
      .send({ rating: 'like' })
      .expect(200);
    expect(aLike.body.status).toBe('active');
    expect(aLike.body.date.my_rating).toBe('like');

    const bMid = await request(app).get('/api/blind-date').set(authHeader(b.token)).expect(200);
    expect(bMid.body.date.their_rating).toBe('like');
    expect(bMid.body.date.partner).toBeNull();

    const bLike = await request(app)
      .post('/api/blind-date/rate')
      .set(authHeader(b.token))
      .send({ rating: 'like' })
      .expect(200);
    expect(bLike.body.status).toBe('revealed');
    expect(bLike.body.date.partner.id).toBe(a.id);
    expect(bLike.body.date.match_id).toBeTypeOf('number');

    const aRevealed = await request(app)
      .get('/api/blind-date')
      .set(authHeader(a.token))
      .expect(200);
    expect(aRevealed.body.status).toBe('revealed');
    expect(aRevealed.body.date.partner.id).toBe(b.id);
    expect(aRevealed.body.date.match_id).toBe(bLike.body.date.match_id);

    const history = await request(app)
      .get(`/api/matches/${bLike.body.date.match_id}/messages`)
      .set(authHeader(b.token))
      .expect(200);
    expect(history.body.map((m: { body: string }) => m.body)).toContain('Привет, собеседник');
  });

  it('закрывает свидание по «Завершить» и по жалобе', async () => {
    const a = await registerUser({ gender: 'male', looking_for: 'women' });
    const b = await registerUser({ gender: 'female', looking_for: 'men' });
    await request(app).post('/api/blind-date/start').set(authHeader(a.token)).expect(200);
    await request(app).post('/api/blind-date/start').set(authHeader(b.token)).expect(200);

    const closed = await request(app)
      .post('/api/blind-date/rate')
      .set(authHeader(a.token))
      .send({ rating: 'end' })
      .expect(200);
    expect(closed.body.status).toBe('closed');
    const bClosed = await request(app).get('/api/blind-date').set(authHeader(b.token)).expect(200);
    expect(bClosed.body.status).toBe('closed');
    await request(app)
      .post('/api/blind-date/messages')
      .set(authHeader(a.token))
      .send({ body: 'Ещё сообщение' })
      .expect(409);
    await request(app)
      .post('/api/blind-date/rate')
      .set(authHeader(a.token))
      .send({ rating: 'like' })
      .expect(409);

    await request(app).post('/api/blind-date/start').set(authHeader(a.token)).expect(200);
    await request(app).post('/api/blind-date/start').set(authHeader(b.token)).expect(200);
    const reported = await request(app)
      .post('/api/blind-date/report')
      .set(authHeader(a.token))
      .send({ reason: 'Спам или реклама' })
      .expect(200);
    expect(reported.body.status).toBe('reported');
    expect(reported.body.date.partner).toBeNull();

    const otherView = await request(app)
      .get('/api/blind-date')
      .set(authHeader(b.token))
      .expect(200);
    expect(otherView.body.status).toBe('closed');
    expect(otherView.body.date.partner).toBeNull();
  });

  it('учитывает «Кого ищу» и скрытую анкету, проверяет авторизацию и валидацию', async () => {
    const woman1 = await registerUser({ gender: 'female', looking_for: 'men' });
    const woman2 = await registerUser({ gender: 'female', looking_for: 'women' });
    const man = await registerUser({ gender: 'male', looking_for: 'all' });

    await request(app).post('/api/blind-date/start').set(authHeader(woman1.token)).expect(200);
    await request(app).post('/api/blind-date/start').set(authHeader(woman2.token)).expect(200);
    // woman2 ищет женщин, woman1 — мужчин: они не совместимы.
    const manStart = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(man.token))
      .expect(200);
    expect(manStart.body.status).toBe('active');

    const w1State = await request(app)
      .get('/api/blind-date')
      .set(authHeader(woman1.token))
      .expect(200);
    expect(w1State.body.status).toBe('active');
    expect(w1State.body.date.id).toBe(manStart.body.date.id);
    const w2State = await request(app)
      .get('/api/blind-date')
      .set(authHeader(woman2.token))
      .expect(200);
    expect(w2State.body.status).toBe('waiting');

    await request(app)
      .patch('/api/me')
      .set(authHeader(woman2.token))
      .send({ is_hidden: true })
      .expect(200);
    const hiddenStart = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(woman2.token))
      .expect(403);
    expect(hiddenStart.body.error.code).toBe('HIDDEN');

    await request(app).get('/api/blind-date').expect(401);
    await request(app).post('/api/blind-date/start').expect(401);
    await request(app)
      .post('/api/blind-date/rate')
      .set(authHeader(man.token))
      .send({ rating: 'unknown' })
      .expect(422);
    await request(app)
      .post('/api/blind-date/report')
      .set(authHeader(man.token))
      .send({ reason: '   ' })
      .expect(422);
  });

  it('блокировка закрывает активное свидание и не даёт раскрыть анкеты или создать матч', async () => {
    const a = await registerUser({ gender: 'male', looking_for: 'women' });
    const b = await registerUser({ gender: 'female', looking_for: 'men' });
    await request(app).post('/api/blind-date/start').set(authHeader(a.token)).expect(200);
    await request(app).post('/api/blind-date/start').set(authHeader(b.token)).expect(200);
    await request(app)
      .post('/api/blind-date/messages')
      .set(authHeader(a.token))
      .send({ body: 'Привет' })
      .expect(201);

    await request(app)
      .post('/api/blocks')
      .set(authHeader(b.token))
      .send({ blocked_id: a.id })
      .expect(200);

    for (const user of [a, b]) {
      const state = await request(app)
        .get('/api/blind-date')
        .set(authHeader(user.token))
        .expect(200);
      expect(state.body.status).toBe('closed');
      expect(state.body.date.partner).toBeNull();
      expect(state.body.date.match_id).toBeNull();
    }

    for (const user of [a, b]) {
      const rated = await request(app)
        .post('/api/blind-date/rate')
        .set(authHeader(user.token))
        .send({ rating: 'like' })
        .expect(409);
      expect(rated.body.error.code).toBe('BLIND_DATE_CLOSED');
    }

    const matches = await pool.query('SELECT 1 FROM matches');
    expect(matches.rowCount).toBe(0);
    const likes = await pool.query('SELECT 1 FROM likes');
    expect(likes.rowCount).toBe(0);
  });

  it('жалоба сохраняется в reports, а повторное свидание не удаляет историю и жалобу', async () => {
    const a = await registerUser({ gender: 'male', looking_for: 'women' });
    const b = await registerUser({ gender: 'female', looking_for: 'men' });
    await request(app).post('/api/blind-date/start').set(authHeader(a.token)).expect(200);
    const first = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(b.token))
      .expect(200);
    const firstId = first.body.date.id as number;
    await request(app)
      .post('/api/blind-date/messages')
      .set(authHeader(a.token))
      .send({ body: 'Первое свидание' })
      .expect(201);

    const reported = await request(app)
      .post('/api/blind-date/report')
      .set(authHeader(a.token))
      .send({ reason: 'Оскорбление' })
      .expect(200);
    expect(reported.body.status).toBe('reported');

    const reports = await pool.query<{
      reporter_id: number;
      reported_id: number;
      context: string;
      reason: string;
    }>('SELECT reporter_id, reported_id, context, reason FROM reports');
    expect(reports.rows).toEqual([
      { reporter_id: a.id, reported_id: b.id, context: 'blind_date', reason: 'Оскорбление' },
    ]);

    // Повторное свидание той же пары создаёт новую запись, не затирая прошлую.
    await request(app).post('/api/blind-date/start').set(authHeader(a.token)).expect(200);
    const second = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(b.token))
      .expect(200);
    expect(second.body.status).toBe('active');
    expect(second.body.date.id).not.toBe(firstId);
    expect(second.body.messages).toEqual([]);

    const dates = await pool.query<{ id: number; status: string; report_reason: string | null }>(
      'SELECT id, status, report_reason FROM blind_dates ORDER BY id',
    );
    expect(dates.rows).toEqual([
      { id: firstId, status: 'reported', report_reason: 'Оскорбление' },
      { id: second.body.date.id, status: 'active', report_reason: null },
    ]);
    const oldMessages = await pool.query(
      'SELECT 1 FROM blind_messages WHERE blind_date_id = $1 AND body = $2',
      [firstId, 'Первое свидание'],
    );
    expect(oldMessages.rowCount).toBe(1);
  });

  it('хранит очередь в PostgreSQL: ожидающий находится после «перезапуска» и подбирается другим пользователем', async () => {
    const waiting = await registerUser({ gender: 'male', looking_for: 'women' });
    const waitingState = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(waiting.token))
      .expect(200);
    expect(waitingState.body.status).toBe('waiting');

    const queued = await pool.query<{ user_id: number }>(
      'SELECT user_id FROM blind_date_queue ORDER BY user_id',
    );
    expect(queued.rows).toEqual([{ user_id: waiting.id }]);

    // Состояние читается из БД, поэтому ожидание сохраняется между запросами и процессами.
    const restored = await request(app)
      .get('/api/blind-date')
      .set(authHeader(waiting.token))
      .expect(200);
    expect(restored.body.status).toBe('waiting');

    const partner = await registerUser({ gender: 'female', looking_for: 'men' });
    const paired = await request(app)
      .post('/api/blind-date/start')
      .set(authHeader(partner.token))
      .expect(200);
    expect(paired.body.status).toBe('active');

    const waitingAfter = await request(app)
      .get('/api/blind-date')
      .set(authHeader(waiting.token))
      .expect(200);
    expect(waitingAfter.body.status).toBe('active');
    expect(waitingAfter.body.date.id).toBe(paired.body.date.id);

    const queueAfter = await pool.query('SELECT 1 FROM blind_date_queue');
    expect(queueAfter.rowCount).toBe(0);
  });
});
