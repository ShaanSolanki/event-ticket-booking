// Dates in tests are shown in India time, whatever the machine's zone, so
// expectations like "19:30" are stable. Node re-reads TZ when it changes.
process.env.TZ = 'Asia/Kolkata';

import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server';

// Unmount whatever each test rendered, so tests never see each other's DOM.
afterEach(() => {
  cleanup();
  server.resetHandlers();
  localStorage.clear();
});

// Any request a test did not set up a handler for fails the test, so no
// test can pass by accident against a missing endpoint.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
