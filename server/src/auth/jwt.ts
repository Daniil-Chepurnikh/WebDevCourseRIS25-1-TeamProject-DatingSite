import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export const TOKEN_TTL = '7d';

export function signToken(userId: number): string {
  return jwt.sign({ sub: String(userId) }, config.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL,
  });
}

export function verifyToken(token: string): number {
  const payload = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] });
  if (typeof payload === 'string' || payload.sub === undefined) {
    throw new Error('invalid token payload');
  }
  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('invalid token payload');
  }
  return userId;
}
