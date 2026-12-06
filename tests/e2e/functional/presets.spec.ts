import { expect, test } from '../helpers/test'

/**
 * Preset picker: search, platform grouping, localised labels and user-saved sizes.
 *
 * The list grew to 58 entries, so finding one by scrolling stopped being reasonable.
 */

test.describe('preset picker', () => {
  test('labels are translated, not the Chinese source text', async ({ page }) => {
    await page.goto('/tools/batch-image-collage?lang=de', { waitUntil: 'domcontentloaded' })
    // The locale applies after mount and re-renders the async picker; clicking during
    // that re-render closes the menu again, so wait for the German label first.
    await expect(page.locator('html')).toHaveAttribute('lang', 'de')
    await expect(page.getByTestId('collage-preset-search')).toBeVisible()
    await expect(page.getByTestId('collage-preset-select')).toBeVisible()
    await page.waitForTimeout(300)
    await page.getByTestId('collage-preset-select').click()
    const option = page.getByTestId('collage-preset-option-ig-feed')
    await expect(option).toBeVisible()
    // The German label for a feed post; the raw Chinese purpose must not appear.
    await expect(option).toContainText(/Feed-Beitrag/i)
    await expect(option).not.toContainText('竖版')
  })

  test('search filters by platform, size and format', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-preset-search')).toBeVisible()

    await page.getByTestId('collage-preset-search').locator('input').fill('threads')
    await page.getByTestId('collage-preset-select').click()
    const options = page.getByRole('option')
    await expect(options).toHaveCount(2)
    await expect(options.first()).toContainText('Threads')

    await page.keyboard.press('Escape')
    await page.getByTestId('collage-preset-search').locator('input').fill('1080x1920')
    await page.getByTestId('collage-preset-select').click()
    await expect(page.getByRole('option').first()).toContainText('1080×1920')
  })

  test('saving a custom size adds it under "My sizes" and survives a reload', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-save-preset-name')).toBeVisible()

    await page.getByTestId('collage-save-preset-name').locator('input').fill('My banner')
    await page.getByTestId('collage-save-preset').click()
    await expect(page.getByTestId('collage-save-preset-done')).toBeVisible()

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-preset-search')).toBeVisible()
    await page.getByTestId('collage-preset-search').locator('input').fill('my banner')
    await page.getByTestId('collage-preset-select').click()
    const option = page.getByRole('option').first()
    await expect(option).toContainText('My banner')
    await expect(option).toContainText('1080×1080')
  })

  test('a custom size can be deleted', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-save-preset-name').locator('input').fill('Temp size')
    await page.getByTestId('collage-save-preset').click()
    await expect(page.getByTestId('collage-delete-preset')).toBeVisible()

    await page.getByTestId('collage-delete-preset').click()
    await page.getByTestId('collage-preset-search').locator('input').fill('temp size')
    await page.getByTestId('collage-preset-select').click()
    await expect(page.getByRole('option')).toHaveCount(0)
  })
})
