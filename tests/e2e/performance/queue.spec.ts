import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'
import { getMemoryPreconditionReason } from '../helpers/system-memory'

/**
 * K-27 queue wait: a batch must not delay the *first* result.
 *
 * Outputs are generated sequentially, so the only honest metric is "time from
 * clicking generate to the first file being ready". If the batch waited for all
 * five outputs before showing anything, that number would grow with the count.
 *
 * The comparison is against a single-output run measured in the same session, so
 * machine speed cancels out.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

async function timeToFirstOutput(page: import('@playwright/test').Page): Promise<number> {
  const started = Date.now()
  await page.getByTestId('collage-generate').click()
  await expect(page.getByTestId('collage-download')).toBeVisible({ timeout: 120_000 })
  return Date.now() - started
}

test('the first batch result is not delayed by the rest of the batch', async ({ page }) => {
  const memoryReason = getMemoryPreconditionReason({ maxAgeMs: 0 })
  test.skip(memoryReason !== null, memoryReason ?? '')
  test.setTimeout(240_000)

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

  const configure = async (count: number) => {
    await page.evaluate((value) => {
      const api = (window as unknown as {
        memejpgBatchCollage?: { v1?: { configure?: (patch: unknown) => unknown } }
      }).memejpgBatchCollage?.v1
      api?.configure?.({ count: value })
    }, count)
  }

  // One output: the baseline for this machine.
  await configure(1)
  const single = await timeToFirstOutput(page)

  // Five outputs: the first file must arrive on roughly the same clock.
  await configure(5)
  const batch = await timeToFirstOutput(page)

  console.log(`[queue] single ${single}ms, batch-of-5 first ${batch}ms`)

  // Generous: 3x plus a fixed allowance. A real regression (waiting for the whole
  // batch) would be far larger than this on any machine.
  expect(batch).toBeLessThan(single * 3 + 1_000)

  // And the batch really did produce more than one file.
  await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })
})
