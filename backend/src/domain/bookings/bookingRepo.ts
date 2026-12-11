import { prisma } from '../../db/prisma.js';
import type { BookingRow } from './bookingTypes.js';

/** Outcome of trying to book: the new booking, or the reason nothing was booked. */
export type BookAttempt =
  | { outcome: 'booked'; booking: BookingRow }
  | { outcome: 'event-not-found' }
  | { outcome: 'event-started' }
  | { outcome: 'not-enough-seats'; seatsAvailable: number };

/** Outcome of trying to cancel: the cancelled booking, or the reason nothing changed. */
export type CancelAttempt =
  | { outcome: 'cancelled'; booking: BookingRow }
  | { outcome: 'booking-not-found' }
  | { outcome: 'not-owner' }
  | { outcome: 'event-started' };

/** Persistence for bookings. Services depend on this, never on Prisma directly. */
export const bookingRepo = {
  /**
   * Marks the booking cancelled and returns its tickets to the event, in one
   * transaction, provided `requestedBy` is the user who made the booking and
   * the event starts after `cancelledAt`.
   */
  cancel({
    bookingId,
    requestedBy,
    cancelledAt,
  }: {
    bookingId: string;
    requestedBy: string;
    cancelledAt: Date;
  }): Promise<CancelAttempt> {
    return prisma.$transaction(async (tx): Promise<CancelAttempt> => {
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: { select: { startsAt: true } } },
      });
      if (!existing) return { outcome: 'booking-not-found' };
      if (existing.userId !== requestedBy) return { outcome: 'not-owner' };
      if (existing.event.startsAt <= cancelledAt) return { outcome: 'event-started' };

      const booking = await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED', cancelledAt },
      });
      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });
      return { outcome: 'cancelled', booking };
    });
  },

  /** A user's bookings with a summary of each event, most recently booked first. */
  findByUserWithEvent(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      include: {
        event: { select: { id: true, code: true, name: true, venue: true, category: true, startsAt: true } },
      },
      orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
    });
  },

  /**
   * Takes the seats and records the booking in one transaction, as long as the
   * event exists, starts after `bookedAt`, and has enough seats left.
   *
   * Race safety: the seats are taken by ONE conditional UPDATE, not by reading
   * the count and writing a new value. Postgres locks the row for the UPDATE;
   * a second request waits, then re-checks `seatsAvailable >= tickets` against
   * the row as the first request left it. So the check and the decrement can
   * never be split by another booking, and seats can never be oversold.
   * The same statement returns the price, so the price snapshot comes from
   * exactly the row version whose seats were taken.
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
      const taken = await tx.$queryRaw<{ pricePaise: number }[]>`
        UPDATE "Event"
        SET "seatsAvailable" = "seatsAvailable" - ${tickets}, "updatedAt" = NOW()
        WHERE "id" = ${eventId}
          AND "startsAt" > ${bookedAt}
          AND "seatsAvailable" >= ${tickets}
        RETURNING "pricePaise"`;

      const row = taken[0];
      if (!row) {
        // Nothing was taken. Work out why, so the caller gets a precise error.
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event) return { outcome: 'event-not-found' };
        if (event.startsAt <= bookedAt) return { outcome: 'event-started' };
        return { outcome: 'not-enough-seats', seatsAvailable: event.seatsAvailable };
      }

      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          unitPricePaise: row.pricePaise,
          totalPaise: BigInt(row.pricePaise) * BigInt(tickets),
          bookedAt,
        },
      });
      return { outcome: 'booked', booking };
    });
  },
};
