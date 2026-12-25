import type { RequestHandler } from 'express';
import { config } from '../config.js';

const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';
const HSTS_VALUE = 'max-age=31536000';

export function securityHeaders(options: { production?: boolean } = {}): RequestHandler {
  const production = options.production ?? config.NODE_ENV === 'production';

  return (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
    if (production && req.secure) {
      res.setHeader('Strict-Transport-Security', HSTS_VALUE);
    }
    next();
  };
}
