import { Router } from 'express';
import { clearAuthCookie, setAuthCookie } from '../auth/cookies.js';
import { authRateLimit } from '../middleware/authRateLimit.js';
import { asyncHandler } from '../middleware/error.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { login, register } from '../services/auth.js';
import { loginSchema, registerSchema } from '../validation/schemas.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  rateLimit({ windowMs: 60 * 60 * 1000, limit: 20 }),
  authRateLimit('register-ip', 5, 60 * 60 * 1000),
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await register(input);
    setAuthCookie(res, result.token);
    res.status(201).json(result);
  }),
);

authRouter.post(
  '/login',
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 }),
  authRateLimit('login-ip', 20, 15 * 60 * 1000),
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
