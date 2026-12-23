import { Router } from 'express';
import { requireUserId } from '../auth/middleware.js';
import { asyncHandler } from '../middleware/error.js';
import {
  getBlindDate,
  leaveBlindDateQueue,
  rateBlindDate,
  reportBlindDate,
  sendBlindMessage,
  startBlindDate,
} from '../services/blindDate.js';
import { blindRatingSchema, blindReportSchema, messageSchema } from '../validation/schemas.js';

export const blindDateRouter = Router();

blindDateRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await getBlindDate(requireUserId(req)));
  }),
);

blindDateRouter.post(
  '/start',
  asyncHandler(async (req, res) => {
    res.json(await startBlindDate(requireUserId(req)));
  }),
);

blindDateRouter.delete(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await leaveBlindDateQueue(requireUserId(req)));
  }),
);

blindDateRouter.post(
  '/messages',
  asyncHandler(async (req, res) => {
    const { body } = messageSchema.parse(req.body);
    res.status(201).json(await sendBlindMessage(requireUserId(req), body));
  }),
);

blindDateRouter.post(
  '/rate',
  asyncHandler(async (req, res) => {
    const { rating } = blindRatingSchema.parse(req.body);
    res.json(await rateBlindDate(requireUserId(req), rating));
  }),
);

blindDateRouter.post(
  '/report',
  asyncHandler(async (req, res) => {
    const { reason } = blindReportSchema.parse(req.body);
    res.json(await reportBlindDate(requireUserId(req), reason));
  }),
);
