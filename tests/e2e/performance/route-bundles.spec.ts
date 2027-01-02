import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import type { Browser, Page } from '@playwright/test'

import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../../sub/image-fit-tools/i18n/base'
import { SITE_CATALOG } from '../../../src/locales/catalog'
import { expect, test } from '../helpers/test'
import { getMemoryPreconditionReason } from '../helpers/system-memory'

/**
 * Cold-cache route bundle audit (capacity architecture).
 *
 * Uses the built preview so requests are real hashed chunks, and a fresh browser
 * context per route so every measurement is cold (no memory/HTTP cache, no
 * service worker). It asserts:
 * - every static closure file from dist/.vite/manifest.json is actually requested;
 * - no request leaves the route's static closure + its own dynamic-dependency
 *   closure (no unrelated tool chunk, no barrel);
 * - every JS request is a same-origin 200 JavaScript response;
 * - actual requested gzip bytes stay under the same per-route tier as check-bundle;
 * - modulepreload links are present and stay inside the allowed closure;
 * - dynamic imports (collage/image-fit automation dialogs) load only on demand;
 * - homepage / /tools are tool-free on desktop and mobile;
 * - a stale chunk returning HTML (Pages fallback) reloads once and recovers.
 *
 * Note: these tests use `serviceWorkers: 'block'` intentionally to measure the
 * page's own static closure/preloads without SW caching. They are NOT the full
 * real-user download total: SW background precache and cache-first traffic are
 * separately measured with `serviceWorkers: 'allow'` in
 * tests/e2e/offline/precache-policy.spec.ts and chunk-recovery.spec.ts.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const DIST = path.join(ROOT, 'dist')
const MANIFEST = JSON.parse(readFileSync(path.join(DIST, '.vite', 'manifest.json'), 'utf8')) as Record<
  string,
  ManifestEntry
>

interface ManifestEntry {
  file?: string
  name?: string
  src?: string
  isEntry?: boolean
  isDynamicEntry?: boolean
  imports?: string[]
  dynamicImports?: string[]
}

interface RouteRecord {
  path: string
  source: string
  key: string
  ownFile: string
}

const THIRD_PARTY = [
  /fonts\.googleapis\.com/,
  /fonts\.gstatic\.com/,
  /googletagmanager\.com/,
  /google-analytics\.com/,
  /googleadservices\.com/,
]

const gzipCache = new Map<string, number>()
function distJsGzip(relative: string): number {
  if (!gzipCache.has(relative)) {
    gzipCache.set(relative, gzipSync(readFileSync(path.join(DIST, relative))).length)
  }
  return gzipCache.get(relative)!
}

function closure(key: string): string[] {
  const seen = new Set<string>()
  const walk = (current: string) => {
    const entry = MANIFEST[current]
    if (!entry?.file || !entry.file.endsWith('.js')) return
    if (seen.has(entry.file)) return
    seen.add(entry.file)
    for (const imported of entry.imports ?? []) walk(imported)
  }
  walk(key)
  return [...seen]
}

function resolveEntry(source: string): { key: string; entry: ManifestEntry } | null {
  const direct = MANIFEST[source]
  if (direct?.file?.endsWith('.js')) return { key: source, entry: direct }
  const base = path.basename(source, '.vue')
  const matches = Object.entries(MANIFEST).filter(
    ([, value]) =>
      value.isDynamicEntry &&
      value.file?.endsWith('.js') &&
      (value.name === base || value.file.includes(`/${base}-`)),
  )
  if (matches.length !== 1) return null
  return { key: matches[0][0], entry: matches[0][1] }
}

function resolveDynamic(key: string): { key: string; entry: ManifestEntry } | null {
  const direct = MANIFEST[key]
  if (direct?.file?.endsWith('.js')) return { key, entry: direct }
  const base = path.basename(key).replace(/\.(?:ts|vue|js)$/, '')
  const matches = Object.entries(MANIFEST).filter(
    ([, value]) => value.file?.endsWith('.js') && (value.name === base || value.file.includes(`/${base}-`)),
  )
  return matches.length === 1 ? { key: matches[0][0], entry: matches[0][1] } : null
}

function dynamicClosure(key: string): string[] {
  const seen = new Set<string>()
  const visited = new Set<string>()
  const visit = (current: string, depth: number) => {
    if (depth > 8 || visited.has(current)) return
    visited.add(current)
    const entry = MANIFEST[current]
    // A route entry can delegate its async imports to a shared manual chunk
    // (for example ImageFitWorkbench owns the image-fit AutomationDialog import).
    for (const imported of entry?.imports ?? []) visit(imported, depth + 1)
    for (const dynamicKey of entry?.dynamicImports ?? []) {
      const resolved = resolveDynamic(dynamicKey)
      if (!resolved) continue
      for (const file of closure(resolved.key)) seen.add(file)
      visit(resolved.key, depth + 1)
    }
  }
  visit(key, 0)
  return [...seen]
}

function discoverRoutes(): RouteRecord[] {
  const router = readFileSync(path.join(ROOT, 'src/router/index.ts'), 'utf8')
  const records: RouteRecord[] = []
  const regex =
    /path:\s*'([^']+)'[\s\S]{0,280}?component:\s*\(\)\s*=>\s*import\('\.\.\/\.\.\/(sub\/[^']+\.vue)'\)/g
  for (const match of router.matchAll(regex)) {
    const routePath = match[1]
    const source = match[2]
    const resolved = resolveEntry(source)
    if (!resolved) throw new Error(`no manifest entry for ${source}`)
    records.push({
      path: routePath,
      source,
      key: resolved.key,
      ownFile: resolved.entry.file!,
    })
  }
  return records
}

const routes = discoverRoutes()
const indexClosure = closure('index.html')
const routeEntryFiles = new Set(routes.map((route) => route.ownFile))

function tierCapKb(source: string): number {
  if (source.includes('/batch-image-collage/')) return 205
  if (source.includes('/document-photo-resizer/') || source.includes('/social-avatar-maker/')) return 180
  return 190
}

function routePageClosure(route: RouteRecord): string[] {
  return [...new Set([...indexClosure, ...closure(route.key)])]
}

async function newColdContext(
  browser: Browser,
  baseURL: string,
  viewport?: { width: number; height: number },
) {
  const context = await browser.newContext({
    baseURL,
    serviceWorkers: 'block',
    ...(viewport ? { viewport } : {}),
  })
  await context.route('**/*', async (route) => {
    if (THIRD_PARTY.some((pattern) => pattern.test(route.request().url()))) {
      await route.abort('blockedbyclient')
      return
    }
    await route.fallback()
  })
  return context
}

