import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { login, register } from '../services/auth.js';
import { loginSchema, registerSchema } from '../validation/schemas.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await register(input);
    res.status(201).json(result);
  }),
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    res.json(await login(input));
  }),
);
