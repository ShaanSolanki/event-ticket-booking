import { prisma } from '../../src/db/prisma.js';

/**
 * Empties every application table so each test starts from a known state.
 * Tables are discovered at runtime, so new models are covered without editing
 * this helper. Prisma's own migration history table is left alone.
 */
export async function resetDb(): Promise<void> {
  // Guard: this TRUNCATEs everything, so refuse to run against anything but a test database.
  if (!process.env.DATABASE_URL?.includes('test')) {
    throw new Error('resetDb refused to run: DATABASE_URL does not point at a test database');
  }

  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;

  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}
