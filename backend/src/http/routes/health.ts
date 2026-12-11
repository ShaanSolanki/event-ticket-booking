import { Router } from 'express';
import { pingDatabase } from '../../db/prisma.js';

/** Liveness check for local runs and the deploy platform: confirms the API is up and can query Postgres. */
export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  await pingDatabase();
  res.json({ status: 'ok', database: 'up' });
});
