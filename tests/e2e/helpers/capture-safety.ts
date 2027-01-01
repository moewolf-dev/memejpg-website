/**
 * Playwright capture-safety contract (macOS WindowServer / IOSurface).
 *
 * Background (do not regress):
 * Playwright 1.65 enables Chromium's experimental `CDPScreenshotNewSurface`
 * feature by default. On macOS, repeated automatic capture requests — trace
 * screenshots recorded by `trace: 'retain-on-failure'`, failure screenshots
 * (`screenshot: 'only-on-failure'`) and long-lived visual runs — accumulated
 * tens of thousands of IOSurface regions in WindowServer and ended in
 * `WSIOSurfaceDebugTallyAndAbort` / `abort()`, restarting the graphical session.
 *
 * Enforcement layers for every present and future tool/test:
 * 1. `playwright.config.ts`: forces `PLAYWRIGHT_LEGACY_SCREENSHOT=1`, sets
 *    `headless: true`, `trace/screenshot/video: 'off'`, blocks `--headed`,
 *    `--ui`, `--debug` and `PWDEBUG`, and validates every project at load time.
 * 2. `tests/e2e/helpers/test.ts`: auto fixture asserts the safe project options.
 * 3. `scripts/check-test-hygiene.mjs`: statically rejects capture-option
 *    overrides, headed launches, direct screenshot calls outside `visual/`, and
 *    visual specs without this opt-in gate.
 * 4. `scripts/check-live.mjs`: forces the legacy screenshot path for Chromium.
 *
 * Visual baseline screenshots are the ONLY permitted capture path. They stay
 * headless + legacy-screenshot and require an explicit opt-in env var set by
 * `npm run test:visual` / `npm run test:visual:update`. Never set this env by
 * default and never enable trace/video/failure screenshots.
 */
export const SCREENSHOT_CAPTURE_ENV = 'PLAYWRIGHT_ALLOW_SCREENSHOTS'

export const SCREENSHOT_CAPTURE_DISABLED_REASON =
  'Visual screenshot capture is opt-in to avoid macOS WindowServer/IOSurface accumulation; run npm run test:visual.'

/** True only when an explicit visual-baseline run opted in. */
export function screenshotCaptureEnabled(): boolean {
  return process.env[SCREENSHOT_CAPTURE_ENV] === '1'
}

/**
 * Runtime assertion used by the shared E2E fixture. `playwright.config.ts`
 * sets this before workers spawn; a missing value means someone launched a
 * browser outside the guarded config and the test must fail loudly.
 */
export function assertLegacyScreenshotPath(env: NodeJS.ProcessEnv = process.env): void {
  if (env.PLAYWRIGHT_LEGACY_SCREENSHOT !== '1') {
    throw new Error(
      'PLAYWRIGHT_LEGACY_SCREENSHOT=1 is required: Chromium CDPScreenshotNewSurface must stay disabled to avoid macOS WindowServer/IOSurface crashes.',
    )
  }
}
