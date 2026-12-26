import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, authHeader, registerUser, resetDb } from './helpers.js';
import { errorSchema } from './schemas.js';

const WEBP_BYTES = Buffer.from('RIFF\x18\x00\x00\x00WEBPVP8 \x0c\x00\x00\x00test-photo');

async function uploadPhoto(token: string, data: Buffer = WEBP_BYTES): Promise<void> {
  await request(app)
    .post('/api/me/photo')
    .set(authHeader(token))
    .set('Content-Type', 'image/webp')
    .send(data)
    .expect(200);
}

describe('Загрузка и выдача фото в WebP', () => {
  beforeEach(resetDb);

  it('сохраняет фото в БД и отдаёт его по /api/photos/:id после повторного входа', async () => {
    const user = await registerUser();

    const upload = await request(app)
      .post('/api/me/photo')
      .set(authHeader(user.token))
      .set('Content-Type', 'image/webp')
      .send(WEBP_BYTES)
      .expect(200);
    expect(upload.body.photo_url).toBe(`/api/photos/${user.id}`);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
    const me = await request(app).get('/api/me').set(authHeader(login.body.token)).expect(200);
    expect(me.body.photo_url).toBe(`/api/photos/${user.id}`);

    const photo = await request(app)
      .get(`/api/photos/${user.id}`)
      .set(authHeader(login.body.token as string))
      .expect(200);
    expect(photo.headers['content-type']).toMatch(/image\/webp/);
    expect(photo.headers['cache-control']).toBe('private, no-cache');
    expect(photo.body).toEqual(WEBP_BYTES);
  });

  it('заменяет предыдущее фото при повторной загрузке', async () => {
    const user = await registerUser();
    const updated = Buffer.from('RIFF\x18\x00\x00\x00WEBPVP8 \x0c\x00\x00\x00new-photo!!');

    await request(app)
      .post('/api/me/photo')
      .set(authHeader(user.token))
      .set('Content-Type', 'image/webp')
      .send(WEBP_BYTES)
      .expect(200);
    await request(app)
      .post('/api/me/photo')
      .set(authHeader(user.token))
      .set('Content-Type', 'image/webp')
      .send(updated)
      .expect(200);

    const photo = await request(app)
      .get(`/api/photos/${user.id}`)
      .set(authHeader(user.token))
      .expect(200);
    expect(photo.body).toEqual(updated);
  });

  it('отклоняет не-WebP и временные blob-ссылки', async () => {
    const user = await registerUser();

    await request(app)
      .post('/api/me/photo')
      .set(authHeader(user.token))
      .set('Content-Type', 'image/webp')
      .send(Buffer.from('not a webp image'))
      .expect(422);

    await request(app)
      .patch('/api/me')
      .set(authHeader(user.token))
      .send({ photo_url: 'blob:http://localhost:5173/1234' })
      .expect(422);
  });

  it('отклоняет WebP больше 2 МБ с 413 в едином формате ошибки', async () => {
    const user = await registerUser();
    const oversized = Buffer.alloc(2 * 1024 * 1024 + 10, 0);

    const res = await request(app)
      .post('/api/me/photo')
      .set(authHeader(user.token))
      .set('Content-Type', 'image/webp')
      .send(oversized)
      .expect(413);
    expect(errorSchema.parse(res.body).error).toEqual({
      code: 'VALIDATION',
      message: 'Слишком большое тело запроса',
    });
  });

  it('требует авторизацию для загрузки и чтения фото', async () => {
    const user = await registerUser();
    await request(app)
      .post('/api/me/photo')
      .set('Content-Type', 'image/webp')
      .send(WEBP_BYTES)
      .expect(401);

    await request(app).get(`/api/photos/${user.id}`).expect(401);
  });

  it('отдаёт фото видимого пользователя другому авторизованному пользователю', async () => {
    const owner = await registerUser();
    const viewer = await registerUser();
    await uploadPhoto(owner.token);

    const photo = await request(app)
      .get(`/api/photos/${owner.id}`)
      .set(authHeader(viewer.token))
      .expect(200);
    expect(photo.body).toEqual(WEBP_BYTES);
  });

  it('скрывает фото скрытой анкеты от других, но не от владельца', async () => {
    const owner = await registerUser();
    const viewer = await registerUser();
    await uploadPhoto(owner.token);

    await request(app)
      .patch('/api/me')
      .set(authHeader(owner.token))
      .send({ is_hidden: true })
      .expect(200);

    await request(app)
      .get(`/api/photos/${owner.id}`)
      .set(authHeader(viewer.token))
      .expect(404);
    await request(app).get(`/api/photos/${owner.id}`).set(authHeader(owner.token)).expect(200);
  });

  it('скрывает фото при блокировке в любую сторону', async () => {
    const owner = await registerUser();
    const viewer = await registerUser();
    await uploadPhoto(owner.token);

    await request(app)
      .post('/api/blocks')
      .set(authHeader(viewer.token))
      .send({ blocked_id: owner.id })
      .expect(200);

    await request(app)
      .get(`/api/photos/${owner.id}`)
      .set(authHeader(viewer.token))
      .expect(404);
    await request(app)
      .get(`/api/photos/${viewer.id}`)
      .set(authHeader(owner.token))
      .expect(404);
  });
});
