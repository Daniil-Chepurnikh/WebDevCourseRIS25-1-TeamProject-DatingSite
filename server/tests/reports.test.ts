import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, authHeader, registerUser, resetDb } from './helpers.js';
import { errorSchema } from './schemas.js';

describe('POST /api/reports', () => {
  beforeEach(resetDb);

  it('требует авторизацию', async () => {
    const user = await registerUser();
    await request(app)
      .post('/api/reports')
      .send({ reported_id: user.id, reason: 'Спам', context: 'profile' })
      .expect(401);
  });

  it('сохраняет жалобу и возвращает подтверждение', async () => {
    const reporter = await registerUser();
    const reported = await registerUser();

    const res = await request(app)
      .post('/api/reports')
      .set(authHeader(reporter.token))
      .send({ reported_id: reported.id, reason: 'Фейковая анкета', context: 'profile' })
      .expect(201);
    expect(res.body).toEqual({ reported: true, id: expect.any(Number) });

    const { rows } = await pool.query<{
      reporter_id: number;
      reported_id: number;
      context: string;
      reason: string;
    }>('SELECT reporter_id, reported_id, context, reason FROM reports');
    expect(rows).toEqual([
      {
        reporter_id: reporter.id,
        reported_id: reported.id,
        context: 'profile',
        reason: 'Фейковая анкета',
      },
    ]);
  });

  it('принимает контексты chat и cupid и значение по умолчанию profile', async () => {
    const reporter = await registerUser();
    const reported = await registerUser();

    for (const context of ['chat', 'cupid'] as const) {
      await request(app)
        .post('/api/reports')
        .set(authHeader(reporter.token))
        .send({ reported_id: reported.id, reason: 'Оскорбление', context })
        .expect(201);
    }
    await request(app)
      .post('/api/reports')
      .set(authHeader(reporter.token))
      .send({ reported_id: reported.id, reason: 'Спам' })
      .expect(201);

    const { rows } = await pool.query<{ context: string }>(
      'SELECT context FROM reports ORDER BY id',
    );
    expect(rows.map((row) => row.context)).toEqual(['chat', 'cupid', 'profile']);
  });

  it('отклоняет жалобу на себя, пустую причину, неизвестный контекст и несуществующего пользователя', async () => {
    const reporter = await registerUser();

    const self = await request(app)
      .post('/api/reports')
      .set(authHeader(reporter.token))
      .send({ reported_id: reporter.id, reason: 'Спам', context: 'profile' })
      .expect(422);
    expect(errorSchema.parse(self.body).error.code).toBe('VALIDATION');

    await request(app)
      .post('/api/reports')
      .set(authHeader(reporter.token))
      .send({ reported_id: 999, reason: '   ', context: 'profile' })
      .expect(422);
    await request(app)
      .post('/api/reports')
      .set(authHeader(reporter.token))
      .send({ reported_id: 999, reason: 'Спам', context: 'unknown' })
      .expect(422);

    const missing = await request(app)
      .post('/api/reports')
      .set(authHeader(reporter.token))
      .send({ reported_id: 999, reason: 'Спам', context: 'profile' })
      .expect(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');

    const { rowCount } = await pool.query('SELECT 1 FROM reports');
    expect(rowCount).toBe(0);
  });
});
