import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { getMatch, listMatches, markMatchSeen } from '../services/matches.js';
import { listMessages, markMessagesRead, sendMessage } from '../services/messages.js';
import { idParamSchema, messageSchema } from '../validation/schemas.js';

export const matchesRouter = Router();

matchesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await listMatches(requireUserId(req)));
  }),
);

matchesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await getMatch(requireUserId(req), id));
  }),
);

matchesRouter.post(
  '/:id/seen',
  asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    await markMatchSeen(requireUserId(req), id);
    res.json({ id, is_new: false });
  }),
);

matchesRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    await markMessagesRead(requireUserId(req), id);
    res.json({ id, read: true });
  }),
);

matchesRouter.get(
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await listMessages(requireUserId(req), id));
  }),
);

matchesRouter.post(
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const { body } = messageSchema.parse(req.body);
    res.status(201).json(await sendMessage(requireUserId(req), id, body));
  }),
);
