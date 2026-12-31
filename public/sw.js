/* eslint-env serviceworker */
/**
 * Collage tool service worker.
 *
 * Scope note (deviation from D-20, recorded in the plan): the worker must sit at
 * the origin root to cache the hashed `/assets/*` chunks the SPA actually needs.
 * It still refuses to touch `/api/*`, so Pages Functions are unaffected.
 *
 * Safety rules that matter here:
 * - only same-origin GET requests are handled;
 * - a response is cached only when its `content-type` matches what the request
 *   kind expects. Cloudflare Pages answers *unknown paths* with `index.html`
 *   (status 200, `text/html`), so a naive cache would store HTML under a `.js`
 *   URL and white-screen the app on the next load.
 */

// v6: minimal offline precache graph (root + collage only) from the Vite manifest.
const VERSION = 'v6'
/**
 * Cache bounds (G-07). The cache is a convenience: it must not grow without
 * limit, and stale entries must eventually go. Shells are exempt because losing
 * them would break the offline promise.
 */
const MAX_CACHE_ENTRIES = 140
const MAX_ENTRY_AGE_MS = 30 * 24 * 60 * 60 * 1000
const CACHE = `memejpg-collage-${VERSION}`
const TOOL_PATH = '/tools/batch-image-collage'

self.addEventListener('install', (event) => {
  // First install: activate immediately (and claim the current page) so the
  // offline root contract works after the first visit. On an update with an
  // existing active worker, remain in the browser waiting state: old pages keep
  // their old worker + old cache/chunks until they close, then the browser
  // activates this worker naturally (activate will clean old caches).
  if (!self.registration.active) {
    event.waitUntil(self.skipWaiting())
  }
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))
      await self.clients.claim()
      // The first navigation happened before this worker existed, so its document
      // was never cached. Precache the shells we promise to serve offline.
      //
      // Offline promises are intentionally narrow: `/` (root shell) and the
      // collage tool. The built manifest contains only those two graphs. Other
      // tools are cached on demand by the fetch handler when actually visited.
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const collageClient = clients.some((client) => {
        try {
          const pathname = new URL(client.url).pathname.replace(/\/+$/, '') || '/'
          return pathname === TOOL_PATH
        } catch {
          return false
        }
      })
      const manifest = await loadOfflineManifest()
      const assets = manifest ? [...new Set([...manifest.root, ...(collageClient ? manifest.collage : [])])] : []
      let failed = manifest ? 0 : 1
      await Promise.all([
        ...DOCUMENT_SHELLS.map((path) => precacheDocument(path)),
        ...STATIC_SHELLS.map((path) => precacheStatic(path)),
        ...assets.map(async (pathname) => {
          if (!(await precacheAsset(pathname))) failed += 1
        }),
      ])
      await pruneCache()
      precacheState.complete = true
      precacheState.ok = Boolean(manifest) && failed === 0
      precacheState.groups = ['root', ...(collageClient ? ['collage'] : [])]
      precacheState.assetCount = assets.length
      precacheState.failed = failed
    })().catch(() => {
      precacheState.complete = true
      precacheState.ok = false
    }),
  )
})

const DOCUMENT_SHELLS = ['/', TOOL_PATH]
// Root-level static files the SPA needs to look right offline (not in the bundle).
const STATIC_SHELLS = ['/logo.svg', '/logo-large.svg', '/favicon.svg', '/favicon.ico']
const MANIFEST_URL = '/sw-manifest.json'
const precacheState = { complete: false, ok: false, groups: [], assetCount: 0, failed: 0 }
const protectedPrecachePaths = new Set()

/** Hashed build paths only; reject traversal, query strings and foreign origins. */
function isSafeAssetPath(pathname) {
  return typeof pathname === 'string' && /^assets\/[A-Za-z0-9._-]+$/.test(pathname)
}

