import { expect, type Page } from '@playwright/test'

export const RECENT_CONFIG_KEY = 'memejpg.collage.recent'

/**
 * Waits until the debounced config write has actually landed in localStorage.
 *
 * A fixed `waitForTimeout(900)` is a guess: under a full-suite load the debounce
 * timer can fire late and the reload then restores nothing. Polling the real
 * storage key tests what the product promises (persistence) instead of a timing
 * assumption.
 */
export async function waitForPersistedConfig(page: Page, timeout = 15_000): Promise<void> {
  await expect
    .poll(async () => page.evaluate((key) => window.localStorage.getItem(key), RECENT_CONFIG_KEY), { timeout })
    .not.toBeNull()
}
