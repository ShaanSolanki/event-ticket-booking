import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server';

// Whole-page tests render the app, wait for MSW and re-render; with every
// test file running in parallel on a modest machine that can pass 1 s, so
// findBy/waitFor wait up to 3 s before failing.
configure({ asyncUtilTimeout: 3000 });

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