function trackJs(page: Page, origin: string) {
  const requests = new Set<string>()
  const responses = new Map<string, { status: number; contentType: string }>()
  const assetPath = (raw: string): string | null => {
    const url = new URL(raw)
    if (url.origin !== origin) return null
    const relative = url.pathname.replace(/^\/+/, '')
    return relative.startsWith('assets/') && relative.endsWith('.js') ? relative : null
  }
  page.on('request', (request) => {
    const relative = assetPath(request.url())
    if (relative) requests.add(relative)
  })
  page.on('response', (response) => {
    const relative = assetPath(response.url())
    if (relative) {
      responses.set(relative, {
        status: response.status(),
        contentType: response.headers()['content-type'] ?? '',
      })
    }
  })
  return { requests, responses }
}

async function waitForRoute(page: Page, requests: Set<string>, expected: string[], ownFile: string) {
  await expect.poll(() => requests.has(ownFile), { timeout: 20_000 }).toBe(true)
  await expect.poll(() => expected.every((file) => requests.has(file)), { timeout: 20_000 }).toBe(true)
  await expect(page.locator('header.v-app-bar')).toBeVisible()
  // Let async components rendered by the first frame start their imports.
  await page.waitForTimeout(150)
}

async function waitForModulePreloads(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('link[rel="modulepreload"]'))
      .map((element) => new URL((element as HTMLLinkElement).href).pathname.replace(/^\/+/, ''))
      .filter((path) => path.startsWith('assets/') && path.endsWith('.js')),
  )
}

