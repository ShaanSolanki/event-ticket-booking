/**
 * The test suite always runs against the dedicated test database
 * (docker compose service "db-test"), never the development one.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://kata:kata@localhost:5443/kata_test';
