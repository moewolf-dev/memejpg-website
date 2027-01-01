import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { test, expect } from '../helpers/test'
import { getMemoryPreconditionReason } from '../helpers/system-memory'

/**
 * A-06 long run: 100 uploaded files, one 1080px output.
 *
 * This is deliberately a *tripwire*, not a benchmark: it asserts the tool finishes,
 * stays inside a generous time budget and reports a heap reading. Precise numbers
 * live in the test output and in AUDIT.md.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const png = readFileSync(path.join(FIXTURES, 'solid-red-64x48.png'))
const jpegLike = readFileSync(path.join(FIXTURES, 'wide-320x80.png'))

function hundredFiles() {
  return Array.from({ length: 100 }, (_, index) => ({
    // Unique names: duplicates are rejected as "not unique" by the planner.
    name: `bulk-${String(index + 1).padStart(3, '0')}.png`,
    mimeType: 'image/png',
    buffer: index % 2 === 0 ? png : jpegLike,
  }))
}

test.describe('100-file long run', () => {
  test('uploads, generates and reports memory', async ({ page, browserName }) => {
    // 100-file run + heap reading is memory-sensitive; skip with an explicit
    // environment reason rather than misreporting a low-memory machine as a bug.
    const memoryReason = getMemoryPreconditionReason({ maxAgeMs: 0 })
    test.skip(memoryReason !== null, memoryReason ?? '')
    test.setTimeout(180_000)

    // `load` waits for every asset including fonts/analytics; under a full-suite
    // run on Firefox that can hang for minutes. DOM readiness is enough here.
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-file-input')).toBeAttached({ timeout: 60_000 })
    const started = Date.now()
    await page.getByTestId('collage-file-input').setInputFiles(hundredFiles())
    await expect(page.getByText('100 images ready')).toBeVisible({ timeout: 90_000 })
    const uploadMs = Date.now() - started

    // Only two distinct images are used, so duplicate reuse must be allowed —
    // otherwise the planner correctly refuses with "not enough unique images".
    await page.getByTestId('collage-allow-duplicate').click()

    // The planner caps a batch at the layout's maxCount, so this stays a normal job.
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })
    await expect(page.getByTestId('collage-preview')).toBeVisible()
    const totalMs = Date.now() - started

    const heap = await page.evaluate(() => {
      const scope = performance as unknown as { memory?: { usedJSHeapSize?: number } }
      return scope.memory?.usedJSHeapSize ?? null
    })

    console.log(
      `[stress] ${browserName}: upload ${uploadMs}ms, total ${totalMs}ms, heap ${heap === null ? 'n/a' : `${(heap / 1024 / 1024).toFixed(1)} MB`}`,
    )

    // Generous budgets: this catches a pathological regression, not a slow day.
    expect(uploadMs).toBeLessThan(60_000)
    expect(totalMs).toBeLessThan(150_000)
    if (heap !== null) expect(heap).toBeLessThan(2 * 1024 * 1024 * 1024)
  })
})
