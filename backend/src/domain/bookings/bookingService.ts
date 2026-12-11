import { ConflictError } from '../errors.js';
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
    /** Books `tickets` seats on an event for a user. The ticket count may not exceed the seats left. */
    async book(userId: string, eventId: string, tickets: number) {
      const attempt = await bookingRepo.book({ userId, eventId, tickets, bookedAt: now() });
      if (!attempt.booked) throw notEnoughSeats(attempt.seatsAvailable);
      return toBookingDto(attempt.booking);
    },
  };
}
