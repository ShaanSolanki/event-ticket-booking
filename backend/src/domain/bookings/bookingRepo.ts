import { prisma } from '../../db/prisma.js';

/** Persistence for bookings. Services depend on this, never on Prisma directly. */
export const bookingRepo = {
  /** Takes the seats and records the booking in one transaction. */
  book({ userId, eventId, tickets, bookedAt }: { userId: string; eventId: string; tickets: number; bookedAt: Date }) {
    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: event.seatsAvailable - tickets },
      });
      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          unitPricePaise: event.pricePaise,
          totalPaise: BigInt(event.pricePaise) * BigInt(tickets),
          bookedAt,
        },
      });
    });
  },
};
