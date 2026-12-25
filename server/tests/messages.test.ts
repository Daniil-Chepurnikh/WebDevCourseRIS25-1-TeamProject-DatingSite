import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, createMatch, registerUser, resetDb } from './helpers.js';
import { errorSchema, matchListSchema, messageListSchema, messageSchema } from './schemas.js';

describe('сообщения в матче', () => {
  beforeEach(resetDb);

  it('участник отправляет сообщение, оба видят историю и превью', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);

    const res = await request(app)
      .post(`/api/matches/${matchId}/messages`)
      .set(authHeader(a.token))
      .send({ body: '  Привет!  ' })
      .expect(201);
    const message = messageSchema.parse(res.body);
    expect(message.sender_id).toBe(a.id);
    expect(message.is_system).toBe(false);
    expect(message.body).toBe('Привет!');

    const history = await request(app)
      .get(`/api/matches/${matchId}/messages`)
      .set(authHeader(b.token))
      .expect(200);
    const messages = messageListSchema.parse(history.body);
    expect(messages).toHaveLength(2);
    expect(messages[0]?.is_system).toBe(true);
    expect(messages[1]?.body).toBe('Привет!');

    const list = await request(app).get('/api/matches').set(authHeader(b.token)).expect(200);
    const items = matchListSchema.parse(list.body);
    expect(items[0]?.last_message?.body).toBe('Привет!');
  });

  it('не участнику → 404 и для GET, и для POST', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const c = await registerUser();
    const matchId = await createMatch(a, b);

    await request(app).get(`/api/matches/${matchId}/messages`).set(authHeader(c.token)).expect(404);
    await request(app)
      .post(`/api/matches/${matchId}/messages`)
      .set(authHeader(c.token))
      .send({ body: 'Чужое' })
      .expect(404);
  });

  it('скрытая анкета сохраняет общение в открытом чате', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);
    await request(app)
      .patch('/api/me')
      .set(authHeader(b.token))
      .send({ is_hidden: true })
      .expect(200);

    await request(app)
      .post(`/api/matches/${matchId}/messages`)
      .set(authHeader(a.token))
      .send({ body: 'Ты тут?' })
      .expect(201);

    const history = await request(app)
      .get(`/api/matches/${matchId}/messages`)
      .set(authHeader(b.token))
      .expect(200);
    expect(messageListSchema.parse(history.body)).toHaveLength(2);
  });

  it('заблокированному → 403 BLOCKED', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);
    await pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [a.id, b.id]);

    const res = await request(app)
      .post(`/api/matches/${matchId}/messages`)
      .set(authHeader(a.token))
      .send({ body: 'Привет' })
      .expect(403);
    expect(errorSchema.parse(res.body).error.code).toBe('BLOCKED');
  });

  it('пустое или слишком длинное сообщение → 422', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);

    for (const body of ['   ', 'x'.repeat(4001)]) {
      const res = await request(app)
        .post(`/api/matches/${matchId}/messages`)
        .set(authHeader(a.token))
        .send({ body })
        .expect(422);
      expect(res.body.error.code).toBe('VALIDATION');
    }
  });

  it('второй участник тоже может писать в чат', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);

    const sent = await request(app)
      .post(`/api/matches/${matchId}/messages`)
      .set(authHeader(b.token))
      .send({ body: 'Ответ от Б' })
      .expect(201);
    const message = messageSchema.parse(sent.body);
    expect(message.sender_id).toBe(b.id);
    expect(message.body).toBe('Ответ от Б');

    const history = await request(app)
      .get(`/api/matches/${matchId}/messages`)
      .set(authHeader(a.token))
      .expect(200);
    expect(messageListSchema.parse(history.body).at(-1)?.body).toBe('Ответ от Б');
  });

  it('некорректный id матча → 422, несуществующий → 404', async () => {
    const a = await registerUser();
    await request(app).get('/api/matches/abc/messages').set(authHeader(a.token)).expect(422);
    await request(app).get('/api/matches/999999/messages').set(authHeader(a.token)).expect(404);
    await request(app)
      .post('/api/matches/999999/messages')
      .set(authHeader(a.token))
      .send({ body: 'Привет' })
      .expect(404);
  });

  it('пагинация: limit отдаёт последние сообщения, before — более ранние', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);
    for (let i = 1; i <= 4; i += 1) {
      await request(app)
        .post(`/api/matches/${matchId}/messages`)
        .set(authHeader(a.token))
        .send({ body: `Сообщение ${i}` })
        .expect(201);
    }

    const latest = await request(app)
      .get(`/api/matches/${matchId}/messages?limit=2`)
      .set(authHeader(a.token))
      .expect(200);
    const latestMessages = messageListSchema.parse(latest.body);
    expect(latestMessages.map((m) => m.body)).toEqual(['Сообщение 3', 'Сообщение 4']);

    const older = await request(app)
      .get(`/api/matches/${matchId}/messages?limit=2&before=${latestMessages[0]?.id}`)
      .set(authHeader(a.token))
      .expect(200);
    expect(messageListSchema.parse(older.body).map((m) => m.body)).toEqual([
      'У вас взаимная симпатия',
      'Сообщение 1',
    ]);

    const invalid = await request(app)
      .get(`/api/matches/${matchId}/messages?limit=0`)
      .set(authHeader(a.token))
      .expect(422);
    expect(invalid.body.error.code).toBe('VALIDATION');
  });

  it('ищет сообщения по тексту переписки и экранирует спецсимволы LIKE', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);
    for (const body of ['Скидка 100% только сегодня', 'Привет, как дела?', 'Обычный текст']) {
      await request(app)
        .post(`/api/matches/${matchId}/messages`)
        .set(authHeader(a.token))
        .send({ body })
        .expect(201);
    }

    const percent = await request(app)
      .get(`/api/matches/${matchId}/messages?search=${encodeURIComponent('100%')}`)
      .set(authHeader(b.token))
      .expect(200);
    expect(messageListSchema.parse(percent.body).map((m) => m.body)).toEqual([
      'Скидка 100% только сегодня',
    ]);

    const caseInsensitive = await request(app)
      .get(`/api/matches/${matchId}/messages?search=${encodeURIComponent('СКИДКА')}`)
      .set(authHeader(b.token))
      .expect(200);
    expect(messageListSchema.parse(caseInsensitive.body)).toHaveLength(1);

    const underscore = await request(app)
      .get(`/api/matches/${matchId}/messages?search=${encodeURIComponent('_')}`)
      .set(authHeader(b.token))
      .expect(200);
    expect(underscore.body).toEqual([]);
  });
});
