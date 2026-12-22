import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export const TOKEN_TTL = '7d';
// Привязка токена к конкретной БД: cookie из другой базы не превратится в локального пользователя.
export const TOKEN_ISSUER = createHash('sha256')
  .update(config.DATABASE_URL)
  .digest('hex')
  .slice(0, 32);

export function signToken(userId: number): string {
  return jwt.sign({ sub: String(userId) }, config.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL,
    issuer: TOKEN_ISSUER,
  });
}

export function verifyToken(token: string): number {
  const payload = jwt.verify(token, config.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: TOKEN_ISSUER,
  });
  if (typeof payload === 'string' || payload.sub === undefined) {
    throw new Error('invalid token payload');
  }
  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('invalid token payload');
  }
  return userId;
}
