import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test, type BrowserContext } from '../helpers/base-test'

import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../../sub/image-fit-tools/i18n/base'
import { SITE_CATALOG } from '../../../src/locales/catalog'
import { readCaches, waitForSwPrecache } from '../helpers/sw-precache'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const VITE_MANIFEST = JSON.parse(readFileSync(path.join(ROOT, 'dist', '.vite', 'manifest.json'), 'utf8')) as Record<
  string,
  { file?: string }
>

const ADD_BORDER_FILE = VITE_MANIFEST['sub/add-border/views/AddBorderView.vue'].file!
const SHA256_FILE = VITE_MANIFEST['sub/sha256-dedupe/views/Sha256DedupeView.vue'].file!

const ERROR_HTML = '<!doctype html><html><body>stale pages fallback</body></html>'

function lookup(tree: Record<string, unknown>, key: string): string {
  let node: unknown = tree
  for (const part of key.split('.')) node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined
  return typeof node === 'string' ? node : key
}

async function failChunkWithHtml(context: BrowserContext, file: string, times: number) {
  let served = 0
  await context.route(`**/${file}`, async (route) => {
    if (served < times) {
      served += 1
      await route.fulfill({ status: 200, contentType: 'text/html', body: ERROR_HTML })
      return
    }
    await route.continue()
  })
  return { count: () => served }
}

test.describe('service-worker-allowed chunk recovery', () => {
  test('first stale chunk reloads once; second failure shows readable route error; retry recovers', async ({
    context,
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    const baseURL = testInfo.project.use.baseURL as string
    await page.goto(`${baseURL}/`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await waitForSwPrecache(page)
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker?.controller != null)).toBe(true)

    let documents = 0
    page.on('request', (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents += 1
    })
    let addBorderServedHtml = 0
    // Persistently return HTML for the target dynamic module for the whole first
    // add-border document (documents <= 1; the root document happened before this tracker), regardless
    // of whether the engine requests it via preload or direct import.
    await context.route(`**/${ADD_BORDER_FILE}`, async (route) => {
      if (documents <= 1) {
        addBorderServedHtml += 1
        await route.fulfill({ status: 200, contentType: 'text/html', body: ERROR_HTML })
        return
      }
      await route.continue()
    })
    // allow-silent: the deliberate HTML script response triggers the one-shot full reload,
    // so the first goto may reject with an aborted document.
    await page.goto(`${baseURL}/tools/add-border?lang=en`, { waitUntil: 'domcontentloaded' }).catch(() => undefined)
    await expect(page.getByTestId('border-file-input')).toBeAttached({ timeout: 30_000 })
    expect(addBorderServedHtml).toBeGreaterThanOrEqual(1)
    expect(documents, 'first add-border document fails then exactly one recovery document').toBe(2)
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('memejpg-chunk-reload'))).toBe('1')
    await page.waitForTimeout(300)
    expect(documents, 'first recovery must not loop').toBe(2)
    await expect(page.getByTestId('route-load-error')).toHaveCount(0)
    // The HTML fallback must never be stored under the JS chunk URL by the SW.
    const cacheEntries = await readCaches(page)
    const cachedHtmlAsJs = await page.evaluate(async (file) => {
      const cache = await caches.open((await caches.keys()).find((name) => name.startsWith('memejpg-collage-')) || 'memejpg-collage-v6')
      const response = await cache.match(`/${file}`, { ignoreVary: true, ignoreSearch: true })
      return response ? (response.headers.get('content-type') || '').toLowerCase().includes('html') : false
    }, ADD_BORDER_FILE)
    expect(cachedHtmlAsJs, 'service worker must not cache HTML under a route chunk').toBe(false)
    expect(cacheEntries).toBeTruthy()

    // Same tab session: recovery marker is already present, so the next failing
    // chunk must NOT auto-reload; it must surface the readable route error UI.
    const shaFailure = await failChunkWithHtml(context, SHA256_FILE, Number.MAX_SAFE_INTEGER)
    await page.goto(`${baseURL}/tools/sha256-dedupe?lang=en`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('route-load-error')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('route-load-error')).toContainText('Page failed to load')
    await expect(page.getByTestId('route-load-retry')).toContainText('Retry')
    expect(shaFailure.count()).toBeGreaterThanOrEqual(1)
    expect(documents, 'second failure document opened once without auto reload').toBe(3)
    await page.waitForTimeout(300)
    expect(documents, 'second failure must not reload-loop').toBe(3)

    // Retry after the deployment/chunk is healthy again: full navigation recovers.
    await context.unroute(`**/${SHA256_FILE}`)
    await page.getByTestId('route-load-retry').click()
    await expect(page.getByTestId('dedupe-file-input')).toBeAttached({ timeout: 30_000 })
    await expect(page.getByTestId('route-load-error')).toHaveCount(0)
    expect(documents, 'manual retry navigates once').toBe(4)
  })

  test('second failure error and retry are localized in all eight languages', async ({ browser }, testInfo) => {
    test.setTimeout(180_000)
    const baseURL = testInfo.project.use.baseURL as string
    const context = await browser.newContext({ baseURL })
    try {
      await failChunkWithHtml(context, ADD_BORDER_FILE, Number.MAX_SAFE_INTEGER)
      for (const locale of FIT_LOCALES) {
        const page = await context.newPage()
        await page.addInitScript(() => {
          try {
            sessionStorage.setItem('memejpg-chunk-reload', '1')
          } catch {
            // Storage unavailable; this test expects the pre-seeded marker.
          }
        })
        await page.goto(`${baseURL}/tools/add-border?lang=${locale}`, { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('route-load-error')).toBeVisible({ timeout: 15_000 })
        const tree = expandFitCatalog(SITE_CATALOG, locale as FitLocale)
        await expect(page.getByTestId('route-load-error')).toContainText(lookup(tree, 'routeLoadErrorTitle'))
        await expect(page.getByTestId('route-load-error')).toContainText(lookup(tree, 'routeLoadErrorBody'))
        await expect(page.getByTestId('route-load-retry')).toContainText(lookup(tree, 'download.retry'))
        const text = await page.getByTestId('route-load-error').innerText()
        expect(text).not.toContain('routeLoadError')
        await page.close()
      }
    } finally {
      await context.close()
    }
  })

  test('inaccessible sessionStorage does not swallow the route error and still shows retry', async ({ browser }, testInfo) => {
    test.setTimeout(120_000)
    const baseURL = testInfo.project.use.baseURL as string
    const context = await browser.newContext({ baseURL })
    try {
      const failure = await failChunkWithHtml(context, ADD_BORDER_FILE, Number.MAX_SAFE_INTEGER)
      await context.addInitScript(() => {
        Object.defineProperty(window, 'sessionStorage', {
          configurable: true,
          get() {
            throw new DOMException('storage blocked', 'SecurityError')
          },
        })
      })
      const page = await context.newPage()
      let documents = 0
      page.on('request', (request) => {
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents += 1
      })
      await page.goto(`${baseURL}/tools/add-border?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('route-load-error')).toBeVisible({ timeout: 15_000 })
      await expect(page.getByTestId('route-load-error')).toContainText('Page failed to load')
      await expect(page.getByTestId('route-load-retry')).toBeVisible()
      expect(failure.count()).toBeGreaterThanOrEqual(1)
      expect(documents).toBe(1)
      await page.waitForTimeout(300)
      expect(documents, 'inaccessible storage must not trigger a reload loop').toBe(1)
    } finally {
      await context.close()
    }
  })
})
