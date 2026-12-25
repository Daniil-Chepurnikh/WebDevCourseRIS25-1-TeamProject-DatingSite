import { pool } from '../db/pool.js';
import { AppError } from '../errors.js';
import type { ReportInput } from '../validation/schemas.js';

export interface ReportResult {
  reported: true;
  id: number;
}

export async function createReport(userId: number, input: ReportInput): Promise<ReportResult> {
  if (input.reported_id === userId) {
    throw new AppError(422, 'VALIDATION', 'Нельзя пожаловаться на самого себя');
  }
  const target = await pool.query('SELECT 1 FROM users WHERE id = $1', [input.reported_id]);
  if (!target.rowCount) throw new AppError(404, 'NOT_FOUND', 'Пользователь не найден');

  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO reports (reporter_id, reported_id, context, reason)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [userId, input.reported_id, input.context, input.reason],
  );
  const id = rows[0]?.id;
  if (id === undefined) throw new Error('insert report returned no rows');
  return { reported: true, id };
}
