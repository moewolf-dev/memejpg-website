import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { test, expect } from '../helpers/test'
import { SCREENSHOT_CAPTURE_DISABLED_REASON, screenshotCaptureEnabled } from '../helpers/capture-safety'

import { CORRUPT_PNG } from '../../fixtures/formats'

/**
 * K-39 visual baselines.
 *
 * Snapshots are stored per project (`tests/e2e/snapshots/<project>/...`): visually
 * comparing engines is explicitly forbidden by D-15 L3, because rasterisation
 * differs. Each engine has its own baseline, generated with `--update-snapshots`
 * for that project — never copied from another engine.
 *
 * Dynamic regions (job id, timings, dates) are masked so a baseline does not churn
 * on every run.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

test.describe('tool page visuals', () => {

  // Only explicit `npm run test:visual` / `test:visual:update` sets
  // PLAYWRIGHT_ALLOW_SCREENSHOTS=1. Default `npm run test:e2e` must never take
  // screenshots or record trace/video (macOS WindowServer/IOSurface crash guard;
  // see tests/e2e/helpers/capture-safety.ts and playwright.config.ts).
  // Skip at describe level so unauthorized runs do not even create pages/fixtures.
  test.skip(!screenshotCaptureEnabled(), SCREENSHOT_CAPTURE_DISABLED_REASON)

  test.beforeEach(async ({ page }) => {
    // Keep motion and font loading stable across runs.
    await page.emulateMedia({ reducedMotion: 'reduce' })
  })

  test('empty state', async ({ page }) => {
    // Tall enough for the whole tool container to stay below the fixed app bar
    // without Playwright scrolling it under the shared header for the screenshot.
    await page.setViewportSize({ width: 1280, height: 2400 })
    await page.goto('/tools/batch-image-collage')
    await expect(page.getByTestId('collage-file-input')).toBeAttached()
    // The shared app bar is covered by the navigation/locale visuals; scope this
    // baseline to the collage tool content so responsive app-bar changes do not
    // leak into the tool-page snapshot.
    const content = page.locator('.collage-page')
    await expect(content).toBeVisible()
    // The task panel and FAQ are async components; wait for them or the screenshot
    // races the chunk load and the baseline churns.
    await expect(page.getByTestId('collage-task-panel')).toBeVisible()
    await expect(page.getByTestId('collage-faq')).toBeVisible()
    await expect(content).toHaveScreenshot('empty-state.png')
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
  for (const locale of ['zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']) {
    test(`tool page in ${locale}`, async ({ page }) => {
      await page.goto(`/tools/batch-image-collage?lang=${locale}`)
      await expect(page.getByTestId('collage-file-input')).toBeAttached()
      // The icon font and the async preset picker both settle after first paint; a
      // screenshot taken before them captured the page mid-transition (doubled text).
      await page.waitForFunction(() => document.fonts.status === 'loaded')
      await expect(page.getByTestId('collage-preset-search')).toBeVisible()
      await page.evaluate(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      // Locale-agnostic check: main.ts sets <html lang> from `?lang=`, which is the
      // contract the sitemap's hreflang variants rely on.
      await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${locale}`))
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

    // The live preview is a 480px downscale; the finished job replaces it with the
    // full-size render. Waiting for the natural width proves the swap happened, so
    // the screenshot is not racing the two.
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const image = document.querySelector('[data-testid="collage-preview"]') as HTMLImageElement | null
            return image?.naturalWidth ?? 0
          }),
        { timeout: 30_000 },
      )
      .toBeGreaterThan(480)

    // Keep the preview clear of the fixed app bar so its element screenshot only
    // covers the collage, not shared navigation pixels.
    const preview = page.getByTestId('collage-preview')
    await preview.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await expect(preview).toHaveScreenshot('preview.png')

    // The job id is a base36 timestamp and the progress bar depends on elapsed time,
    // so both are masked. Mask boxes are sized from the element, so the id is first
    // replaced with a fixed string — otherwise the mask width changes every run and
    // the baseline fails by a couple of percent.
    await page.evaluate(() => {
      const job = document.querySelector('[data-testid="collage-task-job"]')
      if (job) job.textContent = 'job-fixed'
    })

    await expect(page.getByTestId('collage-task-panel')).toHaveScreenshot('task-panel-done.png', {
      mask: [
        page.getByTestId('collage-task-job'),
        page.getByTestId('collage-task-progress'),
        page.getByText(/Elapsed/).locator('..'),
      ],
    })
  })
})

test.describe('style combinations (K-16)', () => {

  const STYLES = [
    { name: 'solid-background', config: { background: { kind: 'solid', color: '#1f6feb' } } },
    {
      name: 'gradient-background',
      config: { background: { kind: 'linear-gradient', from: '#ff7a18', to: '#af002d', angle: 45 } },
    },
    {
      name: 'border-and-shadow',
      config: {
        background: { kind: 'solid', color: '#ffffff' },
        style: { borderWidth: 6, borderColor: '#111111', shadow: true, radius: 24 },
      },
    },
    { name: 'transparent', config: { background: { kind: 'transparent' } } },
  ] as const

  for (const style of STYLES) {
    test(`preview with ${style.name}`, async ({ page }) => {
      await page.goto('/tools/batch-image-collage')
      await page.getByTestId('collage-file-input').setInputFiles([
        fixture('solid-red-64x48.png'),
        fixture('solid-green-48x64.png'),
        fixture('solid-blue-64x64.png'),
      ])
      await expect(page.getByText('3 images ready')).toBeVisible()

      await page.evaluate(async (patch) => {
        const api = (window as unknown as {
          memejpgBatchCollage?: { v1?: { configure?: (value: unknown) => unknown } }
        }).memejpgBatchCollage?.v1
        api?.configure?.(patch)
      }, style.config)

      const preview = page.getByTestId('collage-preview')
      await expect(preview).toBeVisible({ timeout: 30_000 })
      // Give the debounced preview render a chance to settle on the new config.
      await page.waitForTimeout(600)
      await expect(preview).toHaveScreenshot(`style-${style.name}.png`)
    })
  }
})
