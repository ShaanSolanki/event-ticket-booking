import { prisma } from '../../db/prisma.js';
import type { BookingRow } from './bookingTypes.js';

/** Outcome of trying to book: the new booking, or the reason nothing was booked. */
export type BookAttempt =
  | { outcome: 'booked'; booking: BookingRow }
  | { outcome: 'event-not-found' }
  | { outcome: 'event-started' }
  | { outcome: 'not-enough-seats'; seatsAvailable: number };

/** Persistence for bookings. Services depend on this, never on Prisma directly. */
export const bookingRepo = {
  /**
   * Takes the seats and records the booking in one transaction, as long as the
   * event exists, starts after `bookedAt`, and has enough seats left.
   */
  book({
    userId,
    eventId,
    tickets,
    bookedAt,
  }: {
    userId: string;
    eventId: string;
    tickets: number;
    bookedAt: Date;
  }): Promise<BookAttempt> {
    return prisma.$transaction(async (tx): Promise<BookAttempt> => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) return { outcome: 'event-not-found' };
      if (event.startsAt <= bookedAt) return { outcome: 'event-started' };
      if (event.seatsAvailable < tickets) {
        return { outcome: 'not-enough-seats', seatsAvailable: event.seatsAvailable };
      }
      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: event.seatsAvailable - tickets },
      });
      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          unitPricePaise: event.pricePaise,
          totalPaise: BigInt(event.pricePaise) * BigInt(tickets),
          bookedAt,
        },
      });
      return { outcome: 'booked', booking };
    });
  },
};
