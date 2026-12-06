import { test, expect } from '../helpers/test'

/**
 * B-11: the tool page must own its metadata, and shared configurations must not
 * multiply into indexable pages.
 */

test.describe('tool page SEO', () => {
  test('has its own title, description, canonical and app structured data', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')

    await expect(page).toHaveTitle(/Batch Image Collage Maker/)

    // The description comes from the tool's own namespace, not the site default.
    const description = await page.getAttribute('meta[name="description"]', 'content')
    expect(description).toContain('social-media')
    expect(description).not.toContain('Remove backgrounds')

    const canonical = await page.getAttribute('link[rel="canonical"]', 'href')
    expect(canonical).toBe('https://memejpg.com/tools/batch-image-collage')

    const jsonLd = await page.evaluate(() => {
      const script = document.querySelector('script[type="application/ld+json"]')
      return script ? JSON.parse(script.textContent ?? '{}') : null
    })
    expect(jsonLd?.['@type']).toBe('SoftwareApplication')
    expect(jsonLd?.offers?.price).toBe('0')
    expect(jsonLd?.url).toBe('https://memejpg.com/tools/batch-image-collage')

    const alternates = await page.evaluate(() =>
      Array.from(document.querySelectorAll('link[rel="alternate"][hreflang]')).map((el) =>
        el.getAttribute('hreflang'),
      ),
    )
    expect(alternates).toEqual(expect.arrayContaining(['en', 'zh', 'ja', 'x-default']))
  })

  test('a shared configuration keeps the canonical clean', async ({ page }) => {
    await page.goto('/tools/batch-image-collage?v=2&l=shape-heart&w=1440&h=2560')

    // Configuration applied...
    await expect(page.getByTestId('collage-layout-select')).toContainText('Heart')
    // ...but the canonical URL is the bare page.
    const canonical = await page.getAttribute('link[rel="canonical"]', 'href')
    expect(canonical).toBe('https://memejpg.com/tools/batch-image-collage')
  })

  test('the marketing home page keeps its site-wide metadata', async ({ page }) => {
    await page.goto('/')
    const canonical = await page.getAttribute('link[rel="canonical"]', 'href')
    expect(canonical).toBe('https://memejpg.com')
    const jsonLd = await page.evaluate(() => {
      const script = document.querySelector('script[type="application/ld+json"]')
      return script ? JSON.parse(script.textContent ?? '{}') : null
    })
    expect(jsonLd?.['@type']).toBe('WebSite')
  })
})

test.describe('page promises', () => {
  test('the FAQ states the P0 boundaries', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    const faq = page.getByTestId('collage-faq')
    await expect(faq).toBeVisible()
    await faq.scrollIntoViewIfNeeded()

    // Expand the four answers that state a limitation.
    for (const index of [2, 3, 4, 5]) {
      await page.getByTestId(`collage-faq-${index}`).click()
    }

    const text = await faq.textContent()
    expect(text).toContain('SVG output')
    expect(text).toContain('first frame')
    expect(text).toContain('offline')
    expect(text).toContain('nothing is sent to a server')
  })

  test('preset selection exposes its source and verification date', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-preset-select').click()
    await page.getByRole('option', { name: /Instagram · Story \/ Reels 全屏图/ }).first().click()

    const source = page.getByTestId('collage-preset-source')
    await expect(source).toBeVisible()
    await expect(source).toContainText('Official guidance')
    await expect(source).toContainText('verified')
    await expect(source.locator('a')).toHaveAttribute('href', /facebook\.com\/business\/ads-guide/)
  })
})

test.describe('analytics hygiene', () => {
  test('a share link is cleaned from the address bar before analytics can see it', async ({ page }) => {
    await page.goto('/tools/batch-image-collage?v=2&l=shape-heart&w=1440&h=2560&s=42')

    // The configuration is still applied...
    await expect(page.getByTestId('collage-layout-select')).toContainText('Heart')
    await expect(page.getByTestId('collage-config-source')).toBeVisible()

    // ...but the visible URL no longer carries any configuration parameter.
    const url = new URL(page.url())
    for (const key of ['v', 'l', 'w', 'h', 's']) {
      expect(url.searchParams.has(key), key).toBe(false)
    }
    // Canonical stays clean as well.
    expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe(
      'https://memejpg.com/tools/batch-image-collage',
    )
  })

  test('the tool works without the flag being set', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await expect(page.getByTestId('collage-file-input')).toBeAttached()
  })
})
