import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

/**
 * Style regressions that shipped because nothing looked at computed styles.
 *
 * The Tailwind migration is the important one: the project upgraded to v4 while the
 * entry CSS still used the v3 `@tailwind base/components/utilities` directives, which
 * v4 ignores — so no utility class was ever generated. Utilities "worked" in review
 * because a missing class simply renders as unstyled markup, not as an error.
 */

test.describe('styling', () => {
  test('Tailwind utilities actually apply on the tools list page', async ({ page }) => {
    await page.goto('/tools', { waitUntil: 'domcontentloaded' })
    const hero = page.locator('p.max-w-lg')
    await expect(hero).toBeVisible()
    // max-w-lg is 32rem, which the browser reports in px at the default root size.
    const maxWidth = await hero.evaluate((element) => getComputedStyle(element).maxWidth)
    expect(maxWidth).toBe('512px')

    // mx-auto must centre it, otherwise the hero paragraph spans the whole column.
    const margin = await hero.evaluate((element) => getComputedStyle(element).marginLeft)
    expect(margin).not.toBe('0px')
  })

  test('a Tailwind utility from a scoped page style is not the only thing working', async ({ page }) => {
    await page.goto('/tools', { waitUntil: 'domcontentloaded' })
    // line-clamp-2 previously did nothing, so long descriptions pushed the CTA down.
    const clamped = await page.locator('p.line-clamp-2').first().evaluate((element) => {
      const style = getComputedStyle(element)
      return style.webkitLineClamp || style.getPropertyValue('-webkit-line-clamp')
    })
    expect(clamped).toBe('2')
  })

  test('hovering a card does not move it, so the hover state cannot flicker', async ({ page }) => {
    await page.goto('/tools', { waitUntil: 'domcontentloaded' })
    const card = page.locator('.glass-card').first()
    await expect(card).toBeVisible()

    const before = await card.boundingBox()
    await card.hover()
    await page.waitForTimeout(400)
    const after = await card.boundingBox()

    expect(before && after).toBeTruthy()
    if (!before || !after) return
    // A lifted card re-tests the pointer position every frame and shakes near edges.
    expect(Math.abs(after.y - before.y)).toBeLessThan(1)
    expect(Math.abs(after.x - before.x)).toBeLessThan(1)

    const transform = await card.evaluate((element) => getComputedStyle(element).transform)
    expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(transform)
  })

  test('the tool page surfaces use theme colours, not hard-coded white', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-task-panel')).toBeVisible()
    await page.addInitScript(() => localStorage.setItem('theme-mode', 'dark'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)

    const panel = page.getByTestId('collage-task-panel')
    const background = await panel.evaluate((element) => getComputedStyle(element).backgroundColor)
    // A white card would have made every label on it unreadable in dark mode.
    const match = /rgba?\((\d+), (\d+), (\d+)/.exec(background)
    expect(match).not.toBeNull()
    if (!match) return
    const [red, green, blue] = [Number(match[1]), Number(match[2]), Number(match[3])]
    expect(red + green + blue).toBeLessThan(384)
  })
})

test.describe('spacing sliders', () => {
  test('values are readable text, not a floating bubble over the row above', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    const value = page.getByTestId('collage-gap-value')
    await expect(value).toBeVisible()
    await expect(value).toContainText('8')

    // The Vuetify thumb label was grey-on-grey and covered the control above it. The
    // element still exists in the DOM; what matters is that it never becomes visible.
    const label = page.locator('.v-slider-thumb__label').first()
    const box = await label.boundingBox()
    expect(box === null || box.height < 2, 'the floating thumb label should not be visible').toBe(true)

    const styles = await value.evaluate((element) => {
      const style = getComputedStyle(element)
      return { color: style.color, weight: style.fontWeight }
    })
    expect(Number(styles.weight)).toBeGreaterThanOrEqual(600)
    expect(styles.color).not.toBe('rgba(0, 0, 0, 0.38)')
  })

  test('the value follows the slider and reports the unit', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    const slider = page.getByTestId('collage-gap-slider')
    await slider.scrollIntoViewIfNeeded()
    const box = await slider.boundingBox()
    expect(box).toBeTruthy()
    if (!box) return

    // Drag to roughly 80% of the track.
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 8 })
    await page.mouse.up()

    const text = (await page.getByTestId('collage-gap-value').innerText()).trim()
    expect(text).toMatch(/^\d+\s*(px|%)$/)
    expect(Number.parseInt(text, 10)).toBeGreaterThan(8)

    await page.getByTestId('collage-gap-unit-percent').click()
    await expect(page.getByTestId('collage-gap-value')).toContainText('%')
  })
})

test.describe('spacing actually changes the output', () => {
  test('gap and radius affect the generated image', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()

    const generate = async () => {
      await page.getByTestId('collage-generate').click()
      await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })
      const source = await page.getByTestId('collage-preview').evaluate((element) => (element as HTMLImageElement).src)
      const hash = await page.evaluate(async (url) => {
        const response = await fetch(url)
        const buffer = await response.arrayBuffer()
        const digest = await crypto.subtle.digest('SHA-256', buffer)
        return [...new Uint8Array(digest)].slice(0, 8).map((byte) => byte.toString(16).padStart(2, '0')).join('')
      }, source)
      return hash
    }

    const setGap = async (gap: number) => {
      await page.evaluate((value) => {
        const api = (window as unknown as { memejpgBatchCollage?: { v1?: { configure?: (patch: unknown) => unknown } } })
          .memejpgBatchCollage?.v1
        api?.configure?.({ style: { gap: value } })
      }, gap)
      await expect(page.getByTestId('collage-gap-value')).toContainText(`${gap} px`)
    }

    await setGap(40)
    const withGap = await generate()

    await setGap(0)
    const withoutGap = await generate()

    expect(withGap).not.toBe(withoutGap)
  })
})
