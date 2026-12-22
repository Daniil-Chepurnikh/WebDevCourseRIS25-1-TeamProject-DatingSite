import express, { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { AppError } from '../errors.js';
import { asyncHandler } from '../middleware/error.js';
import { getMe, heartbeat, updateMe } from '../services/me.js';
import { saveUserPhoto } from '../services/photos.js';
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
  '/photo',
  express.raw({ type: 'image/webp', limit: '2mb' }),
  asyncHandler(async (req, res) => {
    if (!Buffer.isBuffer(req.body)) {
      throw new AppError(415, 'VALIDATION', 'Ожидается изображение в формате WebP');
    }
    res.json(await saveUserPhoto(requireUserId(req), req.body));
  }),
);

meRouter.post(
  '/heartbeat',
  asyncHandler(async (req, res) => {
    res.json(await heartbeat(requireUserId(req)));
  }),
);
