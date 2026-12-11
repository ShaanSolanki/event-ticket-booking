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
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // The entry point only mounts <App/>; the styleguide is a design review page, not app behaviour.
      exclude: ['src/main.tsx', 'src/test/**', 'src/**/*.test.{ts,tsx}', 'src/vite-env.d.ts', 'src/pages/StyleguidePage.tsx'],
    },
    // Tests talk to a fake API at this address, served by MSW.
    // Dates are shown in India time whatever the machine's zone, so "19:30" is stable.
    env: { VITE_API_URL: 'http://api.test', TZ: 'Asia/Kolkata' },
  },
});
