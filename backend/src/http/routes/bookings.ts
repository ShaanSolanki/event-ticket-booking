import { Router } from 'express';
import type { BookingService } from '../../domain/bookings/bookingService.js';
import { callerOf, requireAuth } from '../middleware/requireAuth.js';

/** Routes for the logged-in user's own bookings. Booking itself lives at POST /api/events/:id/book. */
export function createBookingsRouter(bookings: BookingService): Router {
  const router = Router();

  router.get('/me', requireAuth, async (req, res) => {
    res.json({ bookings: await bookings.listMine(callerOf(req).userId) });
  });

  router.post('/:id/cancel', requireAuth, async (req, res) => {
    const booking = await bookings.cancel(callerOf(req).userId, req.params.id);
    res.json({ booking });
  });

  return router;
}
