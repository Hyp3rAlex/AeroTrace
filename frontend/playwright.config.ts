import { defineConfig, devices } from '@playwright/test';

/** Needs a running stack with fresh demo data; `scripts/e2e.sh` provides one. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // one set of baselines: fonts are bundled, and the browser version is pinned
  snapshotPathTemplate: '{testDir}/baselines/{arg}{ext}',
  // WebGL runs in software here, at about 2 s per frame, and can hold up the page for several seconds after a load.
  // Assertions still wait for an exact condition and return as soon as it is met.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['junit', { outputFile: 'test-results/junit.xml' }], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:4200',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
});
