import { prisma } from '../../src/db/prisma.js';
import { signToken } from '../../src/domain/auth/tokens.js';

/**
 * Test data builders. They write straight to the database (skipping the API)
 * so each test only exercises the endpoint it is about.
 */

let sequence = 0;
const next = () => ++sequence;

/** A user that already exists, plus a valid token for them. */
export async function makeUser(overrides: { role?: 'USER' | 'ADMIN'; name?: string; email?: string } = {}) {
  const n = next();
  const user = await prisma.user.create({
    data: {
      name: overrides.name ?? `Test User ${n}`,
      email: overrides.email ?? `user${n}@example.com`,
      passwordHash: 'not-used-by-these-tests',
      role: overrides.role ?? 'USER',
    },
  });
  return { user, token: signToken({ userId: user.id, role: user.role }) };
}

export function makeAdmin() {
  return makeUser({ role: 'ADMIN', name: 'Admin' });
}

export function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/** An event that already exists. Defaults to a far-future concert with plenty of seats. */
export function makeEvent(
  overrides: Partial<{
    code: string;
    name: string;
    venue: string;
    category: 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE' | 'OTHER';
    startsAt: Date;
    pricePaise: number;
    seatsAvailable: number;
  }> = {},
) {
  const n = next();
  return prisma.event.create({
    data: {
      code: `EVT-${n}`,
      name: `Test Event ${n}`,
      venue: 'Test Venue, Mumbai',
      category: 'CONCERT',
      startsAt: new Date('2030-06-01T14:00:00.000Z'),
      pricePaise: 50000,
      seatsAvailable: 100,
      ...overrides,
    },
  });
}
