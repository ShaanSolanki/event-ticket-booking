import { Router } from 'express';
import { eventInputSchema } from '../../domain/events/eventSchemas.js';
import type { EventService } from '../../domain/events/eventService.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { parseInput } from '../validate.js';

/** Event routes. The service is passed in, so tests can build it with a fixed clock. */
export function createEventsRouter(events: EventService): Router {
  const router = Router();

  router.get('/', requireAuth, async (_req, res) => {
    res.json({ events: await events.listUpcoming() });
  });

  router.post('/', async (req, res) => {
    const event = await events.create(parseInput(eventInputSchema, req.body));
    res.status(201).json({ event });
  });

  router.put('/:id', async (req, res) => {
    const event = await events.update(req.params.id, parseInput(eventInputSchema, req.body));
    res.json({ event });
  });

  router.delete('/:id', async (req, res) => {
    await events.remove(req.params.id);
    res.status(204).end();
  });

  return router;
}
