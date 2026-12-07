import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/apiRoutes.js';
import { sendError } from './utils/response.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.frontendOrigins.includes(origin)) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  if (env.nodeEnv !== 'test') {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        console.log(
          JSON.stringify({
            requestId: req.id,
            method: req.method,
            url: req.originalUrl,
            status: res.statusCode,
            ms: Date.now() - start,
          })
        );
      });
      next();
    });
  }

  app.get('/', (_req, res) => {
    res.json({ ok: true, service: 'safe-travel-api', health: '/api/v1/health' });
  });

  app.use('/api/v1', apiRouter);

  app.use((_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'Endpoint not found.');
  });

  app.use(errorHandler);

  return app;
}
