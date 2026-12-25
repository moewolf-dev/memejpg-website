import { expect, test } from '../helpers/test'

/**
 * A visitor who arrives through the sitemap's `?lang=zh` URL must be able to
 * switch language and keep that choice after a reload. The URL parameter used to
 * outrank storage forever, so the switcher silently reverted on every reload.
 */
test('language switch updates ?lang= and survives a reload', async ({ page }) => {
  await page.goto('/tools?lang=zh', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await expect(page.getByRole('main').getByRole('heading', { name: '在线工具', level: 1 })).toBeVisible()

  await page.getByRole('banner').getByRole('button', { name: '语言' }).click()
  await page.getByText('English', { exact: true }).click()

  await expect(page).toHaveURL(/\?lang=en/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('main').getByRole('heading', { name: 'Online Tools', level: 1 })).toBeVisible()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /lang=en/)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('main').getByRole('heading', { name: 'Online Tools', level: 1 })).toBeVisible()
})
