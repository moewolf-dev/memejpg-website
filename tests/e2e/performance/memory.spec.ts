import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'
import { getMemoryPreconditionReason } from '../helpers/system-memory'

/**
 * K-27: long-session memory curve.
 *
 * The tool promises that decoded bitmaps are released (F-05) and that the preview
 * cache is bounded (C-04). A single generation cannot show that; three sequential
 * generations can: if anything accumulates, the heap grows monotonically.
 *
 * `--expose-gc` is enabled for this file only, so the sample is taken after a real
 * collection rather than measuring the collector's mood.
 */

// This override only adds the Chromium GC flag; it MUST NOT add capture options.
// Keep trace/screenshot/video/headless inherited from playwright.config.ts
// (macOS WindowServer/IOSurface capture-safety guard).
test.use({ launchOptions: { args: ['--js-flags=--expose-gc'] } })

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

async function heapAfterGc(page: import('@playwright/test').Page): Promise<number | null> {
  return await page.evaluate(async () => {
    const scope = window as unknown as { gc?: () => void; performance: { memory?: { usedJSHeapSize?: number } } }
    scope.gc?.()
    // Give the collector a turn before reading.
    await new Promise((resolve) => setTimeout(resolve, 50))
    return scope.performance.memory?.usedJSHeapSize ?? null
  })
}

test.describe('memory across repeated generations', () => {
  test('the heap does not grow without bound', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'performance.memory is Chromium-only')
    // Low system memory can force GC/swap noise into the heap-growth assertion.
    const memoryReason = getMemoryPreconditionReason({ maxAgeMs: 0 })
    test.skip(memoryReason !== null, memoryReason ?? '')
    test.setTimeout(180_000)

    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })

    // Without the exposed collector the sample would measure the collector's mood,
    // so the test refuses to run rather than reporting a meaningless number.
    const hasGc = await page.evaluate(() => typeof (window as unknown as { gc?: unknown }).gc === 'function')
    test.skip(!hasGc, 'gc is not exposed; heap sampling would be meaningless')

    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
      fixture('wide-320x80.png'),
      fixture('with space in name.png'),
      fixture('size-512x512.png'),
    ])
    await expect(page.getByText('6 images ready')).toBeVisible()

    const samples: number[] = []
    for (let run = 1; run <= 3; run += 1) {
      await page.getByTestId('collage-generate').click()
      await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 60_000 })
      const heap = await heapAfterGc(page)
      expect(heap, `run ${run}: heap unreadable`).not.toBeNull()
      samples.push(heap as number)
    }

    const [first, , third] = samples
    console.log(`[memory] runs: ${samples.map((bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`).join(' -> ')}`)

    // Absolute sanity: a 1080px collage with 6 small inputs stays well under 512 MB.
    expect(third).toBeLessThan(512 * 1024 * 1024)

    // Growth between the first and third run must stay bounded: a leak of decoded
    // bitmaps would add tens of megabytes per run.
    const growth = third - first
    expect(growth, `heap grew ${(growth / 1024 / 1024).toFixed(1)} MB across three runs`).toBeLessThan(
      120 * 1024 * 1024,
    )
  })
})