/**
 * Reads the build-graph manifest. `root` is the initial `/` closure; `collage`
 * is the collage route's initial offline closure. Any other built tool chunk is
 * deliberately absent and will only be cached if the user requests it.
 */
async function loadOfflineManifest() {
  try {
    const response = await fetch(MANIFEST_URL, { cache: 'no-store' })
    if (!response.ok) return null
    const type = (response.headers.get('content-type') || '').toLowerCase()
    if (!type.includes('json')) return null
    const data = await response.json()
    const root = Array.isArray(data?.root) ? data.root.filter(isSafeAssetPath) : []
    const collage = Array.isArray(data?.collage) ? data.collage.filter(isSafeAssetPath) : []
    if (root.length === 0) return null
    for (const pathname of [...root, ...collage]) protectedPrecachePaths.add(`/${pathname}`)
    return { root, collage }
  } catch {
    return null
  }
}

/**
 * Precaches one hashed build asset from the minimal offline manifest.
 * Content-type validation applies here too: a Pages fallback would otherwise be
 * cached as a script. Cached entries are re-checked so an HTML body can never
 * satisfy a later manifest request even if an older worker stored it.
 */
async function precacheAsset(pathname) {
  if (!isSafeAssetPath(pathname)) return false
  try {
    const request = new Request(`/${pathname}`)
    const url = new URL(request.url)
    if (url.origin !== self.location.origin) return false
    const cache = await caches.open(CACHE)
    const cached = await cache.match(request, { ignoreVary: true, ignoreSearch: true })
    if (cached) {
      if (contentTypeMatches(cached, request, url.pathname)) return true
      await cache.delete(request).catch(() => undefined)
    }
    const response = await fetch(request, { cache: 'no-store' })
    if (!response.ok) return false
    if (!contentTypeMatches(response, request, url.pathname)) return false
    await cache.put(request, response)
    return true
  } catch {
    return false
  }
}

let collageEnsurePromise = null

const COLLAGE_ENTRY_PATTERN = /^assets\/ImageCollageView-[A-Za-z0-9._-]+\.js$/

function isSafeCollageEntry(pathname) {
  return typeof pathname === 'string' && COLLAGE_ENTRY_PATTERN.test(pathname)
}

/**
 * A message is accepted only from a same-origin window controlled by this SW.
 * `source.url` may still be the initial SPA document URL after pushState, so the
 * route proof is the fixed message's current-build view entry checked against
 * the manifest below — never a caller-supplied arbitrary asset list.
 */
async function isSameOriginControlledWindow(source) {
  if (!source || typeof source.id !== 'string' || source.id === '') return false
  try {
    const sourceUrl = new URL(source.url)
    if (sourceUrl.origin !== self.location.origin) return false
  } catch {
    return false
  }
  const client = await self.clients.get(source.id)
  if (!client) return false
  try {
    if (new URL(client.url).origin !== self.location.origin) return false
  } catch {
    return false
  }
  if (client.type && client.type !== 'window') return false
  return true
}

function collageEntryFromMessage(data) {
  const raw = data && typeof data.entry === 'string' ? data.entry : ''
  if (!/^\/?assets\/ImageCollageView-[A-Za-z0-9._-]+\.js$/.test(raw)) return ''
  return raw.replace(/^\/+/, '')
}

/**
 * Active SW path for an already-controlled collage visit (SPA navigation or a
 * direct navigation with an existing worker). Uses only the fixed same-origin
 * manifest, verifies the page's exact current-build collage entry when supplied,
 * validates every response MIME, updates the existing versioned cache and bounds
 * it with the usual policy.
 */
