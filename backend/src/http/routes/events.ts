import { Router } from 'express';
import { bookTicketsSchema } from '../../domain/bookings/bookingSchemas.js';
import type { BookingService } from '../../domain/bookings/bookingService.js';
import { addSeatsSchema, eventInputSchema, eventSearchSchema } from '../../domain/events/eventSchemas.js';
import type { EventService } from '../../domain/events/eventService.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { callerOf, requireAuth } from '../middleware/requireAuth.js';
import { parseInput } from '../validate.js';

/**
 * Event routes. Every route needs a logged-in user (the brief marks them all
 * as protected); writes are admin-only. The service is passed in, so tests can
 * build it with a fixed clock.
 */
export function createEventsRouter(events: EventService, bookings: BookingService): Router {
  const router = Router();

  router.get('/', requireAuth, async (_req, res) => {
    res.json({ events: await events.listUpcoming() });
  });

  router.get('/search', requireAuth, async (req, res) => {
    res.json({ events: await events.search(parseInput(eventSearchSchema, req.query)) });
  });

  router.post('/', requireAuth, requireAdmin, async (req, res) => {
    const event = await events.create(parseInput(eventInputSchema, req.body));
    res.status(201).json({ event });
  });

  router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
    const event = await events.update(req.params.id, parseInput(eventInputSchema, req.body));
    res.json({ event });
  });

  router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    await events.remove(req.params.id);
    res.status(204).end();
  });

  router.post('/:id/add-seats', requireAuth, requireAdmin, async (req, res) => {
    const { seats } = parseInput(addSeatsSchema, req.body);
    const event = await events.addSeats(req.params.id, seats);
    res.json({ event });
  });

  router.post('/:id/book', requireAuth, async (req, res) => {
    const { tickets } = parseInput(bookTicketsSchema, req.body);
    const booking = await bookings.book(callerOf(req).userId, req.params.id, tickets);
    res.status(201).json({ booking });
  });

  return router;
}
