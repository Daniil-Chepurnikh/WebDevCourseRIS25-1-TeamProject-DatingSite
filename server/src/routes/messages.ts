import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { getUnreadOverview } from '../services/messages.js';

export const messagesRouter = Router();

messagesRouter.get(
  '/unread',
  asyncHandler(async (req, res) => {
    res.json(await getUnreadOverview(requireUserId(req)));
  }),
);
