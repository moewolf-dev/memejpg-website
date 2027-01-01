import { defineConfig, devices } from '@playwright/test'

// macOS WindowServer/IOSurface safety guard.
//
// Playwright 1.65 enables Chromium's `CDPScreenshotNewSurface` feature by default.
// Repeated automatic captures (trace screenshots, failure screenshots, video/visual
// captures) have been observed to accumulate tens of thousands of IOSurface regions
// in WindowServer on this machine and end in `WSIOSurfaceDebugTallyAndAbort` abort.
// Force Chromium's legacy screenshot path for every launch, keep automatic
// tracing/screenshot/video off, and require explicit opt-in for headed/UI runs.
process.env.PLAYWRIGHT_LEGACY_SCREENSHOT = '1'

const headedRequested =
  process.argv.includes('--headed') ||
  process.argv.includes('--ui') ||
  process.argv.includes('--debug') ||
  Boolean(process.env.PWDEBUG)
if (headedRequested && process.env.PLAYWRIGHT_ALLOW_HEADED !== '1') {
  throw new Error(
    'Headed/debug Playwright/UI runs are disabled by default to avoid macOS WindowServer/IOSurface capture crashes. ' +
      'Run headless tests, or explicitly opt in with PLAYWRIGHT_ALLOW_HEADED=1 only when necessary.',
  )
}

// Playwright's CLI has `--trace <mode>` which can override the config's
// `trace: 'off'`. Reject any non-off trace mode from `--trace on`,
// `--trace=retain-on-failure`, etc., so a rerun of the long privacy/full suite
// cannot silently re-enable continuous screenshot capture.
function cliOptionValue(flag: string): string | undefined {
  for (let index = 0; index < process.argv.length; index += 1) {
    const argument = process.argv[index]
    if (argument === flag) return process.argv[index + 1]
    if (argument.startsWith(`${flag}=`)) return argument.slice(flag.length + 1)
  }
  return undefined
}
const cliTrace = cliOptionValue('--trace')
if (cliTrace !== undefined && cliTrace !== 'off') {
  throw new Error(
    `Playwright CLI --trace ${cliTrace} is forbidden by the macOS WindowServer/IOSurface capture-safety guard; tracing must stay off.`,
  )
}

// E2E / visual config. Playwright browsers are NOT downloaded by `npm install`;
// run `npx playwright install chromium firefox webkit` once per machine.
//
// Visual baselines are stored per browser project (see the plan, §4.4):
// comparisons must never cross browsers, because rasterisation differs.
const config = defineConfig({
  testDir: './tests/e2e',
  // Preflight before any browser launches: memory availability + capture guards.
  globalSetup: './tests/e2e/global-setup.ts',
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
    // Never open native windows or record automatic capture artifacts. Trace
    // screenshots + failure screenshots were the source of repeated IOSurface
    // capture pressure; keep them off unless a specific opt-in visual run asks
    // for explicit `toHaveScreenshot` baselines.
    headless: true,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    // Built-preview navigations can occasionally exceed 60s on a loaded machine;
    // a navigation timeout here is an environment signal, not a product failure.
    navigationTimeout: 90_000,
    // `localhost` because Vite binds the IPv6 loopback first on macOS; using
    // 127.0.0.1 makes Playwright's readiness probe fail.
    baseURL: 'http://localhost:5179',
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
      // Disable only the local inspection devtools plugin for this test dev server;
      // its RPC WebSocket frames otherwise pollute privacy/WS audits. Merged with process.env.
      env: { MEMEJPGB_DISABLE_VUE_DEVTOOLS: '1' },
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

// Capture-safety invariants are validated for every present and future project.
// If a later tool/test adds a project that accidentally re-enables trace/
// screenshot/video, turns on headed mode or records video, config load fails
// immediately instead of silently creating WindowServer capture load.
const captureKeys = ['trace', 'screenshot', 'video'] as const
const rootUse = (config.use ?? {}) as Record<string, unknown>
if (rootUse.headless !== true) {
  throw new Error('Capture safety: root use.headless must remain true (macOS WindowServer/IOSurface guard).')
}
for (const key of captureKeys) {
  if (rootUse[key] !== 'off') {
    throw new Error(`Capture safety: root use.${key} must remain "off" (macOS WindowServer/IOSurface guard).`)
  }
}
if (rootUse.recordVideo !== undefined) throw new Error('Capture safety: recordVideo is forbidden.')
for (const project of config.projects ?? []) {
  const projectUse = (project.use ?? {}) as Record<string, unknown>
  if (projectUse.headless === false) {
    throw new Error(`Capture safety: project ${project.name} must stay headless.`)
  }
  for (const key of captureKeys) {
    if (projectUse[key] !== undefined && projectUse[key] !== 'off') {
      throw new Error(`Capture safety: project ${project.name} use.${key} must stay "off".`)
    }
  }
  if (projectUse.recordVideo !== undefined) {
    throw new Error(`Capture safety: project ${project.name} recordVideo is forbidden.`)
  }
  const launch = projectUse.launchOptions as { headless?: unknown } | undefined
  if (launch?.headless === false) {
    throw new Error(`Capture safety: project ${project.name} launchOptions.headless is forbidden.`)
  }
}

export default config
