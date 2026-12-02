import { expect, test } from '../helpers/test'

/**
 * I-02 / I-03: the layout picker shows a thumbnail and category per layout, and it
 * can be searched and pinned. Pins are a UI preference, so they live in
 * localStorage and must survive a reload without touching the collage config.
 */

test.describe('layout picker', () => {
  test('search narrows the list and selecting still applies the layout', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-layout-select')).toBeVisible()

    await page.getByTestId('collage-layout-search').locator('input').fill('wave')
    await page.getByTestId('collage-layout-select').click()

    const options = page.getByRole('option')
    await expect(options).toHaveCount(1)
    await expect(options.first()).toContainText('Wave')
    // The category and recommended count come from layout metadata, not a lookup table.
    await expect(options.first()).toContainText(/Curve|曲线|Courbe|Kurve|Curva|곡선|曲線|Kromme/)

    await options.first().click()
    const applied = await page.evaluate(() => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: { getConfig?: () => { ok: boolean; value?: { layoutId: string } } } } })
        .memejpgBatchCollage?.v1
      const current = api?.getConfig?.()
      return current?.ok ? current.value?.layoutId : ''
    })
    expect(applied).toBe('wave-curve')
  })

  test('a blank search shows every layout', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-layout-select').click()
    await expect(page.getByRole('option')).toHaveCount(30)
  })

  test('pinning a layout moves it to the top and survives a reload', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-layout-select').click()

    const like = page.getByTestId('collage-favorite-wave-curve')
    await like.scrollIntoViewIfNeeded()
    await like.click()
    await page.keyboard.press('Escape')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('collage-layout-select').click()
    const first = page.getByRole('option').first()
    await expect(first).toContainText('Wave')

    // The pin is a preference: it must not have changed the collage config.
    const layoutId = await page.evaluate(() => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: { getConfig?: () => { ok: boolean; value?: { layoutId: string } } } } })
        .memejpgBatchCollage?.v1
      const current = api?.getConfig?.()
      return current?.ok ? current.value?.layoutId : ''
    })
    expect(layoutId).toBe('free-grid')
  })
})
