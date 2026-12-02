import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

/**
 * I-04: shuffle changes the seed of a seed-sensitive layout, and lock freezes it.
 *
 * The seed is read back through `configure({})`, which returns the applied config —
 * the same value the share link carries, without needing clipboard permissions.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

type Api = {
  configure?: (patch: unknown) => { ok: boolean }
  getConfig?: () => { ok: boolean; value?: { seed: number } }
}

async function seedOf(page: import('@playwright/test').Page): Promise<number> {
  return await page.evaluate(() => {
    const api = (window as unknown as { memejpgBatchCollage?: { v1?: Api } }).memejpgBatchCollage?.v1
    const current = api?.getConfig?.()
    return current?.ok ? (current.value?.seed ?? -1) : -1
  })
}

test.describe('seed controls', () => {
  test('shuffle changes the seed and lock freezes it', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
      fixture('wide-320x80.png'),
    ])
    await expect(page.getByText('4 images ready')).toBeVisible()

    // Controls only exist for layouts whose placement uses the PRNG.
    await expect(page.getByTestId('collage-seed-controls')).toHaveCount(0)
    await page.evaluate(() => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: Api } }).memejpgBatchCollage?.v1
      api?.configure?.({ layoutId: 'random-scatter' })
    })
    await expect(page.getByTestId('collage-seed-controls')).toBeVisible()

    const before = await seedOf(page)
    expect(before).toBeGreaterThanOrEqual(0)

    await page.getByTestId('collage-shuffle').click()
    const afterShuffle = await seedOf(page)
    expect(afterShuffle).not.toBe(before)

    // Lock: the shuffle button disables and the seed stops changing.
    await page.getByTestId('collage-lock-seed').click()
    await expect(page.getByTestId('collage-shuffle')).toBeDisabled()
    const afterLock = await seedOf(page)
    expect(afterLock).toBe(afterShuffle)

    // Unlock restores the control.
    await page.getByTestId('collage-lock-seed').click()
    await expect(page.getByTestId('collage-shuffle')).toBeEnabled()
  })

  test('a non-random layout hides the controls', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-seed-controls')).toHaveCount(0)
  })
})
