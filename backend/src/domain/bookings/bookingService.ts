import { ConflictError, ForbiddenError, NotFoundError } from '../errors.js';
import { eventNotFound } from '../events/eventErrors.js';
import { bookingRepo } from './bookingRepo.js';
import { type MyBookingDto, toBookingDto } from './bookingTypes.js';

/** What the booking service needs from the outside world. `now` is injected so time rules are testable. */
export interface BookingServiceDeps {
  now: () => Date;
}

export type BookingService = ReturnType<typeof createBookingService>;

/** 409 that tells the user how many seats are actually left, so the UI can offer that many. */
function notEnoughSeats(seatsAvailable: number): ConflictError {
  const message =
    seatsAvailable === 0
      ? 'This event is sold out.'
      : `Only ${seatsAvailable} ${seatsAvailable === 1 ? 'seat is' : 'seats are'} left for this event.`;
  return new ConflictError('NOT_ENOUGH_SEATS', message, { seatsAvailable });
}

export function createBookingService({ now }: BookingServiceDeps) {
  return {
    /**
     * Books `tickets` seats on an event for a user. Business rules: the event
     * must not have started (one starting exactly now has), and the ticket
     * count may not exceed the seats left.
     */
    async book(userId: string, eventId: string, tickets: number) {
      const attempt = await bookingRepo.book({ userId, eventId, tickets, bookedAt: now() });
      switch (attempt.outcome) {
        case 'booked':
          return toBookingDto(attempt.booking);
        case 'event-not-found':
          throw eventNotFound(eventId);
        case 'event-started':
          throw new ConflictError('EVENT_STARTED', 'This event has already started, so it can no longer be booked.');
        case 'not-enough-seats':
          throw notEnoughSeats(attempt.seatsAvailable);
      }
    },

    /**
     * Cancels a booking and puts its tickets back on sale. Business rules: only
     * the user who made the booking may cancel it (not even an admin), only
     * before the event starts, and only once.
     */
    async cancel(userId: string, bookingId: string) {
      const attempt = await bookingRepo.cancel({ bookingId, requestedBy: userId, cancelledAt: now() });
      switch (attempt.outcome) {
        case 'cancelled':
          return toBookingDto(attempt.booking);
        case 'booking-not-found':
          throw new NotFoundError('BOOKING_NOT_FOUND', 'This booking does not exist.', { id: bookingId });
        case 'not-owner':
          throw new ForbiddenError('FORBIDDEN', 'Only the person who made this booking can cancel it.');
        case 'already-cancelled':
          throw new ConflictError('BOOKING_ALREADY_CANCELLED', 'This booking has already been cancelled.');
        case 'event-started':
          throw new ConflictError('EVENT_STARTED', 'This event has already started, so the booking can no longer be cancelled.');
      }
    },

    /**
     * The caller's bookings for My Bookings. canCancel applies the same rule
     * as cancel itself (confirmed, and the event has not started), so the
     * frontend shows the Cancel button exactly when cancelling would succeed.
     */
    async listMine(userId: string): Promise<MyBookingDto[]> {
      const rows = await bookingRepo.findByUserWithEvent(userId);
      const moment = now();
      return rows.map((row) => ({
        ...toBookingDto(row),
        canCancel: row.status === 'CONFIRMED' && row.event.startsAt > moment,
        event: row.event,
      }));
    },
  };
}