async function ensureCollageOfflineGraph(requiredEntry) {
  if (collageEnsurePromise) return collageEnsurePromise
  precacheState.complete = false
  precacheState.ok = false
  collageEnsurePromise = (async () => {
    const manifest = await loadOfflineManifest()
    if (!manifest || manifest.collage.length === 0 || (requiredEntry && (!isSafeCollageEntry(requiredEntry) || !manifest.collage.includes(requiredEntry)))) {
      precacheState.complete = true
      precacheState.ok = false
      precacheState.failed += 1
      return false
    }
    const assets = [...new Set([...manifest.root, ...manifest.collage])]
    let failed = 0
    await Promise.all(
      assets.map(async (pathname) => {
        if (!(await precacheAsset(pathname))) failed += 1
      }),
    )
    await pruneCache()
    precacheState.complete = true
    precacheState.ok = failed === 0
    precacheState.groups = ['root', 'collage']
    precacheState.assetCount = assets.length
    precacheState.failed = failed
    return failed === 0
  })()
    .catch(() => {
      precacheState.complete = true
      precacheState.ok = false
      return false
    })
    .finally(() => {
      collageEnsurePromise = null
    })
  return collageEnsurePromise
}

/**
 * Precaches a root/static shell path. Content-type validation applies here too:
 * a Pages fallback would otherwise be cached as a script.
 */
async function precacheStatic(pathname) {
  try {
    const cache = await caches.open(CACHE)
    const request = new Request(pathname)
    if (await cache.match(request, { ignoreVary: true, ignoreSearch: true })) return
    const response = await fetch(request, { cache: 'no-store' })
    if (!response.ok) return
    if (!contentTypeMatches(response, request, pathname)) return
    await cache.put(request, response)
  } catch {
    // Optional asset; ignore failures.
  }
}

async function precacheDocument(pathname) {
  try {
    const cache = await caches.open(CACHE)
    const response = await fetch(pathname, { cache: 'no-store' })
    const type = (response.headers.get('content-type') || '').toLowerCase()
    if (!response.ok || !type.includes('text/html')) return
    await cache.put(new Request(pathname), response.clone())
  } catch {
    // Offline during activation is fine: the next visit will fill the cache.
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Never interfere with Pages Functions.
  if (url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstDocument(request))
    return
  }

  if (isStaticAsset(url.pathname)) {
    event.respondWith(cacheFirstAsset(request))
  }
})

function isStaticAsset(pathname) {
  return (
    pathname.startsWith('/assets/') ||
    /\.(?:js|css|woff2?|ttf|svg|png|jpe?g|webp|ico)$/i.test(pathname)
  )
}

/** Expected content type for a request kind; null means "do not check". */
function expectedType(request, pathname) {
  if (request.destination === 'script') return 'javascript'
  if (request.destination === 'style') return 'text/css'
  if (request.destination === 'image') return 'image/'
  if (request.destination === 'font') return 'font'
  if (/\.js$/i.test(pathname)) return 'javascript'
  if (/\.css$/i.test(pathname)) return 'text/css'
  if (/\.(?:png|jpe?g|webp|svg|ico)$/i.test(pathname)) return 'image/'
  if (/\.(?:woff2?|ttf)$/i.test(pathname)) return 'font'
  return null
}

function contentTypeMatches(response, request, pathname) {
  const expected = expectedType(request, pathname)
  if (expected === null) return true
  const actual = (response.headers.get('content-type') || '').toLowerCase()
  if (expected === 'font') return actual.includes('font') || actual.includes('application/octet-stream')
  if (expected === 'image/') return actual.startsWith('image/')
  return actual.includes(expected)
}

async function cacheFirstAsset(request) {
  const cache = await caches.open(CACHE)
  // ignoreVary: some hosts add `Vary`, which would make an otherwise identical
  // cached asset miss and then fail offline.
  const cached = await cache.match(request, { ignoreVary: true, ignoreSearch: true })
  if (cached) return cached

  const response = await fetch(request)
  const url = new URL(request.url)
  if (response.ok && contentTypeMatches(response, request, url.pathname)) {
    // Clone before the body is consumed by the response.
    cache.put(request, response.clone()).catch(() => undefined)
  }
  return response
}

