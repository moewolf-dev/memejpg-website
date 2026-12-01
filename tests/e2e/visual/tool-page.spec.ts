import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { CORRUPT_PNG } from '../../fixtures/formats'

/**
 * K-39 visual baselines.
 *
 * Snapshots are stored per project (`tests/e2e/snapshots/<project>/...`): visually
 * comparing engines is explicitly forbidden by D-15 L3, because rasterisation
 * differs. Chromium is the reference engine for now; adding Firefox/WebKit means
 * running `--update-snapshots` for those projects, not copying files.
 *
 * Dynamic regions (job id, timings, dates) are masked so a baseline does not churn
 * on every run.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

test.describe('tool page visuals', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'chromium is the reference engine for baselines')

  test.beforeEach(async ({ page }) => {
    // Keep motion and font loading stable across runs.
    await page.emulateMedia({ reducedMotion: 'reduce' })
  })

  test('empty state', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await expect(page.getByTestId('collage-file-input')).toBeAttached()
    await expect(page).toHaveScreenshot('empty-state.png', { fullPage: false })
  })

  test('batch controls filled in', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    await expect(page.getByTestId('collage-candidate-list')).toHaveScreenshot('candidate-list.png')
    await expect(page.getByTestId('collage-task-panel')).toHaveScreenshot('task-panel-idle.png', {
      mask: [
        page.getByTestId('collage-task-job'),
        page.getByTestId('collage-task-progress'),
        page.getByText(/Elapsed/).locator('..'),
      ],
    })
  })

  // K-39: the tool page in non-English locales. Two are enough to catch layout
  // overflow in practice (Chinese is short, Japanese is wide); the other four are
  // recorded as unverified in the plan rather than implied covered.
  for (const locale of ['zh', 'ja']) {
    test(`tool page in ${locale}`, async ({ page }) => {
      await page.goto(`/tools/batch-image-collage?lang=${locale}`)
      await expect(page.getByTestId('collage-file-input')).toBeAttached()
      // The locale actually applied: the tool title comes from the collage
      // namespace, and there are two h1s on the page (logo + tool title).
      await expect(
        page.getByRole('heading', { level: 1 }).filter({ hasText: locale === 'zh' ? '拼接' : 'コラージュ' }),
      ).toBeVisible()
      await expect(page).toHaveScreenshot(`empty-state-${locale}.png`, { fullPage: false })
    })
  }

  // K-16: the two dimensions that change layout the most — dark mode and a narrow
  // phone viewport. Both are screenshotted on the same page config so a diff points
  // at the theme/viewport rather than at content.
  test('dark mode', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('theme-mode', 'dark'))
    await page.goto('/tools/batch-image-collage')
    await expect(page.getByTestId('collage-file-input')).toBeAttached()
    // Vuetify puts the theme class on the application root, not on <html>.
    await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)
    await expect(page).toHaveScreenshot('empty-state-dark.png', { fullPage: false })
  })

  test('mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/tools/batch-image-collage')
    await expect(page.getByTestId('collage-file-input')).toBeAttached()
    await expect(page).toHaveScreenshot('empty-state-mobile.png', { fullPage: false })
  })

  test('failed job shows the error, recovery action and no retry', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from(CORRUPT_PNG) },
    ])
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Failed', { timeout: 60_000 })

    await expect(page.getByTestId('collage-task-panel')).toHaveScreenshot('task-panel-failed.png', {
      mask: [page.getByTestId('collage-task-job'), page.getByText(/Elapsed/).locator('..')],
    })
  })

  test('finished job shows a preview and diagnostics', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
      fixture('wide-320x80.png'),
      fixture('with space in name.png'),
    ])
    await expect(page.getByText('5 images ready')).toBeVisible()

    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 60_000 })

    await expect(page.getByTestId('collage-preview')).toHaveScreenshot('preview.png')
    await expect(page.getByTestId('collage-task-panel')).toHaveScreenshot('task-panel-done.png', {
      mask: [
        page.getByTestId('collage-task-job'),
        page.getByTestId('collage-task-progress'),
        page.getByText(/Elapsed/).locator('..'),
      ],
    })
  })
})