const previewOnly = (baseURL: string | undefined): boolean => Boolean(baseURL?.includes(':5179'))

type RolloverMode = 'different-hash' | 'same-hash-broken'

interface ReplayRequest {
  path: string
  contentType: string
  documents: number
}

const REPLAY_HTML = '<!doctype html><html><body>stale pages fallback</body></html>'

function lookupSiteMessage(tree: Record<string, unknown>, key: string): string {
  let node: unknown = tree
  for (const part of key.split('.')) {
    node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined
  }
  return typeof node === 'string' ? node : key
}

function startRolloverServer() {
  const indexHtml = readFileSync(path.join(DIST, 'index.html'), 'utf8')
  const indexEntry = MANIFEST['index.html'].file!
  const targetEntry = MANIFEST['sub/add-border/views/AddBorderView.vue'].file!
  const indexBase = path.basename(indexEntry)
  const targetBase = path.basename(targetEntry)
  const oldIndexBase = indexBase.replace(/\.js$/, '-replay-old.js')
  const oldTargetBase = targetBase.replace(/\.js$/, '-replay-old.js')
  const oldIndexEntry = indexEntry.replace(/\.js$/, '-replay-old.js')
  const oldTargetEntry = targetEntry.replace(/\.js$/, '-replay-old.js')
  const oldEntrySource = readFileSync(path.join(DIST, indexEntry), 'utf8').split(targetBase).join(oldTargetBase)
  const oldIndexHtml = indexHtml.split(indexBase).join(oldIndexBase)
  const mime: Record<string, string> = {
    '.js': 'application/javascript',
    '.mjs': 'application/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
  }
  let mode: RolloverMode = 'different-hash'
  let documents = 0
  const requests: ReplayRequest[] = []

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost')
    const pathname = decodeURIComponent(url.pathname)
    const relative = pathname.replace(/^\/+/, '')
    const file = path.join(DIST, relative)
    const isFile = relative !== '' && existsSync(file) && statSync(file).isFile()
    let body: Buffer
    let contentType: string

    if (relative === targetEntry) {
      if (mode === 'same-hash-broken') {
        body = Buffer.from(REPLAY_HTML)
        contentType = 'text/html'
      } else {
        body = readFileSync(file)
        contentType = 'application/javascript'
      }
    } else if (relative === oldTargetEntry) {
      body = Buffer.from(REPLAY_HTML)
      contentType = 'text/html'
    } else if (relative === oldIndexEntry && mode === 'different-hash' && documents <= 1) {
      body = Buffer.from(oldEntrySource)
      contentType = 'application/javascript'
    } else if (isFile) {
      body = readFileSync(file)
      contentType = mime[path.extname(file)] ?? 'application/octet-stream'
    } else if (pathname.startsWith('/assets/')) {
      body = Buffer.from(indexHtml)
      contentType = 'text/html'
    } else {
      documents += 1
      const html = mode === 'different-hash' && documents === 1 ? oldIndexHtml : indexHtml
      body = Buffer.from(html)
      contentType = 'text/html'
    }

    requests.push({ path: pathname, contentType, documents })
    response.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    })
    response.end(body)
  })

  return {
    start: () =>
      new Promise<string>((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', () => {
          const address = server.address()
          if (!address || typeof address === 'string') {
            reject(new Error('rollover server has no TCP address'))
            return
          }
          resolve(`http://127.0.0.1:${address.port}`)
        })
      }),
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      }),
    reset: (nextMode: RolloverMode) => {
      mode = nextMode
      documents = 0
      requests.length = 0
    },
    get documents() {
      return documents
    },
    requests,
    oldTargetPath: oldTargetEntry,
    targetPath: targetEntry,
  }
}

