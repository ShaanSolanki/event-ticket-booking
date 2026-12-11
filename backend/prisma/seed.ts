/**
 * Demo data: 1 admin, 2 users, 12 upcoming events and 1 that has already
 * happened, with bookings so every screen has something to show (a sold-out
 * event, one almost gone, a free one, cancelled and past bookings).
 *
 * Dates are relative to when the seed runs, so the demo never goes stale.
 * It REPLACES all data in the target database, so it refuses to run against
 * anything but a local database unless ALLOW_REMOTE_SEED=1 is set.
 *
 * Run: npm run db:seed -w backend
 */
import { prisma } from '../src/db/prisma.js';
import { hashPassword } from '../src/domain/auth/passwords.js';
import type { Category } from '../src/generated/prisma/enums.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A day `daysFromNow` days away at the given India (IST, UTC+5:30) wall-clock time. */
function istAt(daysFromNow: number, hour: number, minute = 0): Date {
  const day = new Date(Date.now() + daysFromNow * DAY_MS);
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute) - 330 * 60 * 1000);
}

function assertSafeTarget(url: string): void {
  const host = new URL(url).hostname;
  if (['localhost', '127.0.0.1', '::1'].includes(host) || process.env.ALLOW_REMOTE_SEED === '1') return;
  throw new Error(`Refusing to seed ${host}: the seed replaces all data. Set ALLOW_REMOTE_SEED=1 if you mean it.`);
}

interface SeedEvent {
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: Date;
  priceRupees: number;
  capacity: number;
}

const EVENTS: SeedEvent[] = [
  { code: 'RAGAS-DUSK', name: 'Ragas at Dusk', venue: 'Shanmukhananda Hall, Mumbai', category: 'CONCERT', startsAt: istAt(9, 19, 30), priceRupees: 1499, capacity: 400 },
  { code: 'DERBY-DAY', name: 'Derby Day', venue: 'Salt Lake Stadium, Kolkata', category: 'SPORTS', startsAt: istAt(16, 16), priceRupees: 650, capacity: 120 },
  { code: 'GLASS-ROOM', name: 'The Glass Room', venue: 'Prithvi Theatre, Mumbai', category: 'THEATRE', startsAt: istAt(5, 20), priceRupees: 800, capacity: 60 },
  { code: 'INFRA-SUMMIT', name: 'Infra Summit', venue: 'KTPO, Bengaluru', category: 'CONFERENCE', startsAt: istAt(30, 9, 30), priceRupees: 4200, capacity: 500 },
  { code: 'JAZZ-LAWN', name: 'Jazz on the Lawn', venue: 'NCPA, Mumbai', category: 'CONCERT', startsAt: istAt(12, 18, 30), priceRupees: 999, capacity: 250 },
  { code: 'T20-QUALIFIER', name: 'T20 Qualifier', venue: 'Chepauk Stadium, Chennai', category: 'SPORTS', startsAt: istAt(21, 19, 30), priceRupees: 1200, capacity: 800 },
  { code: 'HAMLET-HINDI', name: 'Hamlet, in Hindi', venue: 'Ranga Shankara, Bengaluru', category: 'THEATRE', startsAt: istAt(8, 19), priceRupees: 500, capacity: 180 },
  { code: 'DESIGN-DAY', name: 'Design Systems Day', venue: 'Bangalore International Centre', category: 'CONFERENCE', startsAt: istAt(40, 10), priceRupees: 2500, capacity: 300 },
  { code: 'OPEN-MIC', name: 'Open Mic Night', venue: 'The Little Room, Pune', category: 'OTHER', startsAt: istAt(3, 21), priceRupees: 300, capacity: 80 },
  { code: 'FOOD-WALK', name: 'Monsoon Food Walk', venue: 'Fort, Mumbai', category: 'OTHER', startsAt: istAt(6, 7), priceRupees: 750, capacity: 40 },
  { code: 'SITAR-MORNING', name: 'Morning Sitar Recital', venue: 'Siri Fort Auditorium, New Delhi', category: 'CONCERT', startsAt: istAt(25, 8), priceRupees: 0, capacity: 150 },
  { code: 'CITY-10K', name: 'City 10K Run', venue: 'Marine Drive, Mumbai', category: 'SPORTS', startsAt: istAt(50, 6), priceRupees: 1100, capacity: 2000 },
  // Already happened: hidden from the events list, shown as Past in My Bookings.
  { code: 'LAMPS-CONCERT', name: 'Festival of Lamps Concert', venue: 'Jawaharlal Nehru Stadium, Delhi', category: 'CONCERT', startsAt: istAt(-3, 19), priceRupees: 900, capacity: 1000 },
];

