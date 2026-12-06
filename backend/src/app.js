import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import pinoHttp from 'pino-http';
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
      origin: env.frontendUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));
  if (env.nodeEnv !== 'test') {
    app.use(pinoHttp({ genReqId: (req) => req.id }));
  }

  app.use('/api/v1', apiRouter);

  app.use((_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'Endpoint not found.');
  });

  app.use(errorHandler);

  return app;
}