test.describe('route bundle cold-cache architecture', () => {
/** Memory precondition for cold-context route measurements (avoids false bundle/perf failures). */
function skipLowMemory(): void {
  const reason = getMemoryPreconditionReason({ maxAgeMs: 0 })
  test.skip(reason !== null, reason ?? '')
}

  test('every tool route cold-loads its own closure, preloads and no other route chunk', async ({ browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL as string
    test.skip(previewOnly(baseURL), 'route bundle measurement requires the built preview')
    skipLowMemory()
    test.setTimeout(420_000)

    const origin = new URL(baseURL).origin
    const filter = process.env.ROUTE_BUNDLE_FILTER ? new RegExp(process.env.ROUTE_BUNDLE_FILTER) : null
    const selected = filter ? routes.filter((route) => filter.test(route.path)) : routes
    expect(selected.length).toBeGreaterThan(0)
    if (!filter) expect(selected.length).toBeGreaterThan(20)

    const measured: Array<{ path: string; bytes: number; capKb: number }> = []
    for (const route of selected) {
      const context = await newColdContext(browser, baseURL)
      const page = await context.newPage()
      try {
        const { requests, responses } = trackJs(page, origin)
        await page.goto(`${route.path}?lang=en`, { waitUntil: 'domcontentloaded' })
        const expectedStatic = routePageClosure(route).filter((file) => file.startsWith('assets/'))
        const allowed = new Set([...expectedStatic, ...dynamicClosure(route.key)])
        await waitForRoute(page, requests, expectedStatic, route.ownFile)

        expect(requests.has(route.ownFile), `${route.path} did not request own chunk ${route.ownFile}`).toBe(true)
        for (const requested of requests) {
          expect(allowed.has(requested), `${route.path} loaded unexpected JS ${requested}`).toBe(true)
          if (routeEntryFiles.has(requested)) {
            expect(requested, `${route.path} loaded another route entry`).toBe(route.ownFile)
          }
          const response = responses.get(requested)
          expect(response, `${route.path} missing response for ${requested}`).toBeDefined()
          expect(response!.status, `${route.path} ${requested} status`).toBe(200)
          expect(response!.contentType, `${route.path} ${requested} content-type`).toContain('javascript')
        }

        const preloads = await waitForModulePreloads(page)
        expect(preloads.length, `${route.path} emitted no modulepreload links`).toBeGreaterThan(0)
        for (const preload of preloads) {
          expect(allowed.has(preload), `${route.path} preloaded unexpected JS ${preload}`).toBe(true)
        }

        const requestedBytes = [...requests].reduce((sum, file) => sum + distJsGzip(file), 0)
        const capKb = tierCapKb(route.source)
        expect(
          requestedBytes,
          `${route.path} cold JS ${requestedBytes} B gzip exceeds ${capKb} kB`,
        ).toBeLessThanOrEqual(capKb * 1024)
        measured.push({ path: route.path, bytes: requestedBytes, capKb })
      } finally {
        await context.close()
      }
    }
    const worst = measured.reduce((max, item) => (item.bytes > max.bytes ? item : max), measured[0])
    console.log(
      `[bundle:static-sw-blocked] checked ${measured.length} cold routes; max ${(worst.bytes / 1024).toFixed(1)} kB / ` +
        `${worst.capKb} kB (${worst.path})`,
    )
  })

  test('collage dynamic imports load only on demand and stay inside the collage lifecycle', async ({ browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL as string
    test.skip(previewOnly(baseURL), 'route bundle measurement requires the built preview')
    skipLowMemory()
    test.setTimeout(120_000)
    const origin = new URL(baseURL).origin
    const collage = routes.find((route) => route.path === '/tools/batch-image-collage')!
    const context = await newColdContext(browser, baseURL)
    try {
      const page = await context.newPage()
      const { requests } = trackJs(page, origin)
      await page.goto(`${collage.path}?lang=en`, { waitUntil: 'domcontentloaded' })
      const staticFiles = routePageClosure(collage).filter((file) => file.startsWith('assets/'))
      const dynamicFiles = dynamicClosure(collage.key).filter((file) => file.startsWith('assets/'))
      const dialogFile = Object.entries(MANIFEST).find(
        ([key, value]) =>
          value.file?.endsWith('.js') && key.includes('batch-image-collage/components/AutomationDialog'),
      )?.[1]?.file
      expect(dialogFile, 'collage AutomationDialog dynamic chunk').toBeTruthy()
      await waitForRoute(page, requests, staticFiles, collage.ownFile)
      expect(requests.has(dialogFile!), 'collage dialog must not load before interaction').toBe(false)

      await page.getByTestId('collage-automation-open').click()
      await expect(page.getByTestId('collage-automation-panel')).toBeVisible()
      await expect.poll(() => requests.has(dialogFile!), { timeout: 10_000 }).toBe(true)
      for (const file of requests) {
        expect(
          staticFiles.includes(file) || dynamicFiles.includes(file),
          `collage loaded unexpected JS ${file}`,
        ).toBe(true)
      }
    } finally {
      await context.close()
    }
  })

  for (const routePath of ['/tools/document-photo-resizer', '/tools/social-avatar-maker']) {
    test(`${routePath} dynamic automation dialog loads only on demand and stays in image-fit`, async ({ browser }, testInfo) => {
      const baseURL = testInfo.project.use.baseURL as string
      test.skip(previewOnly(baseURL), 'route bundle measurement requires the built preview')
      skipLowMemory()
      test.setTimeout(120_000)
      const origin = new URL(baseURL).origin
      const route = routes.find((item) => item.path === routePath)!
      const context = await newColdContext(browser, baseURL)
      try {
        const page = await context.newPage()
        const { requests } = trackJs(page, origin)
        await page.goto(`${route.path}?lang=en`, { waitUntil: 'domcontentloaded' })
        const staticFiles = routePageClosure(route).filter((file) => file.startsWith('assets/'))
        const dynamicFiles = dynamicClosure(route.key).filter((file) => file.startsWith('assets/'))
        await waitForRoute(page, requests, staticFiles, route.ownFile)
        const beforeClick = new Set(requests)

        await page.getByTestId('imagefit-automation-open').click()
        await expect(page.getByTestId('imagefit-api-dialog')).toBeVisible()
        await page.waitForTimeout(150)
        for (const file of requests) {
          expect(
            staticFiles.includes(file) || dynamicFiles.includes(file),
            `${route.path} loaded unexpected JS ${file}`,
          ).toBe(true)
        }
        // The dialog is an on-demand chunk owned by the image-fit family; opening
        // it may fetch only that dynamic closure chunk, never another tool's chunk.
        expect([...requests].filter((file) => !beforeClick.has(file)).every((file) => dynamicFiles.includes(file))).toBe(true)
      } finally {
        await context.close()
      }
    })
  }

  for (const [label, viewport] of [
    ['desktop', { width: 1280, height: 800 }],
    ['mobile', { width: 390, height: 844 }],
  ] as const) {
    for (const routePath of ['/', '/tools']) {
      test(`${label} ${routePath} stays tool-free with a pinned header and no horizontal overflow`, async ({ browser }, testInfo) => {
        const baseURL = testInfo.project.use.baseURL as string
        test.skip(previewOnly(baseURL), 'route bundle measurement requires the built preview')
        skipLowMemory()
        test.setTimeout(120_000)
        const origin = new URL(baseURL).origin
        const sitePublic = Object.entries(MANIFEST).find(
          ([, value]) => value.file?.startsWith('assets/site-public-') && value.file.endsWith('.js'),
        )
        const context = await newColdContext(browser, baseURL, viewport)
        try {
          const page = await context.newPage()
          const { requests } = trackJs(page, origin)
          await page.goto(`${routePath}?lang=en`, { waitUntil: 'domcontentloaded' })
          const expected = new Set(indexClosure)
          if (routePath === '/tools') {
            expect(sitePublic, 'site-public chunk').toBeTruthy()
            for (const file of closure(sitePublic![0])) expected.add(file)
          }
          await expect
            .poll(
              () =>
                [...expected]
                  .filter((file) => file.startsWith('assets/'))
                  .every((file) => requests.has(file)),
              { timeout: 20_000 },
            )
            .toBe(true)
          await expect(page.locator('header.v-app-bar')).toBeVisible()
          await page.waitForTimeout(150)
          for (const requested of requests) {
            expect(routeEntryFiles.has(requested), `${label} ${routePath} loaded tool ${requested}`).toBe(false)
            expect(expected.has(requested), `${label} ${routePath} loaded unexpected JS ${requested}`).toBe(true)
          }

          if (routePath === '/') {
            await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
          } else {
            await expect(page.locator('.glass-card').first()).toBeVisible()
            expect(await page.locator('.glass-card').count()).toBeGreaterThanOrEqual(30)
          }

          const layout = await page.evaluate(() => {
            const header = document.querySelector('header.v-app-bar') as HTMLElement | null
            if (!header) return null
            const style = getComputedStyle(header)
            const rect = header.getBoundingClientRect()
            return {
              position: style.position,
              x: rect.left,
              y: rect.top,
              width: rect.width,
              innerWidth: window.innerWidth,
              scrollWidth: document.documentElement.scrollWidth,
            }
          })
          expect(layout).not.toBeNull()
          expect(layout!.position).toBe('fixed')
          expect(Math.abs(layout!.x)).toBeLessThanOrEqual(1)
          expect(Math.abs(layout!.y)).toBeLessThanOrEqual(1)
          expect(Math.abs(layout!.width - layout!.innerWidth)).toBeLessThanOrEqual(1)
          expect(layout!.scrollWidth).toBeLessThanOrEqual(layout!.innerWidth + 1)
          if (label === 'mobile') {
            await expect(page.getByTestId('mobile-menu-open')).toBeVisible()
          }
        } finally {
          await context.close()
        }
      })
    }
  }

  test('stale deployment hash recovers with exactly one reload to the new build (real HTTP)', async ({ browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL as string
    test.skip(previewOnly(baseURL), 'chunk version replay is verified against the built preview')
    skipLowMemory()
    test.setTimeout(120_000)
    const route = routes.find((item) => item.path === '/tools/add-border')!
    const server = startRolloverServer()
    const origin = await server.start()
    const context = await newColdContext(browser, origin)
    try {
      server.reset('different-hash')
      const page = await context.newPage()
      // allow-silent: the deliberate stale-hash MIME failure triggers the one-shot recovery reload, so goto may reject.
      await page.goto(`${origin}${route.path}?lang=en`, { waitUntil: 'domcontentloaded' }).catch(() => undefined)
      await expect
        .poll(
          async () => {
            try {
              return await page.evaluate(
                () => Boolean((window as unknown as { memejpgAddBorder?: { v1?: unknown } }).memejpgAddBorder?.v1),
              )
            } catch {
              return false
            }
          },
          { timeout: 30_000 },
        )
        .toBe(true)
      expect(server.documents, 'old document fails then exactly one recovered document').toBe(2)
      const oldFailure = server.requests.find(
        (request) => request.path === `/${server.oldTargetPath}` && request.contentType === 'text/html',
      )
      const newSuccess = server.requests.find(
        (request) =>
          request.path === `/${server.targetPath}` &&
          request.contentType === 'application/javascript' &&
          request.documents >= 2,
      )
      expect(oldFailure, 'old hash must really return 200 HTML').toBeDefined()
      expect(newSuccess, 'new hash must really return 200 JavaScript').toBeDefined()
      await expect(page.getByTestId('border-file-input')).toBeAttached()
      expect(await page.evaluate(() => window.memejpgAddBorder!.v1.capabilities())).toMatchObject({ ok: true })
      await expect
        .poll(() => page.evaluate(() => sessionStorage.getItem('memejpg-chunk-reload')))
        .toBe('1')
      await expect(page.getByTestId('route-load-error')).toHaveCount(0)
      await page.waitForTimeout(400)
      expect(server.documents, 'recovery must not loop').toBe(2)
    } finally {
      await context.close()
      await server.close()
    }
  })

  test('SPA navigation to a stale hash recovers the requested target fullPath on the new build (real HTTP)', async ({
    browser,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL as string
    test.skip(previewOnly(baseURL), 'chunk version replay is verified against the built preview')
    skipLowMemory()
    test.setTimeout(120_000)
    const server = startRolloverServer()
    const origin = await server.start()
    const context = await newColdContext(browser, origin)
    try {
      server.reset('different-hash')
      const page = await context.newPage()
      await page.goto(`${origin}/tools?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.glass-card').first()).toBeVisible()
      await page.locator('a[href="/tools/add-border"]').first().click()
      await expect
        .poll(
          async () => {
            try {
              return await page.evaluate(
                () => Boolean((window as unknown as { memejpgAddBorder?: { v1?: unknown } }).memejpgAddBorder?.v1),
              )
            } catch {
              return false
            }
          },
          { timeout: 30_000 },
        )
        .toBe(true)
      expect(new URL(page.url()).pathname).toBe('/tools/add-border')
      expect(server.documents, 'SPA recovery must perform one document navigation to the requested target').toBe(2)
      expect(
        server.requests.find(
          (request) => request.path === `/${server.oldTargetPath}` && request.contentType === 'text/html',
        ),
        'old hash must really fail with HTML',
      ).toBeDefined()
      expect(
        server.requests.find(
          (request) =>
            request.path === `/${server.targetPath}` &&
            request.contentType === 'application/javascript' &&
            request.documents >= 2,
        ),
        'new hash must really return JavaScript after recovery',
      ).toBeDefined()
      await expect(page.getByTestId('border-file-input')).toBeAttached()
      await expect
        .poll(() => page.evaluate(() => sessionStorage.getItem('memejpg-chunk-reload')))
        .toBe('1')
      await expect(page.getByTestId('route-load-error')).toHaveCount(0)
      await page.waitForTimeout(400)
      expect(server.documents, 'SPA recovery must not loop').toBe(2)
    } finally {
      await context.close()
      await server.close()
    }
  })

  test('the same broken hash after recovery does not loop and shows localized error + retry in all eight languages (real HTTP)', async ({
    browser,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL as string
    test.skip(previewOnly(baseURL), 'chunk version replay is verified against the built preview')
    skipLowMemory()
    test.setTimeout(180_000)
    const server = startRolloverServer()
    const origin = await server.start()
    try {
      for (const locale of FIT_LOCALES) {
        server.reset('same-hash-broken')
        const context = await newColdContext(browser, origin)
        try {
          const page = await context.newPage()
          // allow-silent: the deliberately broken same-hash response triggers one recovery reload, so goto may reject.
          await page.goto(`${origin}/tools/add-border?lang=${locale}`, { waitUntil: 'domcontentloaded' }).catch(
            () => undefined,
          )
          const error = page.getByTestId('route-load-error')
          await expect(error).toBeVisible({ timeout: 15_000 })
          const tree = expandFitCatalog(SITE_CATALOG, locale as FitLocale)
          await expect(error).toContainText(lookupSiteMessage(tree, 'routeLoadErrorTitle'))
          await expect(error).toContainText(lookupSiteMessage(tree, 'routeLoadErrorBody'))
          await expect(page.getByTestId('route-load-retry')).toContainText(lookupSiteMessage(tree, 'download.retry'))
          await expect
            .poll(() => page.evaluate(() => sessionStorage.getItem('memejpg-chunk-reload')))
            .toBe('1')
          expect(server.documents, `${locale}: one failed document + one recovery document`).toBe(2)
          expect(
            server.requests.some(
              (request) => request.path === `/${server.targetPath}` && request.contentType === 'text/html',
            ),
            `${locale}: broken same-hash response must be real`,
          ).toBe(true)
          await page.waitForTimeout(250)
          expect(server.documents, `${locale}: error state must not loop`).toBe(2)
          if (locale === 'en') {
            await page.getByTestId('route-load-retry').click()
            await expect
              .poll(() => server.documents, { timeout: 15_000 })
              .toBe(3)
            await expect(error).toBeVisible()
            await expect(page.getByTestId('route-load-error')).toContainText('Page failed to load')
            await expect
              .poll(() => page.evaluate(() => sessionStorage.getItem('memejpg-chunk-reload')))
              .toBe('1')
            await page.waitForTimeout(300)
            expect(server.documents, 'manual retry with still-broken chunk must not auto-loop').toBe(3)
          }
        } finally {
          await context.close()
        }
      }
    } finally {
      await server.close()
    }
  })
})
