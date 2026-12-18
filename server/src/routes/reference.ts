import { Router } from 'express';
import { pool } from '../db/pool.js';
import { asyncHandler } from '../middleware/error.js';

export const referenceRouter = Router();

referenceRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [cities, interests] = await Promise.all([
      pool.query<{ id: number; name_ru: string; name_en: string }>(
        'SELECT id, name_ru, name_en FROM cities ORDER BY name_ru',
      ),
      pool.query<{ id: number; name_ru: string; name_en: string }>(
        'SELECT id, name_ru, name_en FROM interests ORDER BY name_ru',
      ),
    ]);
    res.json({ cities: cities.rows, interests: interests.rows });
  }),
);
