import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { createReport } from '../services/reports.js';
import { reportSchema } from '../validation/schemas.js';

export const reportsRouter = Router();

reportsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = reportSchema.parse(req.body);
    res.status(201).json(await createReport(requireUserId(req), input));
  }),
);
