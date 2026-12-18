import { Router } from 'express';
import { clearAuthCookie, setAuthCookie } from '../auth/cookies.js';
import { asyncHandler } from '../middleware/error.js';
import { login, register } from '../services/auth.js';
import { loginSchema, registerSchema } from '../validation/schemas.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await register(input);
    setAuthCookie(res, result.token);
    res.status(201).json(result);
  }),
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const result = await login(input);
    setAuthCookie(res, result.token);
    res.json(result);
  }),
);

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});
