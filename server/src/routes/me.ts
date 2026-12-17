import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { getMe, heartbeat, updateMe } from '../services/me.js';
import { updateMeSchema } from '../validation/schemas.js';

export const meRouter = Router();

meRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await getMe(requireUserId(req)));
  }),
);

meRouter.patch(
  '/',
  asyncHandler(async (req, res) => {
    const input = updateMeSchema.parse(req.body);
    res.json(await updateMe(requireUserId(req), input));
  }),
);

meRouter.post(
  '/heartbeat',
  asyncHandler(async (req, res) => {
    res.json(await heartbeat(requireUserId(req)));
  }),
);
