import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import { expect, test, type BrowserContext, type Page } from '../helpers/base-test'

import { readCaches, waitForCachedAssets, waitForSwPrecache } from '../helpers/sw-precache'

/**
 * Real service-worker cold-start policy (serviceWorkers: 'allow').
 *
 * The blocked-SW route-bundles spec measures page static closures only. These
 * tests measure page requests and SW-originated background requests separately
 * and prove that activation only precaches the minimal root (+ collage only when
 * the activating client is the collage route) offline graph.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const DIST = path.join(ROOT, 'dist')
const OFFLINE_MANIFEST = JSON.parse(readFileSync(path.join(DIST, 'sw-manifest.json'), 'utf8')) as {
  version: number
  root: string[]
  collage: string[]
  assets: string[]
}
const VITE_MANIFEST = JSON.parse(readFileSync(path.join(DIST, '.vite', 'manifest.json'), 'utf8')) as Record<
  string,
  { file?: string; css?: string[]; assets?: string[]; imports?: string[]; isDynamicEntry?: boolean }
>

const ROOT_ASSETS = new Set(OFFLINE_MANIFEST.root.map((file) => `/${file}`))
const COLLAGE_ASSETS = new Set(OFFLINE_MANIFEST.collage.map((file) => `/${file}`))
const ALL_ENTRY_FILES = new Set(
  Object.entries(VITE_MANIFEST)
    .filter(([key, value]) => value.isDynamicEntry && key.startsWith('sub/') && key.includes('/views/') && value.file)
    .map(([, value]) => value.file!),
)

const gzipCache = new Map<string, number>()
function distAssetGzip(pathname: string): number {
  const relative = pathname.replace(/^\/+/, '')
  if (!gzipCache.has(relative)) gzipCache.set(relative, gzipSync(readFileSync(path.join(DIST, relative))).length)
  return gzipCache.get(relative)!
}

function closureAssets(key: string): Set<string> {
  const out = new Set<string>()
  const visited = new Set<string>()
  const walk = (current: string) => {
    if (visited.has(current)) return
    visited.add(current)
    const entry = VITE_MANIFEST[current]
    if (!entry) return
    if (entry.file) out.add(entry.file)
    for (const css of entry.css ?? []) out.add(css)
    for (const asset of entry.assets ?? []) out.add(asset)
    for (const imported of entry.imports ?? []) walk(imported)
  }
  walk(key)
  return out
}

const indexAssets = closureAssets('index.html')

function trackAssets(context: BrowserContext, origin: string) {
  const pageAssets = new Set<string>()
  const swAssets = new Set<string>()
  const allAssets = new Set<string>()
  context.on('request', (request) => {
    const url = new URL(request.url())
    if (url.origin !== origin || !url.pathname.startsWith('/assets/')) return
    allAssets.add(url.pathname)
    if (request.serviceWorker()) swAssets.add(url.pathname)
    else pageAssets.add(url.pathname)
  })
  return { pageAssets, swAssets, allAssets }
}

function totalBytes(paths: Iterable<string>): number {
  let sum = 0
  for (const pathname of paths) sum += distAssetGzip(pathname)
  return sum
}

function cachedAssetsFor(caches: Record<string, string[]>): Set<string> {
  const out = new Set<string>()
  for (const paths of Object.values(caches)) {
    for (const pathname of paths) if (pathname.startsWith('/assets/')) out.add(pathname)
  }
  return out
}

async function waitForActiveServiceWorker(page: Page) {
  return waitForSwPrecache(page)
}

test.describe('real service worker precache policy', () => {
  test('root first visit: page closure plus SW background only precaches root offline assets', async ({
    context,
    page,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL as string
    const origin = new URL(baseURL).origin
    const tracker = trackAssets(context, origin)

    await page.goto(`${baseURL}/`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    const stats = await waitForActiveServiceWorker(page)
    expect(stats.version).toBe('v6')
    expect(stats.precacheGroups).toEqual(['root'])
    expect(stats.precacheAssetCount).toBe(OFFLINE_MANIFEST.root.length)

    const cached = cachedAssetsFor(await readCaches(page))
    expect([...ROOT_ASSETS].every((pathname) => cached.has(pathname))).toBe(true)
    for (const pathname of cached) {
      expect(ROOT_ASSETS.has(pathname), `root visit cached unexpected asset ${pathname}`).toBe(true)
      expect(COLLAGE_ASSETS.has(pathname)).toBe(false)
    }
    for (const pathname of tracker.swAssets) {
      expect(ROOT_ASSETS.has(pathname), `SW background fetched unexpected asset ${pathname}`).toBe(true)
      expect([...ALL_ENTRY_FILES].some((file) => pathname.endsWith(file))).toBe(false)
    }
    for (const pathname of tracker.pageAssets) {
      expect(ROOT_ASSETS.has(pathname), `root page requested unexpected asset ${pathname}`).toBe(true)
    }
    const pageBytes = totalBytes(tracker.pageAssets)
    const swBytes = totalBytes(tracker.swAssets)
    console.log(
      `[sw:allow root] page ${tracker.pageAssets.size} files/${(pageBytes / 1024).toFixed(1)} KiB + ` +
        `SW background ${tracker.swAssets.size} files/${(swBytes / 1024).toFixed(1)} KiB; ` +
        `cache ${stats.entries} entries (max ${stats.maxEntries})`,
    )
    expect(stats.entries).toBeLessThanOrEqual(stats.maxEntries)
  })

  test('/tools first visit: SW background does not fetch any toolkit/fit/collage asset', async ({
    context,
    page,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL as string
    const origin = new URL(baseURL).origin
    const tracker = trackAssets(context, origin)

    await page.goto(`${baseURL}/tools?lang=en`, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.glass-card').first()).toBeVisible()
    const stats = await waitForActiveServiceWorker(page)
    expect(stats.precacheGroups).toEqual(['root'])

    for (const pathname of tracker.swAssets) {
      expect(ROOT_ASSETS.has(pathname), `SW background fetched unrelated asset on /tools: ${pathname}`).toBe(true)
    }
    expect([...tracker.swAssets].some((pathname) => pathname.includes('site-public'))).toBe(false)
    expect([...tracker.pageAssets].some((pathname) => pathname.includes('site-public'))).toBe(true)
    for (const pathname of tracker.pageAssets) {
      expect(
        [...ALL_ENTRY_FILES].some((file) => pathname.endsWith(file)),
        `/tools page loaded a tool entry ${pathname}`,
      ).toBe(false)
    }
    const cached = cachedAssetsFor(await readCaches(page))
    for (const pathname of cached) {
      expect(
        ROOT_ASSETS.has(pathname) || tracker.pageAssets.has(pathname),
        `/tools cached unexpected asset ${pathname}`,
      ).toBe(true)
      expect([...ALL_ENTRY_FILES].some((file) => pathname.endsWith(file))).toBe(false)
    }
    const pageBytes = totalBytes(tracker.pageAssets)
    const swBytes = totalBytes(tracker.swAssets)
    console.log(
      `[sw:allow /tools] page ${tracker.pageAssets.size} files/${(pageBytes / 1024).toFixed(1)} KiB + ` +
        `SW background ${tracker.swAssets.size} files/${(swBytes / 1024).toFixed(1)} KiB`,
    )
  })

  test('single tool first visit loads only itself + shared deps; active SW caches only visited tool deps thereafter', async ({
    context,
    page,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL as string
    const origin = new URL(baseURL).origin
    const tracker = trackAssets(context, origin)
    const addBorderClosure = new Set(
      [...indexAssets, ...closureAssets('sub/add-border/views/AddBorderView.vue')].map((file) => `/${file}`),
    )
    const addBorderEntry = VITE_MANIFEST['sub/add-border/views/AddBorderView.vue'].file!

    await page.goto(`${baseURL}/tools/add-border?lang=en`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('border-file-input')).toBeAttached()
    const stats = await waitForActiveServiceWorker(page)
    expect(stats.precacheGroups).toEqual(['root'])

    for (const pathname of tracker.swAssets) {
      expect(ROOT_ASSETS.has(pathname), `SW background fetched unrelated asset on a tool visit: ${pathname}`).toBe(true)
    }
    for (const pathname of tracker.pageAssets) {
      expect(addBorderClosure.has(pathname), `add-border loaded unexpected asset ${pathname}`).toBe(true)
      expect(
        [...ALL_ENTRY_FILES].some((file) => pathname.endsWith(file) && !pathname.endsWith(addBorderEntry)),
        `add-border loaded another tool entry ${pathname}`,
      ).toBe(false)
    }
    expect([...tracker.pageAssets].some((pathname) => pathname.endsWith(addBorderEntry))).toBe(true)
    expect([...tracker.pageAssets].some((pathname) => /ImageFitWorkbench|ImageCollageView|site-public/.test(pathname))).toBe(false)
    const firstVisitPageAssets = new Set(tracker.pageAssets)
    const firstVisitSwAssets = new Set(tracker.swAssets)
    let cached = cachedAssetsFor(await readCaches(page))
    for (const pathname of cached) {
      expect(
        ROOT_ASSETS.has(pathname) || addBorderClosure.has(pathname),
        `add-border first visit cached unexpected asset ${pathname}`,
      ).toBe(true)
    }

    // With the worker active, a reload caches the actual add-border request set.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('border-file-input')).toBeAttached()
    await waitForCachedAssets(page, [addBorderEntry])
    cached = cachedAssetsFor(await readCaches(page))
    expect(cached.has(`/${addBorderEntry}`)).toBe(true)
    expect([...cached].some((pathname) => pathname.includes('window-api-'))).toBe(true)
    expect([...cached].some((pathname) => /ImageFitWorkbench|ImageCollageView|site-public/.test(pathname))).toBe(false)

    // A second visited tool only adds its own entry, never unrelated routes.
    const shaEntry = VITE_MANIFEST['sub/sha256-dedupe/views/Sha256DedupeView.vue'].file!
    await page.goto(`${baseURL}/tools/sha256-dedupe?lang=en`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('dedupe-file-input')).toBeAttached()
    await waitForCachedAssets(page, [shaEntry])
    cached = cachedAssetsFor(await readCaches(page))
    expect(cached.has(`/${shaEntry}`)).toBe(true)
    for (const pathname of cached) {
      if (!pathname.startsWith('/assets/')) continue
      const entryFile = pathname.replace(/^\//, '')
      if (ALL_ENTRY_FILES.has(entryFile)) {
        expect(
          [addBorderEntry, shaEntry],
          `cache contains unvisited route entry ${entryFile}`,
        ).toContain(entryFile)
      }
    }
    const finalStats = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      const worker = registration.active
      if (!worker) return null
      return await new Promise<{ entries: number; maxEntries: number } | null>((resolve) => {
        const channel = new MessageChannel()
        const timer = setTimeout(() => resolve(null), 2000)
        channel.port1.onmessage = (event) => {
          clearTimeout(timer)
          resolve(event.data)
        }
        worker.postMessage({ type: 'collage-sw-stats' }, [channel.port2])
      })
    })
    expect(finalStats).not.toBeNull()
    expect(finalStats!.entries).toBeLessThanOrEqual(finalStats!.maxEntries)
    const pageBytes = totalBytes(firstVisitPageAssets)
    const swBytes = totalBytes(firstVisitSwAssets)
    console.log(
      `[sw:allow tool first visit] page ${firstVisitPageAssets.size} files/${(pageBytes / 1024).toFixed(1)} KiB + ` +
        `SW background ${firstVisitSwAssets.size} files/${(swBytes / 1024).toFixed(1)} KiB; ` +
        `later controlled reload/tool cache fills: ${tracker.allAssets.size} distinct assets; ` +
        `cache after visits ${finalStats!.entries} entries`,
    )
  })
})
