import { expect, test } from '../helpers/test'

declare global {
  interface Window {
    memejpgColorTone?: {
      v1: {
        capabilities():
          | { ok: true; value: { tool: string; locales: string[] } }
          | { ok: false; error: { code: string; message: string } }
      }
    }
  }
}

/**
 * Color Tone Editor is a static app shipped inside the main site. It is not a
 * Vue Router route, so its deep link is served by the Pages directory index.
 * These checks cover the in-site bundle, the language selector and the entry link
 * in the main tool catalogue.
 */
test.describe('in-site Color Tone Editor', () => {
  test('serves the static app with eight locales and its page API', async ({ page }) => {
    await page.goto('/tools/color-tone/index.html?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText('Memejpg Color Tone')
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh')
    await expect(page).toHaveTitle(/照片色调调整/)
    await expect
      .poll(async () => page.evaluate(() => typeof window.memejpgColorTone?.v1?.capabilities))
      .toBe('function')

    const caps = await page.evaluate(() => window.memejpgColorTone!.v1.capabilities())
    expect(caps.ok).toBe(true)
    if (caps.ok) {
      expect(caps.value.tool).toBe('color-tone')
      expect(caps.value.locales).toHaveLength(8)
    }
  })

  test('uses hash routes and exposes its translated About page', async ({ page }) => {
    await page.goto('/tools/color-tone/index.html?lang=zh', { waitUntil: 'domcontentloaded' })
    await page.getByRole('link', { name: '关于' }).first().click()
    await expect(page).toHaveURL(/#\/about$/)
    await expect(page.getByRole('heading', { name: '关于 Memejpg 色调编辑器' })).toBeVisible()
    await expect(page).toHaveTitle(/关于/)
  })

  test('the main tool catalogue links to the in-site route', async ({ page }) => {
    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    const link = page.getByRole('link', { name: /Color Tone Editor/i }).first()
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', '/tools/color-tone')
  })
})
