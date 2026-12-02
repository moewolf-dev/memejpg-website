import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

/**
 * K-15: every P0 layout gets a visual baseline at a standard ratio and at an
 * extreme ratio. Baselines are per project (see `snapshotPathTemplate`), so these
 * images are only ever compared against Chromium's own output.
 *
 * The seed is the default (1) and the preview downscales to 480px, so the images
 * are small and stable.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

const LAYOUTS = [
  'free-grid',
  'ladder-123',
  'nine-grid',
  'horizontal-strip',
  'vertical-strip',
  'masonry',
  'center-focus',
  'radial-rings',
  'spiral',
  'random-scatter',
  'shape-star',
  'shape-heart',
  'shape-circle',
  'shape-square',
  'shape-triangle',
]

const RATIOS = [
  { label: 'square', width: 1080, height: 1080 },
  { label: 'tall', width: 1080, height: 1920 },
]

test.describe('layout visuals', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'chromium is the reference engine for baselines')

  for (const layoutId of LAYOUTS) {
    for (const ratio of RATIOS) {
      test(`${layoutId} at ${ratio.label}`, async ({ page }, testInfo) => {
        // K-23: declare the subject so the reporter can aggregate by layout.
        testInfo.annotations.push({ type: 'layout', description: layoutId })
        await page.goto('/tools/batch-image-collage')
        await page.getByTestId('collage-file-input').setInputFiles([
          fixture('solid-red-64x48.png'),
          fixture('solid-green-48x64.png'),
          fixture('solid-blue-64x64.png'),
          fixture('wide-320x80.png'),
          fixture('with space in name.png'),
        ])
        await expect(page.getByText('5 images ready')).toBeVisible()

        // Configure through the page API: no menu interactions, no flakiness.
        await page.evaluate(
          async ({ layout, width, height }) => {
            const api = (window as unknown as {
              memejpgBatchCollage?: { v1?: { configure?: (patch: unknown) => unknown } }
            }).memejpgBatchCollage?.v1
            api?.configure?.({ layoutId: layout, output: { width, height } })
          },
          { layout: layoutId, width: ratio.width, height: ratio.height },
        )

        // The live preview re-renders after the config change.
        const preview = page.getByTestId('collage-preview')
        await expect(preview).toBeVisible({ timeout: 30_000 })
        await expect(preview).toHaveScreenshot(`${layoutId}-${ratio.label}.png`)
      })
    }
  }
})
