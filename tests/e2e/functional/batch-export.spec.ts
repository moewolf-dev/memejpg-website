import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'
import { unzipSync } from 'fflate'

/**
 * Batch generation + ZIP export (G-02 / G-09).
 *
 * Asserts the archive is a real ZIP with one PNG per output, not just that a
 * download event fired.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

test.describe('batch export', () => {
  test('generates several collages and downloads them as one ZIP', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')

    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    // Three outputs, small canvas to keep the test fast.
    await page.getByTestId('collage-count').locator('input').fill('3')
    await page.getByTestId('collage-count').locator('input').blur()

    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })

    const downloadButton = page.getByTestId('collage-download')
    await expect(downloadButton).toContainText('ZIP')

    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
    await downloadButton.click()
    const download = await downloadPromise

    expect(download.suggestedFilename()).toMatch(/^memejpg-collage-\d{4}-\d{2}-\d{2}\.zip$/)

    const bytes = await readFile((await download.path())!)
    const entries = unzipSync(bytes)
    const names = Object.keys(entries).sort()

    expect(names).toHaveLength(3)
    // One PNG per output, sequence numbers ascending.
    expect(names).toEqual([
      'free-grid-001-1080x1080.png',
      'free-grid-002-1080x1080.png',
      'free-grid-003-1080x1080.png',
    ])

    const hashes = new Set<string>()
    for (const name of names) {
      const png = Buffer.from(entries[name])
      expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
      expect(png.readUInt32BE(16)).toBe(1080)
      expect(png.readUInt32BE(20)).toBe(1080)
      hashes.add(createHash('sha256').update(png).digest('hex'))
    }
    // A batch must not be three copies of the same collage: the image pool is
    // reshuffled per output.
    expect(hashes.size).toBeGreaterThan(1)
  })

  test('a single output still downloads directly, not as a ZIP', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([fixture('solid-red-64x48.png')])
    await expect(page.getByText('1 images ready')).toBeVisible()

    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })

    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
    await page.getByTestId('collage-download').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.png$/)
  })
})

test.describe('live preview', () => {
  test('updates without pressing generate', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()

    const preview = page.getByTestId('collage-preview')
    await expect(preview).toBeVisible({ timeout: 30_000 })
    const first = await preview.getAttribute('src')

    // Change the layout only; no generate click.
    await page.getByTestId('collage-layout-select').click()
    await page.getByRole('option', { name: 'Nine grid' }).click()

    await expect
      .poll(async () => preview.getAttribute('src'), { timeout: 30_000 })
      .not.toBe(first)
  })
})
