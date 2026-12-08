import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { blockUser, unblockUser } from '../services/blocks.js';
import { blockSchema, blockedIdParamSchema } from '../validation/schemas.js';

export const blocksRouter = Router();

blocksRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const { blocked_id } = blockSchema.parse(req.body);
    res.json(await blockUser(requireUserId(req), blocked_id));
  }),
);

blocksRouter.delete(
  '/:blocked_id',
  asyncHandler(async (req, res) => {
    const { blocked_id } = blockedIdParamSchema.parse(req.params);
    res.json(await unblockUser(requireUserId(req), blocked_id));
  }),
);
