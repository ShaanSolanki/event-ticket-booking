import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';

/**
 * The fixed moment every time-sensitive test runs at, so "upcoming", "past"
 * and "starts exactly now" never depend on the real clock.
 */
export const NOW = new Date('2030-01-01T10:00:00.000Z');

/** The app with its clock frozen at NOW. */
export const appAtNow = createApp({ now: () => NOW });

/** An event's current seat count, read straight from the database. */
export async function seatsLeft(eventId: string): Promise<number> {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}
