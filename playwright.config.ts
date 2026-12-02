import { defineConfig, devices } from '@playwright/test'

// E2E / visual config. Playwright browsers are NOT downloaded by `npm install`;
// run `npx playwright install chromium firefox webkit` once per machine.
//
// Visual baselines are stored per browser project (see the plan, §4.4):
// comparisons must never cross browsers, because rasterisation differs.
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      // Fonts and anti-aliasing differ slightly with GPU state; 1% of pixels is
      // enough to catch a layout change without flaking on a rendering wobble.
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
      caret: 'hide',
    },
  },
  // Serial on purpose: the dev server transforms ~100 modules per cold page and
  // five parallel Chromium contexts thrash it, which makes elements never settle
  // long enough for the actionability check. CI uses the built preview instead.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [
        ['github'],
        ['html', { outputFolder: 'test-results/report', open: 'never' }],
        // Live progress and a machine-readable summary (K-24 / K-26).
        ['./tests/e2e/reporters/stage-reporter.ts'],
      ]
    : [['list'], ['./tests/e2e/reporters/stage-reporter.ts']],
  outputDir: 'test-results/artifacts',
  // Baselines are keyed by project: rasterisation differs per engine, so a shared
  // baseline would either fail everywhere or hide a real regression (D-15 L3).
  snapshotPathTemplate: '{testDir}/snapshots/{projectName}/{testFilePath}/{arg}{ext}',
  use: {
    // Built-preview navigations can occasionally exceed 60s on a loaded machine;
    // a navigation timeout here is an environment signal, not a product failure.
    navigationTimeout: 90_000,
    // `localhost` because Vite binds the IPv6 loopback first on macOS; using
    // 127.0.0.1 makes Playwright's readiness probe fail.
    baseURL: 'http://localhost:5179',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    acceptDownloads: true,
  },
  projects: [
    {
      name: 'chromium',
      use: {
    // Built-preview navigations can occasionally exceed 60s on a loaded machine;
    // a navigation timeout here is an environment signal, not a product failure.
    navigationTimeout: 90_000, ...devices['Desktop Chrome'] },
      testIgnore: /offline\//,
    },
    // Production build: the service worker is only registered when PROD, so the
    // offline suite must not run against the dev server.
    {
      name: 'chromium-preview',
      use: {
    // Built-preview navigations can occasionally exceed 60s on a loaded machine;
    // a navigation timeout here is an environment signal, not a product failure.
    navigationTimeout: 90_000, ...devices['Desktop Chrome'], baseURL: 'http://localhost:5180' },
      testMatch: /(offline|performance)\//,
    },
    {
      name: 'firefox',
      use: {
    // Built-preview navigations can occasionally exceed 60s on a loaded machine;
    // a navigation timeout here is an environment signal, not a product failure.
    navigationTimeout: 90_000,
        ...devices['Desktop Firefox'],
        // Built output, not the dev server: a long serial run against Vite's HMR
        // server destabilised Firefox (random 180s navigations). CI also tests the
        // build, so this matches what ships.
        baseURL: 'http://localhost:5180',
        // This machine's Firefox crashes at newPage with the content sandbox on;
        // disabling it keeps the browser matrix runnable locally. CI images with
        // the sandbox available should drop these prefs.
        launchOptions: {
          // Belt and braces: this machine's Firefox crashes without both the env
          // flags and the prefs. CI images with the sandbox available can drop them.
          env: {
            MOZ_DISABLE_CONTENT_SANDBOX: '1',
            MOZ_DISABLE_GPU_SANDBOX: '1',
            MOZ_DISABLE_SANDBOX: '1',
          },
          firefoxUserPrefs: { 'security.sandbox.content.level': 0, 'webgl.disabled': true },
        },
      },
      // memory.spec.ts passes Chromium-only launch args (`--js-flags=--expose-gc`);
      // giving those to Firefox aborts the browser before the test can skip itself.
      testIgnore: [/offline\//, /performance\/memory\.spec\.ts/],
    },
    {
      name: 'webkit',
      use: {
    // Built-preview navigations can occasionally exceed 60s on a loaded machine;
    // a navigation timeout here is an environment signal, not a product failure.
    navigationTimeout: 90_000, ...devices['Desktop Safari'], baseURL: 'http://localhost:5180' },
      testIgnore: /offline\//,
    },
  ],
  webServer: [
    {
      command: 'npm run dev:site',
      url: 'http://localhost:5179',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm run build-only && npx vite preview --port 5180 --strictPort',
      url: 'http://localhost:5180',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
})
