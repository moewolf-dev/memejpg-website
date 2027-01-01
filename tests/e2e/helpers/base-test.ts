import { test as base, expect } from '@playwright/test'

import { assertLegacyScreenshotPath } from './capture-safety'

/**
 * Base Playwright test for EVERY E2E spec.
 *
 * Included automatically by:
 * - `tests/e2e/helpers/test.ts` (plus third-party request blocking), used by most suites;
 * - offline and privacy suites import this module directly because they intentionally
 *   observe real unblocked requests/service-worker behaviour.
 *
 * The auto `captureSafety` fixture fails loudly if a future project/test tries to
 * override the global capture contract. System-memory preflight happens once in
 * `tests/e2e/global-setup.ts` before any browser starts, and long/perf specs call
 * `getMemoryPreconditionReason()` in their test bodies so memory pressure is
 * reported as an explicit environment precondition instead of a product failure.
 * Background: tests/e2e/helpers/capture-safety.ts and system-memory.ts.
 */
export const baseTest = base.extend<{ captureSafety: void }>({
  captureSafety: [
    async ({ context }, use, testInfo) => {
      void context
      // Playwright config normally sets this before the worker starts; keep the
      // assertion here so tests using this shared fixture cannot outrun it.
      assertLegacyScreenshotPath()
      const useOptions = testInfo.project.use as Record<string, unknown>
      for (const key of ['trace', 'screenshot', 'video'] as const) {
        if (useOptions[key] !== undefined && useOptions[key] !== 'off') {
          throw new Error(`Capture safety violation: project option ${key}=${String(useOptions[key])} must stay "off".`)
        }
      }
      if (useOptions.recordVideo !== undefined) throw new Error('Capture safety violation: recordVideo is forbidden.')
      if (useOptions.headless === false) throw new Error('Capture safety violation: headed Playwright is forbidden.')
      await use()
    },
    { auto: true },
  ],
})

export const test = baseTest
export { expect }
export type { BrowserContext, Page } from '@playwright/test'
