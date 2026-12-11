import { prisma } from '../../db/prisma.js';
import type { EventInput } from './eventTypes.js';

/** Persistence for events. Services depend on this, never on Prisma directly. */
export const eventRepo = {
  create(data: EventInput) {
    return prisma.event.create({ data });
  },

  update(id: string, data: EventInput) {
    return prisma.event.update({ where: { id }, data });
  },

  delete(id: string) {
    return prisma.event.delete({ where: { id } });
  },

  /** Events that start strictly after `moment`, soonest first. */
  findStartingAfter(moment: Date) {
    return prisma.event.findMany({
      where: { startsAt: { gt: moment } },
      orderBy: [{ startsAt: 'asc' }, { code: 'asc' }],
    });
  },
};
