import { ConflictError, NotFoundError } from '../errors.js';
import { bookingRepo } from './bookingRepo.js';
import { toBookingDto } from './bookingTypes.js';

/** What the booking service needs from the outside world. `now` is injected so time rules are testable. */
export interface BookingServiceDeps {
  now: () => Date;
}

export type BookingService = ReturnType<typeof createBookingService>;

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
          throw new NotFoundError('EVENT_NOT_FOUND', 'This event does not exist.', { id: eventId });
        case 'event-started':
          throw new ConflictError('EVENT_STARTED', 'This event has already started, so it can no longer be booked.');
        case 'not-enough-seats':
          throw notEnoughSeats(attempt.seatsAvailable);
      }
    },
  };
}