/** [user, event code, tickets, cancelled?] */
type SeedBooking = ['asha' | 'ravi', string, number, boolean?];

const BOOKINGS: SeedBooking[] = [
  ['asha', 'RAGAS-DUSK', 2],
  ['asha', 'GLASS-ROOM', 1],
  ['asha', 'JAZZ-LAWN', 3, true],
  ['asha', 'LAMPS-CONCERT', 2],
  ['asha', 'SITAR-MORNING', 1],
  ['ravi', 'RAGAS-DUSK', 270],
  ['ravi', 'DERBY-DAY', 111],
  ['ravi', 'GLASS-ROOM', 59],
  ['ravi', 'HAMLET-HINDI', 4],
  ['ravi', 'OPEN-MIC', 2, true],
  ['ravi', 'LAMPS-CONCERT', 6],
];

async function main() {
  assertSafeTarget(process.env.DATABASE_URL ?? '');
  await prisma.$executeRawUnsafe('TRUNCATE "Booking", "Event", "User" CASCADE');

  const [admin, asha, ravi] = await Promise.all([
    prisma.user.create({ data: { name: 'Box Office Admin', email: 'admin@example.com', role: 'ADMIN', passwordHash: await hashPassword('admin-pass-123') } }),
    prisma.user.create({ data: { name: 'Asha Rao', email: 'asha@example.com', passwordHash: await hashPassword('asha-pass-123') } }),
    prisma.user.create({ data: { name: 'Ravi Menon', email: 'ravi@example.com', passwordHash: await hashPassword('ravi-pass-123') } }),
  ]);
  const users = { asha, ravi };

  for (const e of EVENTS) {
    const confirmed = BOOKINGS.filter(([, code, , cancelled]) => code === e.code && !cancelled);
    const held = confirmed.reduce((sum, [, , tickets]) => sum + tickets, 0);
    const pricePaise = e.priceRupees * 100;
    const event = await prisma.event.create({
      data: {
        code: e.code,
        name: e.name,
        venue: e.venue,
        category: e.category,
        startsAt: e.startsAt,
        pricePaise,
        seatsAvailable: e.capacity - held,
      },
    });
    for (const [who, code, tickets, cancelled] of BOOKINGS) {
      if (code !== e.code) continue;
      await prisma.booking.create({
        data: {
          userId: users[who].id,
          eventId: event.id,
          tickets,
          unitPricePaise: pricePaise,
          totalPaise: BigInt(pricePaise) * BigInt(tickets),
          status: cancelled ? 'CANCELLED' : 'CONFIRMED',
          bookedAt: new Date(Math.min(Date.now(), e.startsAt.getTime()) - 7 * DAY_MS),
          cancelledAt: cancelled ? new Date(Date.now() - DAY_MS) : null,
        },
      });
    }
  }

  console.log(`Seeded ${EVENTS.length} events, ${BOOKINGS.length} bookings and 3 users:`);
  console.log(`  admin  ${admin.email} / admin-pass-123`);
  console.log(`  user   ${asha.email} / asha-pass-123`);
  console.log(`  user   ${ravi.email} / ravi-pass-123`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
