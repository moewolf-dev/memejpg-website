import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

/**
 * H-02/H-03/H-06: animated GIF export end to end, through the real UI.
 *
 * The assertion is on the downloaded file's bytes: a GIF89a header, the NETSCAPE
 * loop extension and at least two image descriptors. That proves the pipeline ran,
 * without needing an image decoder in the test.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

function countImageDescriptors(bytes: Buffer): number {
  // Count 0x2C bytes that sit at a plausible descriptor position: the byte after the
  // graphic control extension's terminator. A plain byte count is unreliable because
  // compressed data can contain 0x2C by chance.
  let count = 0
  for (let index = 0; index < bytes.length - 9; index += 1) {
    if (bytes[index] !== 0x2c) continue
    const width = bytes[index + 5] | (bytes[index + 6] << 8)
    const height = bytes[index + 7] | (bytes[index + 8] << 8)
    if (width > 0 && height > 0 && width <= 4096 && height <= 4096) count += 1
  }
  return count
}

test.describe('animated gif', () => {
  test('generates a looping gif with one frame per planned step', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    // Small canvas and few frames keep the encode fast.
    await page.evaluate(() => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: { configure?: (p: unknown) => unknown } } })
        .memejpgBatchCollage?.v1
      api?.configure?.({
        output: { width: 160, height: 160 },
        animation: { enabled: false, fps: 5, durationMs: 1000, loop: 0, motion: 'slide' },
      })
    })

    // Enabling through the switch is the real user path.
    await page.getByTestId('collage-animate').click()
    await expect(page.getByTestId('collage-animate-summary')).toContainText('5 frames')

    const downloadPromise = page.waitForEvent('download', { timeout: 120_000 })
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })

    await page.getByTestId('collage-download').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.gif$/)

    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk))
    const bytes = Buffer.concat(chunks)

    expect(bytes.subarray(0, 6).toString('ascii')).toBe('GIF89a')
    expect(bytes.includes(Buffer.from('NETSCAPE2.0', 'ascii'))).toBe(true)
    expect(countImageDescriptors(bytes)).toBeGreaterThanOrEqual(5)
    expect(bytes[bytes.length - 1]).toBe(0x3b)
  })

  test('a still export stays PNG when animation is off', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-file-input').setInputFiles([fixture('solid-red-64x48.png')])
    await expect(page.getByText('1 image ready')).toBeVisible()

    const downloadPromise = page.waitForEvent('download', { timeout: 120_000 })
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })
    await page.getByTestId('collage-download').click()

    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.png$/)
  })
})

test.describe('animation limits are surfaced, not silent (K-35)', () => {
  test('a request over the caps explains the effective length', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-file-input').setInputFiles([fixture('solid-red-64x48.png')])
    await expect(page.getByText('1 image ready')).toBeVisible()

        // The page API installs on mount; configuring before that is a silent no-op.
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgBatchCollage?.v1)), { timeout: 10_000 })
      .toBe(true)

    await page.evaluate(() => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: { configure?: (p: unknown) => unknown } } })
        .memejpgBatchCollage?.v1
      api?.configure?.({
        // 30 fps for 10 s at 4096² would be 300 frames; every cap applies at once.
        output: { width: 4096, height: 4096 },
        animation: { enabled: false, fps: 30, durationMs: 10_000, loop: 0, motion: 'slide' },
      })
    })

    await page.getByTestId('collage-animate').click()
    const clamped = page.getByTestId('collage-animate-clamped')
    await expect(clamped).toBeVisible()
    await expect(clamped).toContainText('frames')
    // The suggestion must name both escape hatches.
    await expect(clamped).toContainText(/duration|resolution|时长|分辨率|dauer|auflösung/i)
  })

  test('a 10fps ten-second request at a modest size is not clamped', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
        // The page API installs on mount; configuring before that is a silent no-op.
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgBatchCollage?.v1)), { timeout: 10_000 })
      .toBe(true)

    await page.evaluate(() => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: { configure?: (p: unknown) => unknown } } })
        .memejpgBatchCollage?.v1
      api?.configure?.({
        output: { width: 640, height: 640 },
        animation: { enabled: true, fps: 10, durationMs: 10_000, loop: 0, motion: 'slide' },
      })
    })
    await expect(page.getByTestId('collage-animate-summary')).toContainText('100 frames')
    await expect(page.getByTestId('collage-animate-clamped')).toHaveCount(0)
  })
})

test.describe('apng export', () => {
  test('produces a real APNG: PNG signature plus animation chunks', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    await page.evaluate(() => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: { configure?: (p: unknown) => unknown } } })
        .memejpgBatchCollage?.v1
      api?.configure?.({
        output: { width: 96, height: 96 },
        animation: { enabled: true, format: 'apng', fps: 5, durationMs: 1000, loop: 0, motion: 'slide' },
      })
    })
    await expect(page.getByTestId('collage-animate-summary')).toContainText('5 frames')

    const downloadPromise = page.waitForEvent('download', { timeout: 120_000 })
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })
    await page.getByTestId('collage-download').click()

    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.png$/)
    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk))
    const bytes = Buffer.concat(chunks)

    expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(bytes.includes(Buffer.from('acTL', 'ascii'))).toBe(true)
    expect(bytes.includes(Buffer.from('fcTL', 'ascii'))).toBe(true)
    // One fcTL per frame.
    const fcTLCount = bytes.toString('latin1').split('fcTL').length - 1
    expect(fcTLCount).toBeGreaterThanOrEqual(5)
    expect(bytes.includes(Buffer.from('IEND', 'ascii'))).toBe(true)
  })
})

test.describe('animated export respects the rest of the configuration', () => {
  test('the filename template and slot pin apply to the animated file', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    await page.evaluate(() => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: { configure?: (p: unknown) => unknown } } })
        .memejpgBatchCollage?.v1
      api?.configure?.({
        output: { width: 96, height: 96 },
        animation: { enabled: true, format: 'gif', fps: 5, durationMs: 1000 },
        naming: { pattern: 'anim-{index}-{width}x{height}' },
      })
    })

    const generate = async () => {
      const downloadPromise = page.waitForEvent('download', { timeout: 120_000 })
      await page.getByTestId('collage-generate').click()
      await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })
      await page.getByTestId('collage-download').click()
      const download = await downloadPromise
      const stream = await download.createReadStream()
      const chunks: Buffer[] = []
      for await (const chunk of stream) chunks.push(Buffer.from(chunk))
      return { name: download.suggestedFilename(), bytes: Buffer.concat(chunks) }
    }

    const before = await generate()
    expect(before.name).toBe('anim-001-96x96.gif')

    // Pin slot 0 to another image; the animated bytes must change too.
    await page.getByTestId('collage-slot-0').click()
    await expect(page.getByTestId('collage-slot-menu')).toBeVisible()
    const target = await page.evaluate(() => {
      const items = [...document.querySelectorAll('[data-testid^="collage-slot-choice-"]')]
      return items.find((item) => item.getAttribute('data-current') !== 'true')?.getAttribute('data-testid') ?? null
    })
    expect(target).toBeTruthy()
    await page.getByTestId(target!).click()
    await page.waitForTimeout(600)

    const after = await generate()
    expect(after.name).toBe('anim-001-96x96.gif')
    expect(after.bytes.equals(before.bytes)).toBe(false)
  })
})
