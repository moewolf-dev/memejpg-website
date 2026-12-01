import { expect, test } from '@playwright/test'

import { CORRUPT_PNG } from '../../fixtures/formats'

/**
 * K-13 retry affordances.
 *
 * The retry *budget* itself is covered by unit tests (`core/recovery.spec.ts`),
 * because a retryable failure cannot be produced deterministically through the UI:
 * the executor caps the slot count by the number of candidates, so "not enough
 * unique images" does not occur from the normal flow.
 *
 * What is tested here is the branch users actually see for the failures that do
 * occur: a non-retryable decode error must offer neither a retry button nor a
 * misleading "retries used up" badge.
 */

test.describe('retry budget', () => {
  test('a non-retryable failure offers no retry and no "used up" claim', async ({ page }) => {
    test.setTimeout(120_000)

    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from(CORRUPT_PNG) },
    ])
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Failed', { timeout: 60_000 })

    // The decode failure is not retryable: no retry button, and no misleading
    // "retries used up" badge.
    await expect(page.getByTestId('collage-retry')).toHaveCount(0)
    await expect(page.getByTestId('collage-retry-exhausted')).toHaveCount(0)
    // Instead the panel shows the registry's recovery action.
    await expect(page.getByTestId('collage-error-action')).toBeVisible()
  })
})
