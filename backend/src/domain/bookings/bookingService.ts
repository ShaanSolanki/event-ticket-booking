import { bookingRepo } from './bookingRepo.js';
import { toBookingDto } from './bookingTypes.js';

/** What the booking service needs from the outside world. `now` is injected so time rules are testable. */
export interface BookingServiceDeps {
  now: () => Date;
}

export type BookingService = ReturnType<typeof createBookingService>;

export function createBookingService({ now }: BookingServiceDeps) {
  return {
    /** Books `tickets` seats on an event for a user. */
    async book(userId: string, eventId: string, tickets: number) {
      const row = await bookingRepo.book({ userId, eventId, tickets, bookedAt: now() });
      return toBookingDto(row);
    },
  };
}
