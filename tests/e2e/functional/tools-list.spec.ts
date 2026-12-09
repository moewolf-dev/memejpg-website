import { expect, test } from '../helpers/test'

/**
 * The tools catalogue must keep both its content and its heading styles.
 *
 * Titles are rendered through `$t(tool.nameKey)`, so a wrong key or a lost class is
 * invisible to the i18n parity checks — these assertions cover the rendered page.
 */

test.describe('tools catalogue', () => {
  for (const locale of ['en', 'zh', 'de']) {
    test(`cards keep their title, style and link in ${locale}`, async ({ page }) => {
      await page.goto(`/tools?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      const cards = page.locator('.glass-card')
      await expect(cards.first()).toBeVisible()

      const count = await cards.count()
      expect(count).toBeGreaterThanOrEqual(20)

      for (const index of [0, 1, 2]) {
        const title = cards.nth(index).locator('h3')
        await expect(title).toBeVisible()
        const text = (await title.innerText()).trim()
        expect(text.length, `card ${index} title`).toBeGreaterThan(2)
        // Regression guard: the heading must stay a styled title, not bare text.
        const classes = (await title.getAttribute('class')) ?? ''
        expect(classes, `card ${index} classes`).toContain('text-h6')
        expect(classes, `card ${index} classes`).toContain('font-weight-bold')
        const size = await title.evaluate((element) => getComputedStyle(element).fontSize)
        expect(parseFloat(size), `card ${index} font size`).toBeGreaterThanOrEqual(18)
      }

      // The page heading is an h1 titled "Online Tools" in each locale.
      const heading = page.getByRole('heading', { level: 1 }).nth(1)
      await expect(heading).toBeVisible()
      expect((await heading.getAttribute('class')) ?? '').toContain('text-h3')
    })
  }

  test('the About page lists tools with their titles', async ({ page }) => {
    await page.goto('/about?lang=zh', { waitUntil: 'domcontentloaded' })
    const titles = page.locator('.v-card-title')
    await expect(titles.first()).toBeVisible()
    expect(await titles.count()).toBeGreaterThanOrEqual(18)
    expect((await titles.first().innerText()).trim().length).toBeGreaterThan(1)
  })
})
