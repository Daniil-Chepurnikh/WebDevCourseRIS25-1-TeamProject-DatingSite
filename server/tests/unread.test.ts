import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, authHeader, createMatch, registerUser, resetDb } from './helpers.js';
import { matchListSchema, unreadOverviewSchema } from './schemas.js';

async function unreadFor(token: string) {
  const res = await request(app).get('/api/messages/unread').set(authHeader(token)).expect(200);
  return unreadOverviewSchema.parse(res.body);
}

describe('непрочитанные сообщения', () => {
  beforeEach(resetDb);

  it('считает непрочитанные по отправителям, а прочтение сбрасывает только выбранный чат', async () => {
    const me = await registerUser({ name: 'Я' });
    const anna = await registerUser({ name: 'Анна' });
    const igor = await registerUser({ name: 'Игорь' });
    const matchAnna = await createMatch(me, anna);
    const matchIgor = await createMatch(me, igor);

    await request(app)
      .post(`/api/matches/${matchAnna}/messages`)
      .set(authHeader(anna.token))
      .send({ body: 'Привет' })
      .expect(201);
    await request(app)
      .post(`/api/matches/${matchAnna}/messages`)
      .set(authHeader(anna.token))
      .send({ body: 'Как дела?' })
      .expect(201);
    await request(app)
      .post(`/api/matches/${matchIgor}/messages`)
      .set(authHeader(igor.token))
      .send({ body: 'Давай встретимся' })
      .expect(201);

    expect(await unreadFor(me.token)).toEqual({
      senders: 2,
      messages: 3,
      chats: [
        { match_id: matchAnna, unread_count: 2 },
        { match_id: matchIgor, unread_count: 1 },
      ],
    });

    const listBefore = await request(app).get('/api/matches').set(authHeader(me.token)).expect(200);
    const itemsBefore = matchListSchema.parse(listBefore.body);
    expect(itemsBefore.find((m) => m.id === matchAnna)?.unread_count).toBe(2);
    expect(itemsBefore.find((m) => m.id === matchIgor)?.unread_count).toBe(1);

    // Чтение истории само по себе не сбрасывает счётчик.
    await request(app)
      .get(`/api/matches/${matchAnna}/messages`)
      .set(authHeader(me.token))
      .expect(200);
    expect((await unreadFor(me.token)).messages).toBe(3);

    await request(app).post(`/api/matches/${matchAnna}/read`).set(authHeader(me.token)).expect(200);

    expect(await unreadFor(me.token)).toEqual({
      senders: 1,
      messages: 1,
      chats: [{ match_id: matchIgor, unread_count: 1 }],
    });

    await request(app).post(`/api/matches/${matchIgor}/read`).set(authHeader(me.token)).expect(200);
    expect(await unreadFor(me.token)).toEqual({ senders: 0, messages: 0, chats: [] });
  });

  it('счётчик разный для участников и не считает собственные/системные сообщения', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const matchId = await createMatch(a, b);

    await request(app)
      .post(`/api/matches/${matchId}/messages`)
      .set(authHeader(a.token))
      .send({ body: 'От А' })
      .expect(201);

    expect(await unreadFor(a.token)).toEqual({ senders: 0, messages: 0, chats: [] });
    expect(await unreadFor(b.token)).toEqual({
      senders: 1,
      messages: 1,
      chats: [{ match_id: matchId, unread_count: 1 }],
    });

    await request(app).post(`/api/matches/${matchId}/read`).set(authHeader(b.token)).expect(200);
    // Новое сообщение после прочтения снова подсвечивается.
    await request(app)
      .post(`/api/matches/${matchId}/messages`)
      .set(authHeader(a.token))
      .send({ body: 'Ещё одно' })
      .expect(201);
    expect((await unreadFor(b.token)).messages).toBe(1);
  });

  it('не позволяет читать или сбрасывать чужой счётчик', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const c = await registerUser();
    const matchId = await createMatch(a, b);

    await request(app).get('/api/messages/unread').expect(401);
    await request(app).post(`/api/matches/${matchId}/read`).set(authHeader(c.token)).expect(404);
    await request(app).post('/api/matches/999999/read').set(authHeader(a.token)).expect(404);
    await request(app).post('/api/matches/abc/read').set(authHeader(a.token)).expect(422);
  });
});
