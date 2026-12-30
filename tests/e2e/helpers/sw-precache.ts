import type { Page } from '@playwright/test'

export interface SwStats {
  version: string
  cacheName: string
  entries: number
  maxEntries: number
  paths: string[]
  precacheComplete: boolean
  precacheOk: boolean
  precacheGroups: string[]
  precacheAssetCount: number
  precacheFailed: number
}

/** Wait until the activated worker has finished its `activate` precache + prune. */
export async function waitForSwPrecache(page: Page, timeout = 30_000): Promise<SwStats> {
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout })
  const deadline = Date.now() + timeout
  let last: SwStats | null = null
  while (Date.now() < deadline) {
    try {
      const stats = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready
        const worker = registration.active
        if (!worker) return null
        return await new Promise<SwStats | null>((resolve) => {
          const channel = new MessageChannel()
          const timer = setTimeout(() => resolve(null), 2000)
          channel.port1.onmessage = (event) => {
            clearTimeout(timer)
            resolve(event.data as SwStats)
          }
          worker.postMessage({ type: 'collage-sw-stats' }, [channel.port2])
        })
      })
      last = stats
      if (stats?.precacheComplete) {
        if (!stats.precacheOk) {
          throw new Error(`service worker precache failed: ${JSON.stringify(stats)}`)
        }
        return stats
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('service worker precache failed')) throw error
    }
    await page.waitForTimeout(100)
  }
  throw new Error(`timed out waiting for service worker precache: ${JSON.stringify(last)}`)
}

/** Raw cache contents keyed by cache name; paths exclude origin. */
export async function readCaches(page: Page): Promise<Record<string, string[]>> {
  return page.evaluate(async () => {
    const result: Record<string, string[]> = {}
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      result[name] = (await cache.keys()).map((request) => new URL(request.url).pathname)
    }
    return result
  })
}

export async function cachedAssetPaths(page: Page): Promise<Set<string>> {
  const cachesNow = await readCaches(page)
  const paths = new Set<string>()
  for (const entries of Object.values(cachesNow)) {
    for (const pathname of entries) {
      if (pathname.startsWith('/assets/')) paths.add(pathname)
    }
  }
  return paths
}

export async function waitForCachedAssets(page: Page, expectedAssets: string[], timeout = 20_000): Promise<void> {
  const expected = expectedAssets.map((file) => `/${file.replace(/^\/+/, '')}`)
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const paths = await cachedAssetPaths(page)
    if (expected.every((pathname) => paths.has(pathname))) return
    await page.waitForTimeout(100)
  }
  const paths = await cachedAssetPaths(page)
  throw new Error(
    `timed out waiting for cached assets; missing=${expected.filter((pathname) => !paths.has(pathname)).join(',')}`,
  )
}
