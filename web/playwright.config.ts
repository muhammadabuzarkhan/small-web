import { defineConfig } from '@playwright/test';

// Browser tests for the things that are hard to unit test: back, forward,
// restore, containment. They bring up their own seeded API and database on
// other ports (see backend/scripts/e2e-stack.ts), so a dev setup on 3000/4000
// can keep running.
//
//   cd backend && npm run build
//   cd web && npx playwright install chromium && npm run test:e2e
//
// PW_CHANNEL=chrome uses an installed Chrome instead of downloading Chromium.

const API = 'http://localhost:4100';
const WEB = 'http://localhost:3100';

export default defineConfig({
  testDir: './e2e',
  // one database for all of them, and some tests publish
  workers: 1,
  fullyParallel: false,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: WEB,
    channel: process.env.PW_CHANNEL || undefined,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run e2e:stack',
      cwd: '../backend',
      url: API,
      timeout: 120_000,
      reuseExistingServer: false,
      env: { PORT: '4100', WEB_ORIGIN: WEB },
    },
    {
      // a production build in its own folder, so it doesn't clash with `next dev`
      command: 'npx next build && npx next start --port 3100',
      url: WEB,
      timeout: 240_000,
      reuseExistingServer: false,
      env: { NEXT_PUBLIC_API_URL: API, NEXT_DIST_DIR: '.next-e2e' },
    },
  ],
});
