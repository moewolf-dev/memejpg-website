import { expect, test } from '@playwright/test'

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
