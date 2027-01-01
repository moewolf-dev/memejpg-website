import { baseTest, expect } from './base-test'

/**
 * Shared `test`/`expect` for every suite that drives the tool page.
 *
 * The auto fixture blocks third-party hosts (fonts, analytics). Two reasons:
 *
 * - determinism: the `load` event waits for those requests, and in an offline or
 *   restricted environment they hang, which looked like a product timeout (three
 *   Firefox failures in one run were all `page.goto ... waiting until "load"`);
 * - privacy: the tool must render identically with no network at all, and this
 *   makes it the default condition of every test.
 *
 * Offline and privacy suites import `./base-test` directly because they need real
 * unblocked requests/service-worker behaviour; they still inherit the capture-safety
 * fixture, and every Playwright run inherits the global headless/no-capture config
 * plus the memory preflight in `tests/e2e/global-setup.ts`.
 */
const THIRD_PARTY = [
  /fonts\.googleapis\.com/,
  /fonts\.gstatic\.com/,
  /googletagmanager\.com/,
  /google-analytics\.com/,
  /googleadservices\.com/,
]

export const test = baseTest.extend<{ blockThirdParty: void }>({
  blockThirdParty: [
    async ({ context }, use) => {
      await context.route('**/*', async (route) => {
        const url = route.request().url()
        if (THIRD_PARTY.some((pattern) => pattern.test(url))) {
          await route.abort('blockedbyclient')
          return
        }
        await route.fallback()
      })
      await use()
    },
    { auto: true },
  ],
})

export { expect }
