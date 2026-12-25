import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { getUserPhoto } from '../services/photos.js';

export const photosRouter = Router();

photosRouter.get(
  '/:userId',
  asyncHandler(async (req, res) => {
    const viewerId = requireUserId(req);
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Фото не найдено' } });
      return;
    }

    const photo = await getUserPhoto(viewerId, userId);
    if (!photo) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Фото не найдено' } });
      return;
    }

    const etag = `"photo-${userId}-${photo.updated_at.getTime()}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, no-cache');
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.setHeader('Content-Type', 'image/webp');
    res.send(photo.data);
  }),
);
