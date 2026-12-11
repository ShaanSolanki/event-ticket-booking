import { setupServer } from 'msw/node';

/** The fake API for component tests. Each test adds the handlers it needs with server.use(...). */
export const server = setupServer();

/** Where the app sends requests in tests (VITE_API_URL in vite.config.ts). */
export const API = 'http://api.test';
