import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './tests/testDatabaseUrl.js';

export default defineConfig({
  test: {
    environment: 'node',
    // Every test file shares one real Postgres database, so files run one at a
    // time; otherwise one file's resetDb() would wipe another file's data mid-test.
    fileParallelism: false,
    globalSetup: ['./tests/globalSetup.ts'],
    setupFiles: ['./tests/setup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: 'test-only-secret',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/generated/**', 'src/server.ts'],
      reporter: ['text', 'text-summary', 'json-summary', 'html'],
    },
  },
});
