import { execSync } from 'node:child_process';
import { TEST_DATABASE_URL } from './testDatabaseUrl.js';

/** Runs once before the whole suite: brings the test database schema up to date. */
export default function setup(): void {
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL, PRISMA_HIDE_UPDATE_MESSAGE: '1' },
  });
}
