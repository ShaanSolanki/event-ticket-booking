import { prisma } from '../../db/prisma.js';
import type { Role } from '../../generated/prisma/enums.js';

/** Persistence for users. Services depend on this, never on Prisma directly. */
export const userRepo = {
  create(data: { name: string; email: string; passwordHash: string; role?: Role }) {
    return prisma.user.create({ data });
  },

  findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  },
};
