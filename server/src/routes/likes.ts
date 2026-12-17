import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { likeUser } from '../services/likes.js';
import { likeSchema } from '../validation/schemas.js';

export const likesRouter = Router();

likesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = likeSchema.parse(req.body);
    res.json(await likeUser(requireUserId(req), input));
  }),
);