/**
 * Network-first for navigations, falling back to the last good document.
 * The tool page and the site root are cached; other documents are left alone so
 * the worker cannot pin a stale marketing page.
 */
async function networkFirstDocument(request) {
  const cache = await caches.open(CACHE)
  const url = new URL(request.url)

  try {
    const response = await fetch(request)
    const isDocument =
      response.ok && (response.headers.get('content-type') || '').toLowerCase().includes('text/html')
    if (isDocument && isCacheableDocument(url.pathname)) {
      cache.put(request, response.clone()).catch(() => undefined)
    }
    return response
  } catch (error) {
    const cached = await cache.match(request, { ignoreVary: true, ignoreSearch: true })
    if (cached) return cached
    // Last resort for the tool route: any cached copy of it.
    if (url.pathname.startsWith(TOOL_PATH)) {
      const fallback = await cache.match(TOOL_PATH, { ignoreVary: true, ignoreSearch: true })
      if (fallback) return fallback
    }
    throw error
  }
}

function isCacheableDocument(pathname) {
  return pathname === '/' || pathname.startsWith(TOOL_PATH)
}

/**
 * Bounds the cache by entry count and age. Entries are ordered by the response
 * `date` header; anything without one is treated as oldest. Shells (documents,
 * logo, favicon) are never evicted.
 */
async function pruneCache() {
  const cache = await caches.open(CACHE)
  const requests = await cache.keys()
  if (requests.length === 0) return

  const protectedPaths = new Set([
    ...DOCUMENT_SHELLS,
    ...STATIC_SHELLS,
    MANIFEST_URL,
    ...protectedPrecachePaths,
  ])
  const now = Date.now()
  const entries = []

  for (const request of requests) {
    const pathname = new URL(request.url).pathname
    let timestamp = 0
    try {
      const response = await cache.match(request, { ignoreVary: true, ignoreSearch: true })
      const header = response?.headers.get('date')
      if (header) timestamp = Date.parse(header) || 0
    } catch {
      timestamp = 0
    }
    entries.push({ request, pathname, timestamp, protected: protectedPaths.has(pathname) })
  }

  entries.sort((a, b) => a.timestamp - b.timestamp)

  for (const entry of entries) {
    if (entry.protected) continue
    const tooOld = entry.timestamp > 0 && now - entry.timestamp > MAX_ENTRY_AGE_MS
    const tooMany = entries.length > MAX_CACHE_ENTRIES
    if (tooOld || tooMany) {
      await cache.delete(entry.request).catch(() => undefined)
      entries.splice(entries.indexOf(entry), 1)
    }
  }
}

/** Diagnostics hook and collage-only graph refresh from the controlled page. */
self.addEventListener('message', (event) => {
  const data = event.data || {}
  if (data.type === 'collage-ensure-offline') {
    // Fixed message + current-build view entry + fixed manifest: a page can never
    // inject asset paths. Ignore messages from non-collage tabs so home/other
    // tools never prefetch collage.
    const entry = collageEntryFromMessage(data)
    if (!entry) return
    event.waitUntil(
      (async () => {
        if (!(await isSameOriginControlledWindow(event.source))) return
        await ensureCollageOfflineGraph(entry)
      })(),
    )
    return
  }
  if (data.type !== 'collage-sw-stats') return

  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const keys = await cache.keys()
      const payload = {
        version: VERSION,
        cacheName: CACHE,
        entries: keys.length,
        maxEntries: MAX_CACHE_ENTRIES,
        paths: keys.map((request) => new URL(request.url).pathname),
        precacheComplete: precacheState.complete,
        precacheOk: precacheState.ok,
        precacheGroups: precacheState.groups,
        precacheAssetCount: precacheState.assetCount,
        precacheFailed: precacheState.failed,
      }
      if (event.ports && event.ports[0]) event.ports[0].postMessage(payload)
      else if (event.source && event.source.postMessage) event.source.postMessage(payload)
    })(),
  )
})
