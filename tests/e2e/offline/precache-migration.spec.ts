import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/base-test'

import { cachedAssetPaths, readCaches, waitForSwPrecache } from '../helpers/sw-precache'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const OFFLINE_MANIFEST = JSON.parse(readFileSync(path.join(ROOT, 'dist', 'sw-manifest.json'), 'utf8')) as {
  root: string[]
  collage: string[]
  assets: string[]
}
const ROOT_ASSETS = new Set(OFFLINE_MANIFEST.root.map((file) => `/${file}`))

const OLD_V4_WORKER = `
const OLD_CACHE = 'memejpg-collage-v4';
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(OLD_CACHE);
    await cache.put('/assets/stale-old.js', new Response('/* stale */', { headers: { 'content-type': 'application/javascript' } }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && url.pathname === '/assets/stale-old.js') {
    event.respondWith(
      caches.open(OLD_CACHE).then((cache) => cache.match('/assets/stale-old.js')).then((cached) => cached || fetch(event.request)),
    );
  }
});
`

test.describe('service worker version migration', () => {
  test('v6 waits while v4 clients are open, keeps old cache usable, then activates after they close and precaches only root', async ({
    context,
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    const baseURL = testInfo.project.use.baseURL as string

    let serveOld = true
    await context.route('**/sw.js', async (route) => {
      if (!serveOld) {
        await route.continue()
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        headers: { 'cache-control': 'no-store' },
        body: OLD_V4_WORKER,
      })
    })

    await page.goto(`${baseURL}/`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 20_000 })
    await expect
      .poll(async () => (await readCaches(page))['memejpg-collage-v4'] !== undefined)
      .toBe(true)
    expect(await page.evaluate(() => fetch('/assets/stale-old.js').then((response) => response.text()))).toBe('/* stale */')

    // Simulate a new deployment replacing sw.js while the old tab is still open.
    serveOld = false
    await context.unroute('**/sw.js')
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      await registration?.update()
    })

    // Update worker must remain waiting: old worker/cache/chunks stay usable.
    await expect
      .poll(async () =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration()
          return Boolean(registration?.waiting && registration.active)
        }),
      )
      .toBe(true)
    let cachesNow = await readCaches(page)
    expect(cachesNow['memejpg-collage-v4']).toBeDefined()
    expect(cachesNow['memejpg-collage-v6']).toBeUndefined()
    expect(await page.evaluate(() => fetch('/assets/stale-old.js').then((response) => response.text()))).toBe('/* stale */')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()

    // Closing the last old client lets the browser activate the waiting v6.
    await page.close()
    const newPage = await context.newPage()
    await newPage.goto(`${baseURL}/`, { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => Object.keys(await readCaches(newPage)), { timeout: 30_000 })
      .toContain('memejpg-collage-v6')
    await expect
      .poll(async () => Object.keys(await readCaches(newPage)), { timeout: 30_000 })
      .not.toContain('memejpg-collage-v4')

    const stats = await waitForSwPrecache(newPage)
    expect(stats.version).toBe('v6')
    expect(stats.precacheGroups).toEqual(['root'])
    expect(stats.precacheAssetCount).toBe(OFFLINE_MANIFEST.root.length)

    cachesNow = await readCaches(newPage)
    expect(cachesNow['memejpg-collage-v4']).toBeUndefined()
    const cached = await cachedAssetPaths(newPage)
    for (const pathname of cached) {
      expect(ROOT_ASSETS.has(pathname), `migrated worker cached unexpected asset ${pathname}`).toBe(true)
    }
    for (const file of OFFLINE_MANIFEST.root) {
      expect(cached.has(`/${file}`)).toBe(true)
    }
    expect(cached.has('/assets/stale-old.js')).toBe(false)
    for (const file of OFFLINE_MANIFEST.collage) {
      expect(cached.has(`/${file}`), `root migration must not precache collage asset ${file}`).toBe(false)
    }

    // New visits after activation still cache only the visited tool on demand.
    const viteManifest = JSON.parse(readFileSync(path.join(ROOT, 'dist', '.vite', 'manifest.json'), 'utf8')) as Record<
      string,
      { file?: string; isDynamicEntry?: boolean }
    >
    const routeEntryFiles = new Set(
      Object.entries(viteManifest)
        .filter(([key, value]) => value.isDynamicEntry && key.startsWith('sub/') && key.includes('/views/') && value.file)
        .map(([, value]) => value.file!),
    )
    const addBorderEntry = viteManifest['sub/add-border/views/AddBorderView.vue'].file!
    await newPage.goto(`${baseURL}/tools/add-border?lang=en`, { waitUntil: 'domcontentloaded' })
    await expect(newPage.getByTestId('border-file-input')).toBeAttached()
    await expect
      .poll(async () => (await cachedAssetPaths(newPage)).has(`/${addBorderEntry}`), { timeout: 20_000 })
      .toBe(true)
    const afterToolVisit = await cachedAssetPaths(newPage)
    for (const pathname of afterToolVisit) {
      const entryFile = pathname.replace(/^\//, '')
      if (routeEntryFiles.has(entryFile)) {
        expect(entryFile, `migrated worker cached unvisited route ${entryFile}`).toBe(addBorderEntry)
      }
    }
    expect([...afterToolVisit].some((pathname) => /ImageFitWorkbench|ImageCollageView|site-public/.test(pathname))).toBe(false)

    await context.setOffline(true)
    try {
      // allow-silent: offline reload is the assertion subject; the page or navigation may reject while offline.
      await newPage.goto(`${baseURL}/`, { waitUntil: 'domcontentloaded' }).catch(() => undefined)
      await expect(newPage.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 20_000 })
    } finally {
      await context.setOffline(false)
    }
  })
})
