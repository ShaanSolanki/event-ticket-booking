import { afterAll, beforeEach } from 'vitest';
import { prisma } from '../src/db/prisma.js';
import { resetDb } from './helpers/resetDb.js';

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});
