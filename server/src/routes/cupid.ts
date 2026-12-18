import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import { getCupid, respondToArrow, sendArrow } from '../services/cupid.js';
import { arrowIdParamSchema, cupidArrowSchema } from '../validation/schemas.js';

export const cupidRouter = Router();

cupidRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await getCupid(requireUserId(req)));
  }),
);

cupidRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = cupidArrowSchema.parse(req.body);
    res.status(201).json(await sendArrow(requireUserId(req), input.to_user_id, input.body));
  }),
);

cupidRouter.post(
  '/:id/accept',
  asyncHandler(async (req, res) => {
    const { id } = arrowIdParamSchema.parse(req.params);
    res.json(await respondToArrow(requireUserId(req), id, true));
  }),
);

cupidRouter.post(
  '/:id/decline',
  asyncHandler(async (req, res) => {
    const { id } = arrowIdParamSchema.parse(req.params);
    res.json(await respondToArrow(requireUserId(req), id, false));
  }),
);
