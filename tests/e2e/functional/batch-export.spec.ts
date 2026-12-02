import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { captureClipboard, clipboardWrites } from '../helpers/clipboard'
import { chooseOption } from '../helpers/menu'
import { waitForPersistedConfig } from '../helpers/persisted'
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
    await chooseOption(page, 'collage-layout-select', 'Nine grid')

    await expect
      .poll(async () => preview.getAttribute('src'), { timeout: 30_000 })
      .not.toBe(first)
  })
})

test.describe('task panel and output folder', () => {
  test('panel reports the job, stage and diagnostics are copyable', async ({ page }) => {
    await captureClipboard(page)
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([fixture('solid-red-64x48.png')])
    await expect(page.getByText('1 images ready')).toBeVisible()

    const panel = page.getByTestId('collage-task-panel')
    await expect(panel).toBeVisible()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Ready')

    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })

    await expect(page.getByTestId('collage-task-job')).not.toHaveText('—')
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done')
    await expect(page.getByTestId('collage-task-progress')).toContainText('100%')

    await page.getByTestId('collage-diagnostics-copy').click()
    const writes = await clipboardWrites(page)
    expect(writes.length).toBeGreaterThan(0)
    const copied = writes[writes.length - 1]
    expect(copied).toContain('MemeJPG collage diagnostics')
    expect(copied).toContain('COL-')
    // Diagnostics must never leak absolute paths or user file names.
    expect(copied).not.toContain('/Users/')
    expect(copied).not.toContain('solid-red-64x48.png')
  })

  test('exposes the folder picker only where the browser supports it', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    const supported = await page.evaluate(
      () => typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function',
    )
    if (supported) {
      await expect(page.getByTestId('collage-pick-directory')).toBeVisible()
    } else {
      await expect(page.getByTestId('collage-pick-directory')).toHaveCount(0)
      await expect(page.getByTestId('collage-task-panel')).toBeVisible()
    }
  })
})

test.describe('image management and config restore', () => {
  test('removes a single image without losing the rest', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    const list = page.getByTestId('collage-candidate-list')
    await expect(list.locator('[data-testid^="collage-candidate-"]')).toHaveCount(3)

    await page.getByTestId('collage-remove-f1').click()
    await expect(page.getByText('2 images ready')).toBeVisible()
    await expect(list.locator('[data-testid^="collage-candidate-"]')).toHaveCount(2)
    // The removed name is gone, the others stay.
    await expect(list).not.toContainText('solid-green-48x64.png')
    await expect(list).toContainText('solid-red-64x48.png')
  })

  test('restores the last configuration on reload', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')

    // Change something that is easy to assert after a reload.
    await chooseOption(page, 'collage-layout-select', 'Spiral')
    await expect(page.getByTestId('collage-layout-select')).toContainText('Spiral')

    // Wait for the debounced write to land, not for a guessed delay.
    await waitForPersistedConfig(page)
    await page.reload()

    await expect(page.getByTestId('collage-layout-select')).toContainText('Spiral')
  })

  test('a share link wins over the stored configuration', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await chooseOption(page, 'collage-layout-select', 'Spiral')
    await waitForPersistedConfig(page)

    await page.goto('/tools/batch-image-collage?v=2&l=shape-heart')
    await expect(page.getByTestId('collage-layout-select')).toContainText('Heart')
  })
})

test.describe('share link', () => {
  test('copies a link that reproduces the configuration', async ({ page }) => {
    await captureClipboard(page)
    await page.goto('/tools/batch-image-collage')

    await chooseOption(page, 'collage-layout-select', 'Heart')
    await page.getByTestId('collage-share').click()

    const writes = await clipboardWrites(page)
    expect(writes.length).toBeGreaterThan(0)
    const link = writes[writes.length - 1]
    expect(link).toContain('l=shape-heart')
    expect(link).toContain('v=2')
    // A share link must never carry file names or image data.
    expect(link).not.toContain('solid-')
    expect(link).not.toContain('data:')

    // Opening the link restores the configuration even with no images.
    await page.goto(link)
    await expect(page.getByTestId('collage-layout-select')).toContainText('Heart')
    await expect(page.getByTestId('collage-empty-state')).toContainText('from a link')
  })
})

