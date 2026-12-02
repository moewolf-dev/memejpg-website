import { expect, test } from '../helpers/test'
import { measureContrast, requiredRatio } from '../helpers/contrast'

/**
 * K-28: WCAG AA contrast for the text roles a user actually reads.
 *
 * Values are measured from the rendered page with alpha compositing, so a grey
 * caption is reported as grey rather than as black.
 */
test.describe('contrast audit', () => {
  test('every sampled text role meets WCAG AA', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-file-input')).toBeAttached()

    const samples = await measureContrast(page)
    expect(samples.length).toBeGreaterThan(3)

    for (const sample of samples) {
      const needed = requiredRatio(sample.fontSize, sample.fontWeight)
      console.log(
        `[contrast] ${sample.role.padEnd(15)} ${sample.ratio.toFixed(2)}:1 (needs ${needed}) — "${sample.text}"`,
      )
      expect(sample.ratio, `${sample.role} "${sample.text}" is ${sample.ratio}:1, needs ${needed}:1`).toBeGreaterThanOrEqual(
        needed,
      )
    }
  })

  test('dark theme also meets WCAG AA', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('theme-mode', 'dark'))
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)

    const samples = await measureContrast(page)
    for (const sample of samples) {
      const needed = requiredRatio(sample.fontSize, sample.fontWeight)
      console.log(`[contrast:dark] ${sample.role.padEnd(15)} ${sample.ratio.toFixed(2)}:1 (needs ${needed})`)
      expect(sample.ratio, `dark ${sample.role} is ${sample.ratio}:1, needs ${needed}:1`).toBeGreaterThanOrEqual(needed)
    }
  })
})
