// Dates in tests are shown in India time, whatever the machine's zone, so
// expectations like "19:30" are stable. Node re-reads TZ when it changes.
process.env.TZ = 'Asia/Kolkata';

import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Unmount whatever each test rendered, so tests never see each other's DOM.
afterEach(() => {
  cleanup();
});
