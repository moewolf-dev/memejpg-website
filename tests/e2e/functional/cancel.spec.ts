import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

/**
 * K-13 / F-05: cancelling a batch must keep what already finished and must not
 * report success.
 *
 * The batch runs outputs sequentially, so the only reliable moment to cancel is
 * between two outputs. The test therefore waits for the first result to appear
 * (which means output #1 is done) and cancels immediately after — that window is
 * one output long. If the batch still finishes first, the test says so instead of
 * pretending it exercised cancellation.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

test('cancelling a batch keeps the outputs that already finished', async ({ page }) => {
  test.setTimeout(180_000)

  await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('collage-file-input').setInputFiles([
    fixture('solid-red-64x48.png'),
    fixture('solid-green-48x64.png'),
    fixture('solid-blue-64x64.png'),
    fixture('wide-320x80.png'),
    fixture('with space in name.png'),
    fixture('size-512x512.png'),
  ])
  await expect(page.getByText('6 images ready')).toBeVisible()

  // Eight 1600² outputs: the first finishes quickly, the rest keep the cancel button
  // alive long enough that the click always lands. The previous version raced a
  // three-output batch and had to swallow the case where cancel was already gone.
  await page.evaluate(() => {
    const api = (window as unknown as {
      memejpgBatchCollage?: { v1?: { configure?: (patch: unknown) => unknown } }
    }).memejpgBatchCollage?.v1
    api?.configure?.({ output: { width: 1600, height: 1600 }, count: 8, layoutId: 'shape-heart' })
  })

  await page.getByTestId('collage-generate').click()

  // Wait for the first finished output, then cancel in the next window.
  await expect(page.getByTestId('collage-download')).toBeVisible({ timeout: 120_000 })
  const cancel = page.getByTestId('collage-cancel')
  await expect(cancel).toBeVisible({ timeout: 30_000 })
  await cancel.click()
  await expect(page.getByTestId('collage-task-stage')).toContainText(/Cancel/i, { timeout: 60_000 })

  // The finished output survives the cancel, and the UI does not claim success.
  await expect(page.getByTestId('collage-download')).toBeVisible()
  await expect(page.getByTestId('collage-task-stage')).not.toContainText('Done')
})
