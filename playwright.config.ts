import { defineConfig, devices } from '@playwright/test';
import { API_URL, MOCK_SAM_URL, WEB_URL } from './tests/support/env.ts';

const isCI = !!process.env.CI;
/**
 * In CI each project runs as its own job against its own Docker Compose stack, so nothing
 * is shared between api, ui and resilience. Then resilience only needs `setup`, and the three
 * jobs run side by side. Locally (one shared stack) it must wait for api + ui.
 */
const isolatedStack = process.env.PW_ISOLATED_STACK === 'true';

/**
 * Project graph:
 *
 *   setup ──► api ─────┐
 *        └──► ui  ─────┴──► resilience
 *
 * - setup:      resets data, ingests fixtures, creates shared personas, saves signed-in state
 * - api:        HTTP-level tests, no browser
 * - ui:         browser tests (Chromium)
 * - resilience: breaks the mock SAM.gov on purpose (quota, 500s, bad JSON). It changes shared
 *               state, so on a shared stack it runs alone, after everything else.
 */
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  // CI: annotations on the PR + a blob per job; the workflow merges blobs into one HTML report.
  reporter: isCI ? [['github'], ['blob'], ['list']] : [['list'], ['html', { open: 'never' }]],
  expect: { timeout: 7_000 },
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Video needs Playwright's ffmpeg; PW_VIDEO=off skips it when browsers aren't installed by Playwright.
    video: process.env.PW_VIDEO === 'off' ? 'off' : 'retain-on-failure',
    launchOptions: {
      // Lets you point at an installed Chrome instead of downloading browsers.
      executablePath: process.env.PW_CHROMIUM_EXECUTABLE || undefined,
    },
  },
  projects: [
    { name: 'setup', testMatch: /setup\/.*\.setup\.ts/ },
    {
      name: 'api',
      testDir: './tests/api',
      dependencies: ['setup'],
      use: { baseURL: API_URL },
    },
    {
      name: 'ui',
      testDir: './tests/ui',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'resilience',
      testDir: './tests/resilience',
      dependencies: isolatedStack ? ['setup'] : ['api', 'ui'],
      fullyParallel: false,
      use: { baseURL: API_URL },
    },
  ],
  // Optional: let Playwright start the stack without Docker (needs a local Postgres).
  // PW_START_SERVERS=true pnpm test:e2e
  webServer:
    process.env.PW_START_SERVERS === 'true'
      ? [
          {
            command: 'node apps/mock-sam/src/index.ts',
            url: `${MOCK_SAM_URL}/health`,
            reuseExistingServer: true,
          },
          {
            command: 'node apps/api/src/index.ts',
            url: `${API_URL}/api/health`,
            reuseExistingServer: true,
            env: {
              NODE_ENV: 'test',
              TEST_HOOKS: 'true',
              SAM_TIMEOUT_MS: '3000',
              SAM_RETRY_BASE_MS: '100',
              SAM_MAX_RETRIES: '2',
              APP_URL: WEB_URL,
            },
          },
          {
            command: 'pnpm --filter @bidradar/web dev',
            url: WEB_URL,
            reuseExistingServer: true,
          },
        ]
      : undefined,
});
