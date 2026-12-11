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
  | { outcome: 'already-cancelled' }
  | { outcome: 'event-started' };

/** Persistence for bookings. Services depend on this, never on Prisma directly. */
export const bookingRepo = {
  /**
   * Marks the booking cancelled and returns its tickets to the event, in one
   * transaction, provided `requestedBy` is the user who made the booking, it
   * is still confirmed, and the event starts after `cancelledAt`.
   *
   * Race safety: the status flips with a conditional UPDATE (WHERE status is
   * still CONFIRMED). Of two simultaneous cancels only one can match that row;
   * the other changes nothing and reports already-cancelled. Seats are
   * returned only by the request that actually flipped the status.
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
      if (existing.status === 'CANCELLED') return { outcome: 'already-cancelled' };
      if (existing.event.startsAt <= cancelledAt) return { outcome: 'event-started' };

      const flipped = await tx.booking.updateMany({
        where: { id: bookingId, status: 'CONFIRMED' },
        data: { status: 'CANCELLED', cancelledAt },
      });
      if (flipped.count === 0) return { outcome: 'already-cancelled' }; // lost a race with another cancel

      await tx.event.update({
        where: { id: existing.eventId },
        data: { seatsAvailable: { increment: existing.tickets } },
      });
      const booking = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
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
