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
