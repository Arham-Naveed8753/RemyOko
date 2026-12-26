import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  timeout: 60_000,
  workers: '75%', // most of each test is waiting for cards to settle
  use: { baseURL: 'http://localhost:4322' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  // tests run against a fresh production build, on their own port so a dev server is never picked up.
  // REUSE_SERVER=1 skips the build and uses a preview that is already running there.
  webServer: [
    {
      command: 'npm run build && npm run preview -- --port 4322',
      url: 'http://localhost:4322',
      timeout: 120_000,
      reuseExistingServer: !!process.env.REUSE_SERVER,
      // enquiries go to the stand-in below, whatever .env says
      env: {
        RESEND_BASE_URL: 'http://localhost:4399',
        RESEND_API_KEY: 'test',
        BRIEF_TO: 'owner@example.com',
        BRIEF_FROM: 'Test <test@example.com>',
      },
    },
    { command: 'node tests/fake-resend.mjs', url: 'http://localhost:4399', reuseExistingServer: !!process.env.REUSE_SERVER },
  ],
});
