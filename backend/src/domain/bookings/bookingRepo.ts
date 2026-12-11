import { prisma } from '../../db/prisma.js';
import type { BookingRow } from './bookingTypes.js';

/** Result of trying to take seats: either the new booking, or how many seats were actually left. */
export type BookAttempt = { booked: true; booking: BookingRow } | { booked: false; seatsAvailable: number };

/** Persistence for bookings. Services depend on this, never on Prisma directly. */
export const bookingRepo = {
  /** Takes the seats and records the booking in one transaction, unless too few seats are left. */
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
    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      if (event.seatsAvailable < tickets) {
        return { booked: false, seatsAvailable: event.seatsAvailable };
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
      return { booked: true, booking };
    });
  },
};
