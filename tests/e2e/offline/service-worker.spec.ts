import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

/**
 * Offline support (G-06 / G-13 / G-17).
 *
 * Runs against the **production build** (`chromium-preview` project) because the
 * service worker is only registered when `import.meta.env.PROD`.
 *
 * Promise tested here is the documented one: after one visit during which the
 * tool was used, a reload with the network down still renders and still
 * generates. "First visit offline" is explicitly not promised.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

test.describe('offline', () => {
  test('reloads and still generates after the network is gone', async ({ page, context }) => {
    await page.goto('/tools/batch-image-collage')
    await expect(page.getByRole('heading', { name: 'Batch Image Collage Maker' })).toBeVisible()

    // Use the tool once so every chunk it needs passes through the worker.
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })

    // The worker must be controlling the page before we cut the network.
    await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 20_000 })

    const cacheNames = await page.evaluate(() => caches.keys())
    expect(cacheNames.some((name) => name.startsWith('memejpg-collage-'))).toBe(true)

    await context.setOffline(true)
    try {
      await page.reload()

      // Shell + route chunk come from the cache.
      await expect(page.getByRole('heading', { name: 'Batch Image Collage Maker' })).toBeVisible({
        timeout: 30_000,
      })

      // And the tool still works with no network at all.
      await page.getByTestId('collage-file-input').setInputFiles([fixture('solid-red-64x48.png')])
      await expect(page.getByText('1 images ready')).toBeVisible()
      await page.getByTestId('collage-generate').click()
      await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })
    } finally {
      await context.setOffline(false)
    }
  })

  test('never caches HTML under an asset URL', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 20_000 })

    // Pages answers unknown paths with index.html (200). Ask for a fake script and
    // make sure the worker refuses to store it.
    await page.evaluate(async () => {
      await fetch('/assets/definitely-missing.js').catch(() => undefined)
    })

    const cachedHtmlAsScript = await page.evaluate(async () => {
      const names = await caches.keys()
      for (const name of names) {
        const cache = await caches.open(name)
        const response = await cache.match('/assets/definitely-missing.js')
        if (response) {
          const type = (response.headers.get('content-type') || '').toLowerCase()
          return type.includes('text/html')
        }
      }
      return false
    })

    expect(cachedHtmlAsScript, 'HTML must not be cached as a JS asset').toBe(false)
  })
})

test.describe('cache bounds', () => {
  test('keeps the cache bounded and never evicts the offline shell', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 20_000 })

    const stats = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      const worker = registration.active
      if (!worker) return null
      return await new Promise<{ entries: number; maxEntries: number; paths: string[] } | null>((resolve) => {
        const channel = new MessageChannel()
        const timer = setTimeout(() => resolve(null), 5000)
        channel.port1.onmessage = (event) => {
          clearTimeout(timer)
          resolve(event.data)
        }
        worker.postMessage({ type: 'collage-sw-stats' }, [channel.port2])
      })
    })

    expect(stats).not.toBeNull()
    expect(stats!.entries).toBeGreaterThan(0)
    expect(stats!.entries).toBeLessThanOrEqual(stats!.maxEntries)
    // The document shell and static assets must survive pruning.
    expect(stats!.paths).toContain('/tools/batch-image-collage')
    expect(stats!.paths).toContain('/logo.svg')
  })
})
