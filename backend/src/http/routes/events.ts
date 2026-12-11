import { Router } from 'express';
import { eventInputSchema } from '../../domain/events/eventSchemas.js';
import type { EventService } from '../../domain/events/eventService.js';
import { parseInput } from '../validate.js';

/** Event routes. The service is passed in, so tests can build it with a fixed clock. */
export function createEventsRouter(events: EventService): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const event = await events.create(parseInput(eventInputSchema, req.body));
    res.status(201).json({ event });
  });

  return router;
}
