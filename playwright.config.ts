import { defineConfig, devices } from '@playwright/test';
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'chrome';
export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL:
      'http://127.0.0.1:' + (process.env.PLAYWRIGHT_FIXTURE_WEB_PORT ?? '3000'),
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mobile',
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        browserName: 'chromium',
        channel,
      },
    },
    {
      name: 'tablet',
      use: { channel, viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'desktop',
      use: { channel, viewport: { width: 1440, height: 900 } },
    },
    // Safari's engine, for the trip video only. Needs `playwright install
    // webkit`; CI runs the three Chromium projects above by name.
    {
      name: 'webkit',
      testMatch: 'trip-video.spec.ts',
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
});
