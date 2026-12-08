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

test.describe('preset and size stay in sync', () => {
  const output = (page: import('@playwright/test').Page) =>
    page.evaluate(() => {
      const current = window.memejpgBatchCollage!.v1.getConfig()
      return current.ok ? (current.value as unknown as { output: { width: number; height: number; presetId?: string } }).output : null
    })

  test('choosing a saved size applies its width and height', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-save-preset-name')).toBeVisible()

    // Save 777x555, then move to another size and pick the saved one again.
    await page.evaluate(() => window.memejpgBatchCollage!.v1.configure({ output: { width: 777, height: 555 } }))
    await page.getByTestId('collage-save-preset-name').locator('input').fill('Probe 777')
    await page.getByTestId('collage-save-preset').click()
    await expect.poll(async () => (await output(page))?.width).toBe(777)

    await page.evaluate(() => window.memejpgBatchCollage!.v1.configure({ output: { width: 1200, height: 900 } }))
    await expect.poll(async () => (await output(page))?.width).toBe(1200)

    await page.getByTestId('collage-preset-search').locator('input').fill('probe')
    await expect(page.getByTestId('collage-preset-search')).toBeVisible()
    await page.waitForTimeout(300)
    await page.getByTestId('collage-preset-select').click()
    await page.getByRole('option').first().click()

    await expect.poll(async () => (await output(page))?.width, { timeout: 10_000 }).toBe(777)
    expect((await output(page))?.height).toBe(555)
  })

  test('editing the width drops the preset, so provenance cannot lie', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-preset-search')).toBeVisible()

    await page.getByTestId('collage-preset-select').click()
    await page.getByTestId('collage-preset-option-ig-feed').click()
    await expect.poll(async () => (await output(page))?.presetId).toBe('ig-feed')

    await page.getByTestId('collage-width').locator('input').fill('1000')
    await expect.poll(async () => (await output(page))?.presetId).toBeUndefined()
  })
})

test('recently used sizes come first and survive a reload', async ({ page }) => {
  await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('collage-preset-search')).toBeVisible()

  await page.getByTestId('collage-preset-select').click()
  await page.getByTestId('collage-preset-option-x-post').click()
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const config = window.memejpgBatchCollage!.v1.getConfig()
        return config.ok ? (config.value as unknown as { output: { presetId?: string } }).output.presetId : null
      }),
    )
    .toBe('x-post')

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('collage-preset-search')).toBeVisible()
  await page.getByTestId('collage-preset-search').locator('input').fill('recently')
  await page.getByTestId('collage-preset-select').click()
  await expect(page.getByRole('option').first()).toContainText('X')
})
