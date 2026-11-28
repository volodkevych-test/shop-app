import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.BASE_URL;
if (!baseURL || !URL.canParse(baseURL)) {
  throw new Error('BASE_URL must be set to the absolute URL of the shop under test, e.g. http://localhost:3000');
}

const isCi = Boolean(process.env.CI || process.env.CODEBUILD_BUILD_ID);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  outputDir: './test-results',
  reporter: [
    ['list'],
    ['junit', { outputFile: './reports/junit/e2e.xml' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
