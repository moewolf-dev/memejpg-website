import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

/**
 * G-16 privacy red line.
 *
 * While a collage is generated, no request may carry file content, and no
 * third-party host may be contacted beyond the analytics allowlist that the site
 * already ships. This is the automated version of "images never leave the
 * browser".
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

/**
 * Pre-existing site-wide third parties. Google Fonts is loaded by
 * `src/assets/modern.css`; self-hosting it is tracked as a follow-up (A-08).
 * Anything outside this list is a regression in what the tool leaks.
 */
const ALLOWED_THIRD_PARTIES = [
  'www.googletagmanager.com',
  'www.google-analytics.com',
  'google-analytics.com',
  'googletagmanager.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]

test.describe('privacy', () => {
  test('generation makes no request that carries user content', async ({ page }) => {
    const outbound: Array<{ url: string; method: string; bodyLength: number; body: string }> = []

    await page.route('**/*', async (route) => {
      const request = route.request()
      const body = request.postData() ?? ''
      outbound.push({
        url: request.url(),
        method: request.method(),
        bodyLength: body.length,
        body: body.slice(0, 200),
      })
      await route.continue()
    })

    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })

    // 1. Nothing with a body may look like image data or a file name.
    const suspicious = outbound.filter((entry) => {
      const haystack = `${entry.url}\n${entry.body}`.toLowerCase()
      return (
        haystack.includes('solid-red-64x48') ||
        haystack.includes('solid-green-48x64') ||
        haystack.includes('89504e470d0a1a0a') || // PNG signature
        haystack.includes('data:image/png;base64')
      )
    })
    expect(suspicious, 'requests carrying image content').toEqual([])

    // 2. Writes are only allowed same-origin (auth/API) or to the analytics
    //    allowlist, which sends beacon POSTs with an empty body.
    const isAllowedHost = (hostname: string) =>
      ALLOWED_THIRD_PARTIES.some((allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`))

    const crossOriginWrites = outbound.filter((entry) => {
      if (entry.method === 'GET') return false
      const { hostname } = new URL(entry.url)
      return hostname !== 'localhost' && !isAllowedHost(hostname)
    })
    expect(crossOriginWrites, 'unexpected cross-origin writes').toEqual([])

    // 3. Analytics beacons may carry the page URL but never a file name or image
    //    payload; check 1 already scans URL + body, so assert the beacon bodies
    //    stay empty too.
    const analyticsBodies = outbound.filter(
      (entry) => isAllowedHost(new URL(entry.url).hostname) && entry.bodyLength > 0,
    )
    expect(analyticsBodies, 'analytics requests with a body').toEqual([])

    // 4. No third-party host beyond the analytics allowlist.
    // `data:` and `blob:` URLs have no hostname and never leave the page, so they
    // are not third parties (WebKit reports them in the request log).
    const thirdParties = outbound
      .map((entry) => new URL(entry.url))
      .filter((url) => url.protocol === 'http:' || url.protocol === 'https:')
      .filter((url) => url.hostname !== 'localhost')
      .map((url) => url.hostname)
      .filter((host) => !ALLOWED_THIRD_PARTIES.some((allowed) => host === allowed || host.endsWith(`.${allowed}`)))

    expect([...new Set(thirdParties)], 'unexpected third-party hosts').toEqual([])
  })
})
