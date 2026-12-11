import cors from 'cors';
import express, { type Express } from 'express';
import { config } from './config.js';
import { errorHandler } from './http/middleware/errorHandler.js';
import { authRouter } from './http/routes/auth.js';
import { healthRouter } from './http/routes/health.js';

/**
 * Builds the Express app without starting a server, so tests can drive it
 * in-process with Supertest. `server.ts` is the only place that calls listen().
 */
export function createApp(): Express {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);

  app.use(errorHandler);

  return app;
}
