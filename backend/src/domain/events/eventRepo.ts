import { prisma } from '../../db/prisma.js';
import type { EventInput } from './eventTypes.js';

/** Persistence for events. Services depend on this, never on Prisma directly. */
export const eventRepo = {
  create(data: EventInput) {
    return prisma.event.create({ data });
  },

  findAll() {
    return prisma.event.findMany();
  },
};
