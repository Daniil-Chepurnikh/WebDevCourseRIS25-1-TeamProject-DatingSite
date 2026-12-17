import express from 'express';
import { auth } from './auth/middleware.js';
import { config } from './config.js';
import { errorHandler } from './middleware/error.js';
import { authRouter } from './routes/auth.js';
import { blocksRouter } from './routes/blocks.js';
import { discoverRouter } from './routes/discover.js';
import { likesRouter } from './routes/likes.js';
import { matchesRouter } from './routes/matches.js';
import { meRouter } from './routes/me.js';

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    if (req.headers.origin === config.CORS_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', config.CORS_ORIGIN);
    }
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/auth', authRouter);
  app.use('/api/me', auth, meRouter);
  app.use('/api/likes', auth, likesRouter);
  app.use('/api/matches', auth, matchesRouter);
  app.use('/api/blocks', auth, blocksRouter);
  app.use('/api/discover', auth, discoverRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Маршрут не найден' } });
  });
  app.use(errorHandler);

  return app;
}