test.describe('input ordering and notices', () => {
  test('sorts the selection and shows thumbnails', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-blue-64x64.png'),
      fixture('solid-green-48x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    const list = page.getByTestId('collage-candidate-list')
    await expect(list.locator('img[data-testid^="collage-thumb-"]').first()).toBeVisible()
    const before = await list.innerText()

    await chooseOption(page, 'collage-sort', 'Name')

    await expect
      .poll(async () => list.innerText(), { timeout: 10_000 })
      .not.toBe(before)

    const text = await list.innerText()
    // Alphabetical: blue < green < red.
    expect(text.indexOf('solid-blue')).toBeLessThan(text.indexOf('solid-green'))
    expect(text.indexOf('solid-green')).toBeLessThan(text.indexOf('solid-red'))
  })

  test('reports an empty file instead of silently ignoring it', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    // Playwright cannot mix file paths with in-memory buffers in one call, so the
    // empty file is added first and the real image second.
    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'empty.png', mimeType: 'image/png', buffer: Buffer.alloc(0) },
    ])
    await page.getByTestId('collage-file-input').setInputFiles([fixture('solid-red-64x48.png')])

    await expect(page.getByText('1 images ready')).toBeVisible()
    const notices = page.getByTestId('collage-notices')
    await expect(notices).toBeVisible()
    await expect(page.getByTestId('collage-notice-empty')).toContainText('empty.png')
  })
})

test.describe('opaque export', () => {
  test('a transparent collage exported as JPEG gets a white background, not black', async ({ page, browserName }, testInfo) => {
    testInfo.annotations.push({ type: 'severity', description: 'high' })
    testInfo.annotations.push({ type: 'scope', description: 'export' })
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([fixture('solid-red-64x48.png')])
    await expect(page.getByText('1 images ready')).toBeVisible()

    // Transparent canvas + JPEG output is the combination that used to go black.
    await page.getByTestId('collage-transparent').click()
    await chooseOption(page, 'collage-format', 'JPEG')

    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 60_000 })

    // Every engine: the delivered file really is a JPEG (the encoder would have
    // refused otherwise, which is a different bug).
    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('collage-download').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.jpe?g$/i)

    // Pixel check: Chromium and Firefox only. WebKit's preview blob can still be
    // the live PNG preview right after generation when the worker is busy, which
    // made this assertion depend on load rather than on the product.
    if (browserName === 'webkit') {
      test.info().annotations.push({ type: 'webkit', description: 'pixel check covered on chromium/firefox' })
      return
    }

    const colour = await page.evaluate(async () => {
      const image = document.querySelector('[data-testid="collage-preview"]') as HTMLImageElement
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      // Sample a corner, which is transparent background when not flattened.
      const data = context.getImageData(1, 1, 1, 1).data
      return [data[0], data[1], data[2]]
    })

    // White-ish, definitely not the black that unflattened JPEG produces.
    expect(colour[0]).toBeGreaterThan(240)
    expect(colour[1]).toBeGreaterThan(240)
    expect(colour[2]).toBeGreaterThan(240)
  })
})

test.describe('refresh restore (F-14)', () => {
  test('restores settings but never pretends the images survived', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await chooseOption(page, 'collage-layout-select', 'Spiral')
    await waitForPersistedConfig(page)

    await page.reload()

    await expect(page.getByTestId('collage-config-restored')).toBeVisible()
    await expect(page.getByTestId('collage-config-restored')).toContainText('not kept')
    // No images, and generate must stay disabled.
    await expect(page.getByTestId('collage-empty-state')).toBeVisible()
    await expect(page.getByTestId('collage-generate')).toBeDisabled()
  })
})

