import cors from 'cors';
import express, { type Express } from 'express';
import { config } from './config.js';
import { createBookingService } from './domain/bookings/bookingService.js';
import { createEventService } from './domain/events/eventService.js';
import { errorHandler } from './http/middleware/errorHandler.js';
import { authRouter } from './http/routes/auth.js';
import { createBookingsRouter } from './http/routes/bookings.js';
import { createEventsRouter } from './http/routes/events.js';
import { healthRouter } from './http/routes/health.js';

/** Things the app takes from outside, so tests can control them. */
export interface AppDeps {
  /** The current time. Tests pass a fixed clock; production uses the real one. */
  now?: () => Date;
}

/**
 * Builds the Express app without starting a server, so tests can drive it
 * in-process with Supertest. `server.ts` is the only place that calls listen().
 */
export function createApp({ now = () => new Date() }: AppDeps = {}): Express {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  const events = createEventService({ now });
  const bookings = createBookingService({ now });

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/events', createEventsRouter(events, bookings));
  app.use('/api/bookings', createBookingsRouter(bookings));

  app.use(errorHandler);

  return app;
}
