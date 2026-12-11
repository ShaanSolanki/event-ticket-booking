/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    testTimeout: 15_000,
    // Tests talk to a fake API at this address, served by MSW.
    // Dates are shown in India time whatever the machine's zone, so "19:30" is stable.
    env: { VITE_API_URL: 'http://api.test', TZ: 'Asia/Kolkata' },
  },
});
