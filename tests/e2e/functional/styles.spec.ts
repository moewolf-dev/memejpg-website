import { expect, test } from '../helpers/test'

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
