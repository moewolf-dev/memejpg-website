import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { test, expect } from '../helpers/test'
import { SCREENSHOT_CAPTURE_DISABLED_REASON, screenshotCaptureEnabled } from '../helpers/capture-safety'
import { listLayouts } from '../../../sub/batch-image-collage/core/layouts'

/**
 * K-15: every P0 layout gets a visual baseline at a standard ratio and at an
 * extreme ratio. Baselines are per project (see `snapshotPathTemplate`), so an
 * image is only ever compared against the engine that produced it.
 *
 * The seed is the default (1) and the preview downscales to 480px, so the images
 * are small and stable.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

// Derived from the registry: a new layout is covered automatically, and a layout that
// disappears makes the missing baseline obvious instead of silently reducing coverage.
const LAYOUTS = listLayouts().map((layout) => layout.id)

const RATIOS = [
  { label: 'square', width: 1080, height: 1080 },
  { label: 'tall', width: 1080, height: 1920 },
]

test.describe('layout visuals', () => {

  // Only explicit `npm run test:visual` / `test:visual:update` sets
  // PLAYWRIGHT_ALLOW_SCREENSHOTS=1. Default `npm run test:e2e` must never take
  // screenshots or record trace/video (macOS WindowServer/IOSurface crash guard;
  // see tests/e2e/helpers/capture-safety.ts and playwright.config.ts).
  // Skip at describe level so unauthorized runs do not even create pages/fixtures.
  test.skip(!screenshotCaptureEnabled(), SCREENSHOT_CAPTURE_DISABLED_REASON)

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
