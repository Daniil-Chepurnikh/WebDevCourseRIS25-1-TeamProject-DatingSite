import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { getUserPhoto } from '../services/photos.js';

export const photosRouter = Router();

photosRouter.get(
  '/:userId',
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Фото не найдено' } });
      return;
    }

    const photo = await getUserPhoto(userId);
    if (!photo) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Фото не найдено' } });
      return;
    }

    const etag = `"photo-${userId}-${photo.updated_at.getTime()}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'no-cache');
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.setHeader('Content-Type', 'image/webp');
    res.send(photo.data);
  }),
);
