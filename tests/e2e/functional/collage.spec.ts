import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { type Page } from '@playwright/test'
import { test, expect } from '../helpers/test'

/**
 * First real-browser smoke test for the collage tool.
 *
 * It answers the questions the unit tests cannot: does the page mount with
 * Vuetify + i18n, does `createImageBitmap` decode our fixtures, does the canvas
 * actually paint, and does a real PNG land in the downloads folder.
 */

// The package is ESM, so __dirname does not exist.
const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')

const fixture = (name: string) => path.join(FIXTURES, name)

/** Reads width/height from a PNG's IHDR chunk (bytes 16..24). */
function pngSize(bytes: Buffer): { width: number; height: number } {
  const signature = bytes.subarray(0, 8).toString('hex')
  expect(signature, 'downloaded file is a PNG').toBe('89504e470d0a1a0a')
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

async function openTool(page: Page): Promise<void> {
  await page.goto('/tools/batch-image-collage')
  // App.vue's logo is also an h1, so match on the accessible name.
  await expect(page.getByRole('heading', { name: 'Batch Image Collage Maker' })).toBeVisible()
}

async function addImages(page: Page, names: string[]): Promise<void> {
  await page.getByTestId('collage-file-input').setInputFiles(names.map(fixture))
  await expect(page.getByText(`${names.length} images ready`)).toBeVisible()
}

test.describe('collage tool', () => {
  test('generates and downloads a collage from local images', async ({ page }) => {
    await openTool(page)
    await addImages(page, ['solid-red-64x48.png', 'solid-green-48x64.png', 'solid-blue-64x64.png'])

    const generate = page.getByTestId('collage-generate')
    await expect(generate).toBeEnabled()
    await generate.click()

    const preview = page.getByTestId('collage-preview')
    await expect(preview).toBeVisible({ timeout: 45_000 })

    // The preview is a blob URL of the encoded file.
    await expect(preview).toHaveAttribute('src', /^blob:/)

    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
    await page.getByTestId('collage-download').click()
    const download = await downloadPromise

    expect(download.suggestedFilename()).toBe('free-grid-001-1080x1080.png')

    const file = await download.path()
    expect(file).toBeTruthy()
    const bytes = await readFile(file!)
    expect(pngSize(bytes)).toEqual({ width: 1080, height: 1080 })
  })

  test('honours a different layout and output size', async ({ page }) => {
    await openTool(page)
    await addImages(page, [
      'solid-red-64x48.png',
      'solid-green-48x64.png',
      'solid-blue-64x64.png',
      'wide-320x80.png',
      'with space in name.png',
    ])

    // Layout: Nine grid
    await page.getByTestId('collage-layout-select').click()
    await page.getByRole('option', { name: 'Nine grid' }).click()

    // Size: Instagram Story preset (1080x1920 — the 2026 9:16 canvas)
    await page.getByTestId('collage-preset-select').click()
    await page.getByRole('option', { name: /Instagram · Story \/ Reels 全屏图/ }).first().click()

    await page.getByTestId('collage-generate').click()
    // 60s: the full-suite run keeps one worker busy with ~85 specs per engine.
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })

    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
    await page.getByTestId('collage-download').click()
    const download = await downloadPromise

    expect(download.suggestedFilename()).toContain('nine-grid')
    expect(download.suggestedFilename()).toContain('1080x1920')

    const bytes = await readFile((await download.path())!)
    expect(pngSize(bytes)).toEqual({ width: 1080, height: 1920 })
  })

  test('reports unsupported files without blocking the rest', async ({ page }) => {
    await openTool(page)

    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('broken.png'),
    ])

    await expect(page.getByText('1 image ready')).toBeVisible()
    await expect(page.getByText('1 files skipped')).toBeVisible()

    // The valid image still produces a collage.
    await page.getByTestId('collage-generate').click()
    // 60s: the full-suite run keeps one worker busy with ~85 specs per engine.
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })
  })

  test('cannot generate without images', async ({ page }) => {
    await openTool(page)
    await expect(page.getByTestId('collage-generate')).toBeDisabled()
    await expect(page.getByTestId('collage-preview')).toHaveCount(0)
  })

  test.skip('uses the first frame of an animated input and says so', async () => {
    // Pending: needs an animated fixture. Tracked by C-06 / H-06.
  })
})
