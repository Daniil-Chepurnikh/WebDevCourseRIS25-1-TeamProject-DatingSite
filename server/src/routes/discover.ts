import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { discover } from '../services/discover.js';
import { discoverQuerySchema } from '../validation/schemas.js';

export const discoverRouter = Router();

discoverRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = discoverQuerySchema.parse(req.query);
    res.json(await discover(requireUserId(req), query));
  }),
);
