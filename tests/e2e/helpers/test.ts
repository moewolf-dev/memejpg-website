/**
 * Shared Playwright `test`/`expect`.
 *
 * Kept as a module so every spec imports the same object; stage statistics are
 * derived by the reporter from the stable error code (see
 * `tests/e2e/reporters/classify.ts`), which needs no page access and works even
 * after the page is gone.
 */
export { test, expect } from '@playwright/test'
