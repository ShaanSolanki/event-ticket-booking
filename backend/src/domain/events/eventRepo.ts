import { prisma } from '../../db/prisma.js';
import type { EventInput, EventSearchFilters } from './eventTypes.js';

/** Persistence for events. Services depend on this, never on Prisma directly. */
export const eventRepo = {
  create(data: EventInput) {
    return prisma.event.create({ data });
  },

  update(id: string, data: EventInput) {
    return prisma.event.update({ where: { id }, data });
  },

  /**
   * Adds seats with an atomic increment (seats = seats + n in SQL), so it
   * cannot lose a concurrent booking's decrement the way read-then-write would.
   */
  addSeats(id: string, seats: number) {
    return prisma.event.update({ where: { id }, data: { seatsAvailable: { increment: seats } } });
  },

  /** Tickets held by confirmed bookings, per event id. Events with none are absent from the map. */
  async confirmedTicketsByEvent(eventIds: string[]): Promise<Map<string, number>> {
    if (eventIds.length === 0) return new Map();
    const groups = await prisma.booking.groupBy({
      by: ['eventId'],
      where: { eventId: { in: eventIds }, status: 'CONFIRMED' },
      _sum: { tickets: true },
    });
    return new Map(groups.map((g) => [g.eventId, g._sum.tickets ?? 0]));
  },

  countConfirmedBookings(eventId: string) {
    return prisma.booking.count({ where: { eventId, status: 'CONFIRMED' } });
  },

  /**
   * Deletes the event and its cancelled bookings in one transaction. If a
   * confirmed booking exists (even one created a moment ago), the event delete
   * hits the RESTRICT foreign key, so the whole transaction rolls back.
   */
  deleteWithCancelledBookings(id: string) {
    return prisma.$transaction([
      prisma.booking.deleteMany({ where: { eventId: id, status: 'CANCELLED' } }),
      prisma.event.delete({ where: { id } }),
    ]);
  },

  /**
   * Events that start strictly after `moment` and match every given filter,
   * soonest first. Text filters are partial and ignore case. With no filters
   * this is the plain upcoming-events list.
   */
  findStartingAfter(moment: Date, filters: EventSearchFilters = {}) {
    return prisma.event.findMany({
      where: {
        startsAt: { gt: moment, gte: filters.from, lte: filters.to },
        name: filters.name ? { contains: filters.name, mode: 'insensitive' } : undefined,
        venue: filters.venue ? { contains: filters.venue, mode: 'insensitive' } : undefined,
        category: filters.category,
        pricePaise: { gte: filters.minPrice, lte: filters.maxPrice },
      },
      orderBy: [{ startsAt: 'asc' }, { code: 'asc' }],
    });
  },
};
