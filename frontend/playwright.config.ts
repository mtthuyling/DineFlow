import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  globalSetup: './tests/browser/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 180000,
  expect: { timeout: 25000 },
  reporter: [['list'], ['json', { outputFile: '../.rebuild-check/browser-report.json' }]],
  use: {
    headless: true,
    actionTimeout: 15000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(process.env.DINEFLOW_CHROME_PATH
      ? { launchOptions: { executablePath: process.env.DINEFLOW_CHROME_PATH } }
      : {}),
  },
  outputDir: '../.rebuild-check/browser-results',
});
