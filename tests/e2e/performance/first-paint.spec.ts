import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { test, expect } from '../helpers/test'
import { getMemoryPreconditionReason } from '../helpers/system-memory'

/**
 * K-27 response-time budgets, measured against the built preview (not the dev
 * server), so the numbers match what a visitor downloads.
 *
 * Budgets are deliberately generous: this is a regression tripwire for "something
 * made the tool slow", not a benchmark. The measured values are printed so the
 * plan can record them.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

const BUDGETS = {
  interactiveMs: 4_000,
  previewMs: 6_000,
  generateMs: 10_000,
}

test.describe('first paint and preview response', () => {
  test('the tool page becomes interactive quickly', async ({ page }) => {
    const memoryReason = getMemoryPreconditionReason({ maxAgeMs: 0 })
    test.skip(memoryReason !== null, memoryReason ?? '')
    const started = Date.now()
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-file-input')).toBeAttached()
    const interactiveMs = Date.now() - started

    console.log(`[perf] interactive in ${interactiveMs}ms`)
    expect(interactiveMs).toBeLessThan(BUDGETS.interactiveMs)
  })

  test('the live preview appears quickly after upload', async ({ page }) => {
    const memoryReason = getMemoryPreconditionReason({ maxAgeMs: 0 })
    test.skip(memoryReason !== null, memoryReason ?? '')
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-file-input')).toBeAttached()

    const started = Date.now()
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: BUDGETS.previewMs })
    const previewMs = Date.now() - started

    console.log(`[perf] preview in ${previewMs}ms`)
    expect(previewMs).toBeLessThan(BUDGETS.previewMs)
  })

  test('the first generated file arrives inside the budget', async ({ page }) => {
    const memoryReason = getMemoryPreconditionReason({ maxAgeMs: 0 })
    test.skip(memoryReason !== null, memoryReason ?? '')
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()

    const started = Date.now()
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-download')).toBeVisible({ timeout: BUDGETS.generateMs })
    const generateMs = Date.now() - started

    console.log(`[perf] first output in ${generateMs}ms`)
    expect(generateMs).toBeLessThan(BUDGETS.generateMs)
  })
})
