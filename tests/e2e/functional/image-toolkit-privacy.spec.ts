import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { expect, test, type BrowserContext, type Page } from '../helpers/base-test'
import { getMemoryPreconditionReason } from '../helpers/system-memory'

/**
 * B1/B2/B3/B4/B5/B6/B7/B8/B9/B10/B11/B12/B13/B14/B15/B16/B17/B18/B19/B20/B21/B22/B23/B24/B25/B26/B27/B28/B29/B30/B31/B32/B33/B34/B35/B36/B37 privacy acceptance: phase-separated request audit for the in-site image
 * toolkit tools. Uses the shared base fixture without third-party route blocking so
 * the audit observes the real site requests, including analytics/fonts and the
 * Cloudflare Web Analytics beacon injected into HTML by Pages (capture-safety and
 * memory preflight remain active).
 *
 * Navigation-phase third-party hosts are compared against a control visit to the
 * home page and the existing collage tool; they are never hard-coded as allowed.
 * Everything after the explicit navigation -> processing marker (import -> process
 * -> download) must have no third-party requests, no writes/beacons and no synthetic
 * file name, metadata marker or image bytes in any URL, header or body.
 */

const SETTLE_MS = 4_000
const AFTER_DOWNLOAD_MS = 1_200

interface CapturedRequest {
  phase: string
  url: string
  method: string
  resourceType: string
  headers: string
  body: Buffer
}

interface CapturedFrame {
  phase: string
  direction: 'sent' | 'received'
  bytes: Buffer
}

function toBuffer(payload: string | Buffer): Buffer {
  return Buffer.isBuffer(payload) ? payload : Buffer.from(payload)
}

function createAudit(context: BrowserContext, page: Page) {
  const requests: CapturedRequest[] = []
  const frames: CapturedFrame[] = []
  let phase = 'setup'
  const onRequest = (request: import('@playwright/test').Request) => {
    requests.push({
      phase,
      url: request.url(),
      method: request.method(),
      resourceType: request.resourceType(),
      headers: JSON.stringify(request.headers()),
      body: request.postDataBuffer() ?? Buffer.alloc(0),
    })
  }
  context.on('request', onRequest)
  page.on('websocket', (socket) => {
    socket.on('framesent', (event) => frames.push({ phase, direction: 'sent', bytes: toBuffer(event.payload) }))
    socket.on('framereceived', (event) => frames.push({ phase, direction: 'received', bytes: toBuffer(event.payload) }))
  })
  return {
    requests,
    frames,
    setPhase(next: string) {
      phase = next
    },
    inPhase(prefix: string): CapturedRequest[] {
      return requests.filter((entry) => entry.phase.startsWith(prefix))
    },
    framesInPhase(prefix: string): CapturedFrame[] {
      return frames.filter((entry) => entry.phase.startsWith(prefix))
    },
  }
}

function isNetworkRequest(entry: CapturedRequest): boolean {
  return /^(https?:|wss?:)/i.test(entry.url)
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}

function thirdPartyHosts(entries: CapturedRequest[], originHost: string): string[] {
  return [
    ...new Set(
      entries
        .filter(isNetworkRequest)
        .map((entry) => hostOf(entry.url))
        .filter((host) => host !== '' && host !== originHost),
    ),
  ].sort()
}

function leakHits(entries: CapturedRequest[], frames: CapturedFrame[], markers: string[], sources: Buffer[]): string[] {
  const needles: string[] = markers.map((marker) => marker.toLowerCase())
  const sourceChecks = sources.map((source) => ({
    raw: source.subarray(0, 48),
    hex: source.subarray(0, 24).toString('hex').toLowerCase(),
    base64: source.subarray(0, 36).toString('base64').slice(0, 32),
  }))
  const hits: string[] = []
  for (const entry of entries) {
    const url = entry.url.toLowerCase()
    const headers = entry.headers.toLowerCase()
    const bodyText = entry.body.toString('utf8').toLowerCase()
    const bodyHex = entry.body.toString('hex').toLowerCase()
    for (const needle of needles) {
      if (url.includes(needle)) hits.push(`url:${needle}`)
      if (headers.includes(needle)) hits.push(`header:${needle}`)
      if (bodyText.includes(needle)) hits.push(`body:${needle}`)
    }
    for (const check of sourceChecks) {
      if (check.raw.length > 0 && entry.body.includes(check.raw)) hits.push('body:raw-image-prefix')
      if (bodyText.includes(check.base64.toLowerCase())) hits.push('body:base64-image-prefix')
      if (bodyHex.includes(check.hex)) hits.push('body:hex-image-prefix')
      if (url.includes(check.base64.toLowerCase()) || url.includes(check.hex)) hits.push('url:image-encoded-prefix')
    }
    if (
      entry.phase.includes(':process') &&
      isNetworkRequest(entry) &&
      entry.body.length > 0 &&
      /beacon|collect|analytics|telemetry/i.test(`${entry.url} ${headers}`)
    ) {
      hits.push(`telemetry-body:${hostOf(entry.url)}${new URL(entry.url).pathname}`)
    }
  }
  for (const frame of frames) {
    const text = frame.bytes.toString('utf8').toLowerCase()
    for (const needle of needles) {
      if (text.includes(needle)) hits.push(`ws:${needle}`)
    }
    for (const check of sourceChecks) {
      if (frame.bytes.includes(check.raw)) hits.push('ws:raw-image-prefix')
    }
  }
  return [...new Set(hits)]
}

function u32be(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
}
function u16le(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff]
}
function u32le(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff]
}
function asciiZ(value: string): number[] {
  return [...Array.from(value).map((char) => char.charCodeAt(0)), 0]
}

/** Builds EXIF with distinctive Make/Model/Description/Artist + GPS + orientation 6. */
function buildMarkedExifTiff(nonce: string): { tiff: Buffer; markers: string[] } {
  const make = `PRIVCAM${nonce}`
  const model = `PRIVMODEL${nonce}`
  const description = `PRIVDESC${nonce}`
  const artist = `PRIVARTIST${nonce}`
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const setU32 = (at: number, value: number) => {
    bytes[at] = value & 0xff
    bytes[at + 1] = (value >>> 8) & 0xff
    bytes[at + 2] = (value >>> 16) & 0xff
    bytes[at + 3] = (value >>> 24) & 0xff
  }
  const pad = () => {
    if (bytes.length % 2) bytes.push(0)
  }
  const entries = 6 // Make, Model, Description, Artist, Orientation, GPS
  bytes.push(...u16le(entries))
  const putAsciiEntry = (tag: number, value: string) => {
    bytes.push(...u16le(tag), ...u16le(2), ...u32le(value.length + 1))
    const patch = bytes.length
    bytes.push(...u32le(0))
    return patch
  }
  const makePatch = putAsciiEntry(0x010f, make)
  const modelPatch = putAsciiEntry(0x0110, model)
  const descPatch = putAsciiEntry(0x010e, description)
  const artistPatch = putAsciiEntry(0x013b, artist)
  bytes.push(...u16le(0x0112), ...u16le(3), ...u32le(1), ...u16le(6), ...u16le(0))
  bytes.push(...u16le(0x8825), ...u16le(4), ...u32le(1))
  const gpsPatch = bytes.length
  bytes.push(...u32le(0))
  bytes.push(...u32le(0))
  pad()
  setU32(makePatch, bytes.length); bytes.push(...asciiZ(make)); pad()
  setU32(modelPatch, bytes.length); bytes.push(...asciiZ(model)); pad()
  setU32(descPatch, bytes.length); bytes.push(...asciiZ(description)); pad()
  setU32(artistPatch, bytes.length); bytes.push(...asciiZ(artist)); pad()
  setU32(gpsPatch, bytes.length)
  bytes.push(...u16le(4))
  bytes.push(...u16le(0x0001), ...u16le(2), ...u32le(2), 78, 0, 0, 0) // N
  bytes.push(...u16le(0x0002), ...u16le(5), ...u32le(3))
  const latPatch = bytes.length
  bytes.push(...u32le(0))
  bytes.push(...u16le(0x0003), ...u16le(2), ...u32le(2), 69, 0, 0, 0) // E
  bytes.push(...u16le(0x0004), ...u16le(5), ...u32le(3))
  const lonPatch = bytes.length
  bytes.push(...u32le(0))
  bytes.push(...u32le(0))
  pad()
  setU32(latPatch, bytes.length)
  for (const [n, d] of [[12, 1], [20, 1], [44441, 1000]]) {
    bytes.push(...u32le(n), ...u32le(d))
  }
  setU32(lonPatch, bytes.length)
  for (const [n, d] of [[98, 1], [45, 1], [55000, 1000]]) {
    bytes.push(...u32le(n), ...u32le(d))
  }
  pad()
  return {
    tiff: Buffer.from(bytes),
    markers: [make, model, description, artist, '12.345678', '98.76527'],
  }
}

function jpegSegment(marker: number, payload: Buffer): Buffer {
  const head = Buffer.alloc(4)
  head[0] = 0xff
  head[1] = marker
  head.writeUInt16BE(payload.length + 2, 2)
  return Buffer.concat([head, payload])
}

function injectMarkedMetadata(jpeg: Buffer, tiff: Buffer, xmp: string, comment: string): Buffer {
  const app1Exif = jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]))
  const app1Xmp = jpegSegment(0xe1, Buffer.from(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>${xmp}</x:xmpmeta>`, 'utf8'))
  const com = jpegSegment(0xfe, Buffer.from(comment, 'utf8'))
  return Buffer.concat([jpeg.subarray(0, 2), app1Exif, app1Xmp, com, jpeg.subarray(2)])
}

async function canvasPng(page: Page, width: number, height: number, kind: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, kind }: { width: number; height: number; kind: string }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      if (kind === 'transparent-border') {
        ctx.clearRect(0, 0, width, height)
        ctx.fillStyle = '#e53935'
        ctx.fillRect(15, 10, 70, 45)
      } else if (kind === 'document') {
        ctx.fillStyle = '#f5f5f5'
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = '#202020'
        ctx.fillRect(4, 3, width - 8, height - 6)
      } else if (kind === 'mask-white') {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
      } else if (kind === 'black') {
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, width, height)
      } else if (kind === 'changed') {
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(5, 5, 10, 4)
      }
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height, kind },
  )
  return Buffer.from(base64, 'base64')
}

async function canvasMarkedJpeg(page: Page, tiff: Buffer, xmp: string, comment: string): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 2
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ff0000'
    ctx.fillRect(0, 0, 2, 2)
    ctx.fillStyle = '#0000ff'
    ctx.fillRect(2, 0, 2, 2)
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/jpeg', 0.98))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let text = ''
    for (const byte of bytes) text += String.fromCharCode(byte)
    return btoa(text)
  })
  return injectMarkedMetadata(Buffer.from(base64, 'base64'), tiff, xmp, comment)
}

async function waitForToolApi(page: Page, apiName: string): Promise<void> {
  await page.waitForFunction(
    (name) => {
      const holder = (window as unknown as Record<string, { v1?: unknown } | undefined>)[name]
      return Boolean(holder?.v1)
    },
    apiName,
    { timeout: 20_000 },
  )
}

async function waitForJob(page: Page, apiName: string, jobId: string): Promise<void> {
  await expect
    .poll(
      async () =>
        page.evaluate(
          ({ api, id }) => {
            const apiValue = (window as unknown as Record<string, { v1: { getJob(input: { jobId: string }): { ok: boolean; value?: { status: string } } } }>)[api].v1
            const job = apiValue.getJob({ jobId: id })
            return job.ok ? job.value?.status : 'missing'
          },
          { api: apiName, id: jobId },
        ),
      { timeout: 30_000 },
    )
    .toBe('succeeded')
}


/**
 * Existing GA4 enhanced measurement sends a `scroll` event once per page view when
 * 90% depth is reached. Clicking a download button lower on the page would make
 * Playwright scroll for the first time during the "processing" phase and misattribute
 * that page-navigation telemetry to file processing. Perform the viewport scroll and
 * let any resulting site request finish while still in the navigation phase; nothing
 * is blocked or removed from the audit log.
 */
async function settlePageInteractions(page: Page): Promise<void> {
  // Wait for delayed first-party analytics pageview/scroll beacons to finish while
  // still in the navigation phase (production Pages injects GA via GTM asynchronously).
  // allow-silent: a networkidle timeout is expected when analytics keeps a connection open; scroll flush follows.
  await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => undefined)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(1_500)
  await page.evaluate(() => window.scrollTo(0, 0))
  // Fonts are navigation assets; make sure any late Google Fonts fetch is attributed
  // to the navigation phase rather than to the first file interaction.
  await page.evaluate(() => document.fonts.ready)
  // allow-silent: same bounded quiet-window timeout; process-phase zero-request assertions still run.
  await page.waitForLoadState('networkidle', { timeout: 2000 }).catch(() => undefined)
  await page.waitForTimeout(500)
}

/** EXIF DateTimeOriginal + orientation 1 for the date-stamp privacy fixture. */
function buildDateExifTiff(): Buffer {
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const setU32 = (at: number, value: number) => {
    bytes[at] = value & 0xff
    bytes[at + 1] = (value >>> 8) & 0xff
    bytes[at + 2] = (value >>> 16) & 0xff
    bytes[at + 3] = (value >>> 24) & 0xff
  }
  const pad = () => {
    if (bytes.length % 2) bytes.push(0)
  }
  bytes.push(...u16le(2))
  bytes.push(...u16le(0x0112), ...u16le(3), ...u32le(1), ...u16le(1), ...u16le(0))
  bytes.push(...u16le(0x8769), ...u16le(4), ...u32le(1))
  const exifPatch = bytes.length
  bytes.push(...u32le(0))
  bytes.push(...u32le(0))
  pad()
  setU32(exifPatch, bytes.length)
  bytes.push(...u16le(1))
  bytes.push(...u16le(0x9003), ...u16le(2), ...u32le(20))
  const datePatch = bytes.length
  bytes.push(...u32le(0))
  bytes.push(...u32le(0))
  pad()
  setU32(datePatch, bytes.length)
  bytes.push(...asciiZ('2026:12:26 10:00:00'))
  pad()
  return Buffer.from(bytes)
}

async function canvasDateJpeg(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 100
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#336699'
    ctx.fillRect(0, 0, 160, 100)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(10, 10, 40, 30)
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/jpeg', 0.92))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let text = ''
    for (const byte of bytes) text += String.fromCharCode(byte)
    return btoa(text)
  })
  const jpeg = Buffer.from(base64, 'base64')
  const exif = jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'binary'), buildDateExifTiff()]))
  return Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)])
}

async function clickDownload(page: Page, testId: string): Promise<string> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  const path = await download.path()
  expect(readFileSync(path).length).toBeGreaterThan(0)
  return download.suggestedFilename()
}


/**
 * The 90-tool audit is split into two tests (39 + 51 tools) so each Chromium/Firefox/
 * WebKit test stays inside the 600 s ceiling. Each test owns one browser context/page
 * and runs its tools serially with its own control-page baseline, wait windows,
 * process/download assertions and full-segment leak scan. Segment 2 additionally
 * performs the combined cross-segment leak scan and enforces exact 39 + 51 = 90
 * coverage.
 * The built-in page/context fixtures preserve each Playwright project's baseURL and
 * headless browser settings. Automatic tracing/screenshots/video are disabled globally
 * (@see playwright.config.ts) so this long serial audit creates no capture artifacts.
 */

const SEGMENT_ONE_TOOLS = [
  'exif-cleaner',
  'trim-image-borders',
  'image-diff',
  'image-size-report',
  'nine-grid-slice',
  'colorblind-sim',
  'region-mosaic',
  'palette-css',
  'blurhash',
  'icc-viewer',
  'color-replace',
  'animation-frames',
  'extract-thumbnail',
  'histogram-view',
  'watermark',
  'metadata-compare',
  'unsharp-mask',
  'chroma-key',
  'exif-rename',
  'long-image-slice',
  'rgb-split',
  'magic-format-detect',
  'flatten-background',
  'pixel-nearest',
  'circle-crop',
  'threshold',
  'color-picker-contrast',
  'exif-copyright',
  'batch-flip',
  'normal-map',
  'add-border',
  'duotone',
  'alpha-extract',
  'color-correct',
  'pwa-icons',
  'blank-detect',
  'blend-modes',
  'sprite-split',
  'blur-detect',
] as const

const SEGMENT_TWO_TOOLS = [
  'sprite-pack',
  'exposure-detect',
  'scale-measure',
  'percent-crop',
  'channel-merge',
  'rotate-expand',
  'mask-coverage',
  'median-denoise',
  'alpha-mask',
  'histogram-equalize',
  'emboss',
  'connected-components',
  'dither',
  'clahe',
  'sha256-dedupe',
  'warp-polar',
  'cmyk-separation',
  'damaged-detect',
  'levels',
  'defringe',
  'template-match',
  'edge-detect',
  'alpha-shadow',
  'ssim',
  'perspective-straighten',
  'mask-composite',
  'phash-group',
  'responsive-pack',
  'deskew',
  'posterize',
  'multipage-tiff',
  'oil-paint',
  'reflection',
  'images-to-pdf',
  'alpha-feather',
  'adaptive-threshold',
  'tiff-split',
  'motion-blur',
  'sketch',
  'png-palette-quantize',
  'frames-to-gif',
  'pixel-grid',
  'png-lossless-optimize',
  'blur-background',
  'gaussian-blur',
  'gif-edit',
  'vector-trace',
  'thumbhash',
  'svg-rasterize',
  'svg-optimize',
  'date-stamp',
] as const

const ALL_TOOLS = [...SEGMENT_ONE_TOOLS, ...SEGMENT_TWO_TOOLS] as const

interface ProcessingSummaryEntry { tool: string; requests: number; thirdParty: string[]; writes: number }

interface PrivacySegmentContext {
  page: Page
  audit: ReturnType<typeof createAudit>
  nonce: string
  allMarkers: string[]
  allSources: Buffer[]
  processingSummary: ProcessingSummaryEntry[]
  verifyToolPhase: (tool: string, navPhase: string, processPhase: string) => Promise<void>
}

interface CompletedPrivacySegment {
  requests: CapturedRequest[]
  frames: CapturedFrame[]
  markers: string[]
  sources: Buffer[]
  tools: string[]
}

const completedSegments = new Map<string, CompletedPrivacySegment>()

async function runPrivacySegment(
  page: Page,
  context: BrowserContext,
  segmentLabel: string,
  expectedTools: readonly string[],
  runTools: (ctx: PrivacySegmentContext) => Promise<void>,
): Promise<void> {
  const audit = createAudit(context, page)
  const nonce = randomBytes(4).toString('hex')

  // 1. Control visits: observe the existing site navigation requests without any file input.
  const controlHosts = new Map<string, string[]>()
  for (const [label, path] of [['home', '/'], ['collage', '/tools/batch-image-collage']]) {
    audit.setPhase(`control:${label}`)
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(SETTLE_MS)
    await settlePageInteractions(page)
    const originHost = hostOf(page.url())
    controlHosts.set(label, thirdPartyHosts(audit.inPhase(`control:${label}`), originHost))
  }
  const baselineHosts = new Set([...controlHosts.values()].flat())
  console.log(`[privacy] ${segmentLabel} control navigation third-party hosts: ${[...baselineHosts].sort().join(', ') || '(none)'}`)

  const allMarkers: string[] = []
  const allSources: Buffer[] = []
  const processingSummary: ProcessingSummaryEntry[] = []
  const processedTools: string[] = []

  const verifyToolPhase = async (tool: string, navPhase: string, processPhase: string) => {
    const originHost = hostOf(page.url())
    const navRequests = audit.inPhase(navPhase)
    const navHosts = thirdPartyHosts(navRequests, originHost)
    const newNavHosts = navHosts.filter((host) => !baselineHosts.has(host))
    expect(newNavHosts, `${tool}: third-party hosts during navigation not already present on control pages`).toEqual([])

    const processRequests = audit.inPhase(processPhase)
    const processNetwork = processRequests.filter(isNetworkRequest)
    const thirdParty = thirdPartyHosts(processRequests, originHost)
    const writes = processNetwork.filter((entry) => entry.method !== 'GET')
    // Diagnose unexpected network activity before the hard failure. Never log payloads.
    if (thirdParty.length || writes.length) {
      const suspicious = processNetwork.filter((entry) => entry.method !== 'GET' || hostOf(entry.url) !== originHost)
      const markerHits = leakHits(suspicious, audit.framesInPhase(processPhase), allMarkers, allSources).length
      const observed = suspicious.map(({ url, method, resourceType, body }) => {
        const parsed = new URL(url)
        const event = parsed.searchParams.get('en') ?? new URLSearchParams(body.toString('utf8', 0, 2048)).get('en')
        return { method, resourceType, pageView: event === 'page_view', collect: parsed.pathname === '/g/collect' }
      })
      console.log('[privacy] unexpected network activity', JSON.stringify({ tool, markerHits, observed }))
    }
    expect(thirdParty, `${tool}: third-party requests during import→process→download`).toEqual([])
    expect(writes, `${tool}: non-GET requests during import→process→download`).toEqual([])
    expect(audit.framesInPhase(processPhase), `${tool}: websocket frames during import→process→download`).toEqual([])
    processingSummary.push({
      tool,
      requests: processNetwork.length,
      thirdParty,
      writes: writes.length,
    })
    processedTools.push(tool)
  }

  await runTools({ page, audit, nonce, allMarkers, allSources, processingSummary, verifyToolPhase })

  // Coverage must reach every tool in this segment (no early-return false pass).
  expect(processedTools, `${segmentLabel}: processed tools must match the expected segment coverage`).toEqual([...expectedTools])
  expect(processedTools, `${segmentLabel}: exact segment tool count`).toHaveLength(expectedTools.length)
  expect(expectedTools, `${segmentLabel}: segment size`).toHaveLength(segmentLabel === 'segment-1' ? 39 : 51)
  expect(new Set(processedTools).size, `${segmentLabel}: no duplicate tools`).toBe(expectedTools.length)
  expect(processingSummary, `${segmentLabel}: every tool has a processing summary`).toHaveLength(expectedTools.length)

  const markers = allMarkers.filter((value) => value.length >= 4).map((value) => value.toLowerCase())
  const leaks = leakHits(audit.requests, audit.frames, markers, allSources)
  expect(leaks, `${segmentLabel}: image content, file name or metadata leaked in a request`).toEqual([])
  completedSegments.set(segmentLabel, {
    requests: audit.requests,
    frames: audit.frames,
    markers,
    sources: allSources,
    tools: processedTools,
  })
  console.log(`[privacy] ${segmentLabel} processing phases: ${JSON.stringify(processingSummary)}; total requests observed=${audit.requests.length}; leaks=${leaks.length}`)
}

function verifyCrossSegmentAudit(): void {
  const segmentOne = completedSegments.get('segment-1')
  const segmentTwo = completedSegments.get('segment-2')
  expect(segmentOne, 'segment-1 must complete before the cross-segment scan').toBeDefined()
  expect(segmentTwo, 'segment-2 must complete before the cross-segment scan').toBeDefined()
  if (!segmentOne || !segmentTwo) throw new Error('cross-segment privacy audit is incomplete')
  expect(completedSegments.size, 'exactly two privacy segments').toBe(2)
  const tools = [...segmentOne.tools, ...segmentTwo.tools]
  expect(tools, 'cross-segment tools must cover all 90 in order').toEqual([...ALL_TOOLS])
  expect(tools, 'cross-segment total tool count').toHaveLength(90)
  expect(new Set(tools).size, 'cross-segment unique tools').toBe(90)
  const requests = [...segmentOne.requests, ...segmentTwo.requests]
  const frames = [...segmentOne.frames, ...segmentTwo.frames]
  const markers = [...segmentOne.markers, ...segmentTwo.markers]
  const sources = [...segmentOne.sources, ...segmentTwo.sources]
  const leaks = leakHits(requests, frames, markers, sources)
  expect(leaks, 'cross-segment image content, file name or metadata leaked in a request').toEqual([])
  console.log(`[privacy] cross-segment audit tools=${tools.length}; segments=2; requests=${requests.length}; leaks=${leaks.length}`)
}

async function runSegmentOneTools(ctx: PrivacySegmentContext): Promise<void> {
  const { page, audit, nonce, allMarkers, allSources, verifyToolPhase } = ctx
  void ctx.processingSummary
  // 2. EXIF cleaner
  audit.setPhase('exif:nav')
  await page.goto('/tools/exif-cleaner?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgExifCleaner')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const exifMarker = buildMarkedExifTiff(nonce)
  const exifXmp = `PRIVXMP${nonce}`
  const exifComment = `PRIVCOM${nonce}`
  const exifFile = `secret-exif-${nonce}.jpg`
  const exifJpeg = await canvasMarkedJpeg(page, exifMarker.tiff, exifXmp, exifComment)
  allMarkers.push(exifFile, ...exifMarker.markers, exifXmp, exifComment, nonce)
  allSources.push(exifJpeg)
  audit.setPhase('exif:process')
  await page.getByTestId('exif-file-input').setInputFiles({ name: exifFile, mimeType: 'image/jpeg', buffer: exifJpeg })
  await page.evaluate(() =>
    (window as unknown as { memejpgExifCleaner: { v1: { configure(input: unknown): unknown } } }).memejpgExifCleaner.v1.configure({
      mode: 'all',
      fixOrientation: true,
      keepColorProfile: false,
    }),
  )
  const exifStarted = await page.evaluate(() =>
    (window as unknown as { memejpgExifCleaner: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgExifCleaner.v1.process(),
  )
  expect(exifStarted.ok).toBe(true)
  expect(exifStarted.ok, 'exifStarted process started').toBe(true)
  if (!exifStarted.ok || !exifStarted.value) throw new Error('exifStarted process did not return a job')
  await waitForJob(page, 'memejpgExifCleaner', exifStarted.value.jobId)
  await clickDownload(page, 'exif-download-0')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('exif-cleaner', 'exif:nav', 'exif:process')

  // 3. Trim borders
  audit.setPhase('trim:nav')
  await page.goto('/tools/trim-image-borders?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgBorderTrimmer')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const trimFile = `secret-trim-${nonce}.png`
  const trimPng = await canvasPng(page, 120, 80, 'transparent-border')
  allMarkers.push(trimFile, nonce)
  allSources.push(trimPng)
  audit.setPhase('trim:process')
  await page.getByTestId('trim-file-input').setInputFiles({ name: trimFile, mimeType: 'image/png', buffer: trimPng })
  const trimStarted = await page.evaluate(() =>
    (window as unknown as { memejpgBorderTrimmer: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgBorderTrimmer.v1.process(),
  )
  expect(trimStarted.ok).toBe(true)
  expect(trimStarted.ok, 'trimStarted process started').toBe(true)
  if (!trimStarted.ok || !trimStarted.value) throw new Error('trimStarted process did not return a job')
  await waitForJob(page, 'memejpgBorderTrimmer', trimStarted.value.jobId)
  await clickDownload(page, 'trim-download-0')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('trim-image-borders', 'trim:nav', 'trim:process')

  // 4. Image diff
  audit.setPhase('diff:nav')
  await page.goto('/tools/image-diff?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgImageDiff')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const diffAFile = `secret-diff-a-${nonce}.png`
  const diffBFile = `secret-diff-b-${nonce}.png`
  const diffA = await canvasPng(page, 40, 30, 'black')
  const diffB = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(diffAFile, diffBFile, nonce)
  allSources.push(diffA, diffB)
  audit.setPhase('diff:process')
  await page.getByTestId('diff-file-a').setInputFiles({ name: diffAFile, mimeType: 'image/png', buffer: diffA })
  await page.getByTestId('diff-file-b').setInputFiles({ name: diffBFile, mimeType: 'image/png', buffer: diffB })
  const diffStarted = await page.evaluate(() =>
    (window as unknown as { memejpgImageDiff: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgImageDiff.v1.process(),
  )
  expect(diffStarted.ok).toBe(true)
  expect(diffStarted.ok, 'diffStarted process started').toBe(true)
  if (!diffStarted.ok || !diffStarted.value) throw new Error('diffStarted process did not return a job')
  await waitForJob(page, 'memejpgImageDiff', diffStarted.value.jobId)
  await clickDownload(page, 'diff-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('image-diff', 'diff:nav', 'diff:process')

  // 5. B2 image size report
  audit.setPhase('size:nav')
  await page.goto('/tools/image-size-report?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgImageSizeReport')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const sizeFile = `secret-size-${nonce}.png`
  const sizePng = await canvasPng(page, 120, 80, 'transparent-border')
  allMarkers.push(sizeFile, nonce)
  allSources.push(sizePng)
  audit.setPhase('size:process')
  await page.getByTestId('size-file-input').setInputFiles({ name: sizeFile, mimeType: 'image/png', buffer: sizePng })
  const sizeStarted = await page.evaluate(() =>
    (window as unknown as { memejpgImageSizeReport: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgImageSizeReport.v1.process(),
  )
  expect(sizeStarted.ok).toBe(true)
  expect(sizeStarted.ok, 'sizeStarted process started').toBe(true)
  if (!sizeStarted.ok || !sizeStarted.value) throw new Error('sizeStarted process did not return a job')
  await waitForJob(page, 'memejpgImageSizeReport', sizeStarted.value.jobId)
  await clickDownload(page, 'size-export-csv')
  await clickDownload(page, 'size-export-json')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('image-size-report', 'size:nav', 'size:process')

  // 6. B2 nine-grid slicer
  audit.setPhase('slice:nav')
  await page.goto('/tools/nine-grid-slice?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgNineGridSlicer')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const sliceFile = `secret-slice-${nonce}.png`
  const slicePng = await canvasPng(page, 90, 90, 'changed')
  allMarkers.push(sliceFile, nonce)
  allSources.push(slicePng)
  audit.setPhase('slice:process')
  await page.getByTestId('slice-file-input').setInputFiles({ name: sliceFile, mimeType: 'image/png', buffer: slicePng })
  const sliceStarted = await page.evaluate(() =>
    (window as unknown as { memejpgNineGridSlicer: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgNineGridSlicer.v1.process(),
  )
  expect(sliceStarted.ok).toBe(true)
  expect(sliceStarted.ok, 'sliceStarted process started').toBe(true)
  if (!sliceStarted.ok || !sliceStarted.value) throw new Error('sliceStarted process did not return a job')
  await waitForJob(page, 'memejpgNineGridSlicer', sliceStarted.value.jobId)
  await clickDownload(page, 'slice-download-zip')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('nine-grid-slice', 'slice:nav', 'slice:process')

  // 7. B2 colour blindness simulator
  audit.setPhase('color:nav')
  await page.goto('/tools/colorblind-sim?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgColorblindSim')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const colorFile = `secret-color-${nonce}.png`
  const colorPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(colorFile, nonce)
  allSources.push(colorPng)
  audit.setPhase('color:process')
  await page.getByTestId('color-file-input').setInputFiles({ name: colorFile, mimeType: 'image/png', buffer: colorPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgColorblindSim: { v1: { configure(input: unknown): unknown } } }).memejpgColorblindSim.v1.configure({
      type: 'protanopia',
      anomalize: false,
    }),
  )
  const colorStarted = await page.evaluate(() =>
    (window as unknown as { memejpgColorblindSim: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgColorblindSim.v1.process(),
  )
  expect(colorStarted.ok).toBe(true)
  expect(colorStarted.ok, 'colorStarted process started').toBe(true)
  if (!colorStarted.ok || !colorStarted.value) throw new Error('colorStarted process did not return a job')
  await waitForJob(page, 'memejpgColorblindSim', colorStarted.value.jobId)
  await clickDownload(page, 'color-download-0')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('colorblind-sim', 'color:nav', 'color:process')

  // 8. B3 region mosaic (marked JPEG input; output is an opaque-masked flat PNG)
  audit.setPhase('mosaic:nav')
  await page.goto('/tools/region-mosaic?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgRegionMosaic')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const mosaicFile = `secret-mosaic-${nonce}.jpg`
  const mosaicMarker = buildMarkedExifTiff(nonce)
  const mosaicXmp = `PRIVXMPMOSAIC${nonce}`
  const mosaicComment = `PRIVCOMMOSAIC${nonce}`
  const mosaicJpeg = await canvasMarkedJpeg(page, mosaicMarker.tiff, mosaicXmp, mosaicComment)
  allMarkers.push(mosaicFile, ...mosaicMarker.markers, mosaicXmp, mosaicComment, nonce)
  allSources.push(mosaicJpeg)
  audit.setPhase('mosaic:process')
  await page.getByTestId('mosaic-file-input').setInputFiles({ name: mosaicFile, mimeType: 'image/jpeg', buffer: mosaicJpeg })
  await page.evaluate(() =>
    (window as unknown as { memejpgRegionMosaic: { v1: { configure(input: unknown): unknown } } }).memejpgRegionMosaic.v1.configure({
      mode: 'solid',
      color: '#000000',
      regions: [{ x: 0, y: 0, width: 2, height: 2 }],
    }),
  )
  const mosaicStarted = await page.evaluate(() =>
    (window as unknown as { memejpgRegionMosaic: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgRegionMosaic.v1.process(),
  )
  expect(mosaicStarted.ok).toBe(true)
  expect(mosaicStarted.ok, 'mosaicStarted process started').toBe(true)
  if (!mosaicStarted.ok || !mosaicStarted.value) throw new Error('mosaicStarted process did not return a job')
  await waitForJob(page, 'memejpgRegionMosaic', mosaicStarted.value.jobId)
  await clickDownload(page, 'mosaic-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('region-mosaic', 'mosaic:nav', 'mosaic:process')

  // 9. B3 palette CSS
  audit.setPhase('palette:nav')
  await page.goto('/tools/palette-css?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPaletteCss')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const paletteFile = `secret-palette-${nonce}.png`
  const palettePng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(paletteFile, nonce)
  allSources.push(palettePng)
  audit.setPhase('palette:process')
  await page.getByTestId('palette-file-input').setInputFiles({ name: paletteFile, mimeType: 'image/png', buffer: palettePng })
  await page.evaluate(() =>
    (window as unknown as { memejpgPaletteCss: { v1: { configure(input: unknown): unknown } } }).memejpgPaletteCss.v1.configure({ count: 2 }),
  )
  const paletteStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPaletteCss: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPaletteCss.v1.process(),
  )
  expect(paletteStarted.ok).toBe(true)
  expect(paletteStarted.ok, 'paletteStarted process started').toBe(true)
  if (!paletteStarted.ok || !paletteStarted.value) throw new Error('paletteStarted process did not return a job')
  await waitForJob(page, 'memejpgPaletteCss', paletteStarted.value.jobId)
  await clickDownload(page, 'palette-download-css')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('palette-css', 'palette:nav', 'palette:process')

  // 10. B3 BlurHash
  audit.setPhase('blurhash:nav')
  await page.goto('/tools/blurhash?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgBlurhash')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const blurFile = `secret-blurhash-${nonce}.png`
  const blurPng = await canvasPng(page, 16, 12, 'changed')
  allMarkers.push(blurFile, nonce)
  allSources.push(blurPng)
  audit.setPhase('blurhash:process')
  await page.getByTestId('blurhash-file-input').setInputFiles({ name: blurFile, mimeType: 'image/png', buffer: blurPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgBlurhash: { v1: { configure(input: unknown): unknown } } }).memejpgBlurhash.v1.configure({
      componentX: 4,
      componentY: 3,
    }),
  )
  const blurStarted = await page.evaluate(() =>
    (window as unknown as { memejpgBlurhash: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgBlurhash.v1.process(),
  )
  expect(blurStarted.ok).toBe(true)
  expect(blurStarted.ok, 'blurStarted process started').toBe(true)
  if (!blurStarted.ok || !blurStarted.value) throw new Error('blurStarted process did not return a job')
  await waitForJob(page, 'memejpgBlurhash', blurStarted.value.jobId)
  await clickDownload(page, 'blurhash-download-txt')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('blurhash', 'blurhash:nav', 'blurhash:process')

  // 11. B4 ICC viewer (minimal JPEG carrying an APP2 ICC profile marker)
  audit.setPhase('icc:nav')
  await page.goto('/tools/icc-viewer?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgIccViewer')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const iccMarker = `PRIVICC${nonce}`
  const iccFile = `secret-icc-${nonce}.jpg`
  const iccDesc = [...Buffer.from(iccMarker)].map((byte) => byte).concat(0)
  const descTag = [...Buffer.from('desc'), 0, 0, 0, 0, ...u32be(iccDesc.length), ...iccDesc]
  const iccHeader = Buffer.alloc(128)
  iccHeader.set(Buffer.from([0, 0, 0, 132 + descTag.length]), 0)
  iccHeader.set(Buffer.from('mntr'), 12)
  iccHeader.set(Buffer.from('RGB '), 16)
  iccHeader.set(Buffer.from('XYZ '), 20)
  iccHeader.set(Buffer.from('acsp'), 36)
  const iccProfile = Buffer.concat([iccHeader, Buffer.from([0, 0, 0, 1]), Buffer.from('desc'), Buffer.from(u32be(128 + 16)), Buffer.from(u32be(descTag.length)), Buffer.from(descTag)])
  const iccPayload = Buffer.concat([Buffer.from('ICC_PROFILE\0', 'binary'), Buffer.from([1, 1]), iccProfile])
  const iccJpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe2]), Buffer.from([(iccPayload.length + 2) >> 8, (iccPayload.length + 2) & 255]), iccPayload, Buffer.from([0xff, 0xd9])])
  allMarkers.push(iccFile, iccMarker, nonce)
  allSources.push(iccJpeg)
  audit.setPhase('icc:process')
  await page.getByTestId('icc-file-input').setInputFiles({ name: iccFile, mimeType: 'image/jpeg', buffer: iccJpeg })
  const iccStarted = await page.evaluate(() =>
    (window as unknown as { memejpgIccViewer: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgIccViewer.v1.process(),
  )
  expect(iccStarted.ok).toBe(true)
  expect(iccStarted.ok, 'iccStarted process started').toBe(true)
  if (!iccStarted.ok || !iccStarted.value) throw new Error('iccStarted process did not return a job')
  await waitForJob(page, 'memejpgIccViewer', iccStarted.value.jobId)
  await clickDownload(page, 'icc-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('icc-viewer', 'icc:nav', 'icc:process')

  // 12. B4 colour replace
  audit.setPhase('replace:nav')
  await page.goto('/tools/color-replace?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgColorReplace')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const replaceFile = `secret-replace-${nonce}.png`
  const replacePng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(replaceFile, nonce)
  allSources.push(replacePng)
  audit.setPhase('replace:process')
  await page.getByTestId('replace-file-input').setInputFiles({ name: replaceFile, mimeType: 'image/png', buffer: replacePng })
  await page.evaluate(() =>
    (window as unknown as { memejpgColorReplace: { v1: { configure(input: unknown): unknown } } }).memejpgColorReplace.v1.configure({
      target: '#000000',
      replacement: '#ff0000',
      tolerance: 0,
    }),
  )
  const replaceStarted = await page.evaluate(() =>
    (window as unknown as { memejpgColorReplace: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgColorReplace.v1.process(),
  )
  expect(replaceStarted.ok).toBe(true)
  expect(replaceStarted.ok, 'replaceStarted process started').toBe(true)
  if (!replaceStarted.ok || !replaceStarted.value) throw new Error('replaceStarted process did not return a job')
  await waitForJob(page, 'memejpgColorReplace', replaceStarted.value.jobId)
  await clickDownload(page, 'replace-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('color-replace', 'replace:nav', 'replace:process')

  // 13. B4 animation frames (tiny valid GIF)
  audit.setPhase('frames:nav')
  await page.goto('/tools/animation-frames?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgAnimationFrames')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const framesFile = `secret-frames-${nonce}.gif`
  const framesGif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64')
  allMarkers.push(framesFile, nonce)
  allSources.push(framesGif)
  audit.setPhase('frames:process')
  await page.getByTestId('frames-file-input').setInputFiles({ name: framesFile, mimeType: 'image/gif', buffer: framesGif })
  const framesStarted = await page.evaluate(() =>
    (window as unknown as { memejpgAnimationFrames: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgAnimationFrames.v1.process(),
  )
  expect(framesStarted.ok).toBe(true)
  expect(framesStarted.ok, 'framesStarted process started').toBe(true)
  if (!framesStarted.ok || !framesStarted.value) throw new Error('framesStarted process did not return a job')
  await waitForJob(page, 'memejpgAnimationFrames', framesStarted.value.jobId)
  await clickDownload(page, 'frames-download-zip')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('animation-frames', 'frames:nav', 'frames:process')

  // 13. B5 extract thumbnail (marked JPEG without IFD1 -> explicit report download)
  audit.setPhase('thumb:nav')
  await page.goto('/tools/extract-thumbnail?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgExtractThumbnail')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const thumbFile = `secret-thumb-${nonce}.jpg`
  const thumbMarker = buildMarkedExifTiff(nonce)
  const thumbXmp = `PRIVXMPTHUMB${nonce}`
  const thumbComment = `PRIVCOMTHUMB${nonce}`
  const thumbJpeg = await canvasMarkedJpeg(page, thumbMarker.tiff, thumbXmp, thumbComment)
  allMarkers.push(thumbFile, ...thumbMarker.markers, thumbXmp, thumbComment, nonce)
  allSources.push(thumbJpeg)
  audit.setPhase('thumb:process')
  await page.getByTestId('thumb-file-input').setInputFiles({ name: thumbFile, mimeType: 'image/jpeg', buffer: thumbJpeg })
  const thumbStarted = await page.evaluate(() =>
    (window as unknown as { memejpgExtractThumbnail: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgExtractThumbnail.v1.process(),
  )
  expect(thumbStarted.ok).toBe(true)
  expect(thumbStarted.ok, 'thumbStarted process started').toBe(true)
  if (!thumbStarted.ok || !thumbStarted.value) throw new Error('thumbStarted process did not return a job')
  await waitForJob(page, 'memejpgExtractThumbnail', thumbStarted.value.jobId)
  await clickDownload(page, 'thumb-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('extract-thumbnail', 'thumb:nav', 'thumb:process')

  // 14. B5 histogram viewer
  audit.setPhase('hist:nav')
  await page.goto('/tools/histogram-view?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgHistogramView')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const histFile = `secret-hist-${nonce}.png`
  const histPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(histFile, nonce)
  allSources.push(histPng)
  audit.setPhase('hist:process')
  await page.getByTestId('hist-file-input').setInputFiles({ name: histFile, mimeType: 'image/png', buffer: histPng })
  const histStarted = await page.evaluate(() =>
    (window as unknown as { memejpgHistogramView: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgHistogramView.v1.process(),
  )
  expect(histStarted.ok).toBe(true)
  expect(histStarted.ok, 'histStarted process started').toBe(true)
  if (!histStarted.ok || !histStarted.value) throw new Error('histStarted process did not return a job')
  await waitForJob(page, 'memejpgHistogramView', histStarted.value.jobId)
  await clickDownload(page, 'hist-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('histogram-view', 'hist:nav', 'hist:process')

  // 15. B5 batch watermark (watermark text carries a nonce marker that must stay local)
  audit.setPhase('watermark:nav')
  await page.goto('/tools/watermark?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgWatermark')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const watermarkFile = `secret-watermark-${nonce}.png`
  const watermarkText = `WM${nonce}`
  const watermarkPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(watermarkFile, watermarkText, nonce)
  allSources.push(watermarkPng)
  audit.setPhase('watermark:process')
  await page.getByTestId('watermark-file-input').setInputFiles({ name: watermarkFile, mimeType: 'image/png', buffer: watermarkPng })
  await page.evaluate(
    (text) =>
      (window as unknown as { memejpgWatermark: { v1: { configure(input: unknown): unknown } } }).memejpgWatermark.v1.configure({
        type: 'text',
        text,
        opacity: 60,
        rotation: 0,
        position: 'center',
        tile: false,
      }),
    watermarkText,
  )
  const watermarkStarted = await page.evaluate(() =>
    (window as unknown as { memejpgWatermark: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgWatermark.v1.process(),
  )
  expect(watermarkStarted.ok).toBe(true)
  expect(watermarkStarted.ok, 'watermarkStarted process started').toBe(true)
  if (!watermarkStarted.ok || !watermarkStarted.value) throw new Error('watermarkStarted process did not return a job')
  await waitForJob(page, 'memejpgWatermark', watermarkStarted.value.jobId)
  await clickDownload(page, 'watermark-download-0')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('watermark', 'watermark:nav', 'watermark:process')

  // 16. B6 metadata compare (two marked JPEGs, sensitive fields explicitly revealed locally)
  audit.setPhase('meta:nav')
  await page.goto('/tools/metadata-compare?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgMetadataCompare')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const metaFileA = `secret-meta-a-${nonce}.jpg`
  const metaFileB = `secret-meta-b-${nonce}.jpg`
  const metaMarkerA = buildMarkedExifTiff(nonce)
  const metaMarkerB = buildMarkedExifTiff(nonce)
  const metaXmpA = `PRIVXMPMETA${nonce}`
  const metaCommentA = `PRIVCOMMETA${nonce}`
  const metaJpegA = await canvasMarkedJpeg(page, metaMarkerA.tiff, metaXmpA, metaCommentA)
  const metaJpegB = await canvasMarkedJpeg(page, metaMarkerB.tiff, `PRIVXMPMETAB${nonce}`, `PRIVCOMMETAB${nonce}`)
  allMarkers.push(metaFileA, metaFileB, ...metaMarkerA.markers, metaXmpA, metaCommentA, nonce)
  allSources.push(metaJpegA, metaJpegB)
  audit.setPhase('meta:process')
  await page.getByTestId('meta-file-a').setInputFiles({ name: metaFileA, mimeType: 'image/jpeg', buffer: metaJpegA })
  await page.getByTestId('meta-file-b').setInputFiles({ name: metaFileB, mimeType: 'image/jpeg', buffer: metaJpegB })
  await page.evaluate(() =>
    (window as unknown as { memejpgMetadataCompare: { v1: { configure(input: unknown): unknown } } }).memejpgMetadataCompare.v1.configure({
      revealSensitive: true,
    }),
  )
  const metaStarted = await page.evaluate(() =>
    (window as unknown as { memejpgMetadataCompare: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgMetadataCompare.v1.process(),
  )
  expect(metaStarted.ok).toBe(true)
  expect(metaStarted.ok, 'metaStarted process started').toBe(true)
  if (!metaStarted.ok || !metaStarted.value) throw new Error('metaStarted process did not return a job')
  await waitForJob(page, 'memejpgMetadataCompare', metaStarted.value.jobId)
  await clickDownload(page, 'meta-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('metadata-compare', 'meta:nav', 'meta:process')

  // 17. B6 unsharp mask
  audit.setPhase('usm:nav')
  await page.goto('/tools/unsharp-mask?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgUnsharpMask')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const usmFile = `secret-usm-${nonce}.png`
  const usmPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(usmFile, nonce)
  allSources.push(usmPng)
  audit.setPhase('usm:process')
  await page.getByTestId('usm-file-input').setInputFiles({ name: usmFile, mimeType: 'image/png', buffer: usmPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgUnsharpMask: { v1: { configure(input: unknown): unknown } } }).memejpgUnsharpMask.v1.configure({
      radius: 2,
      amount: 100,
      threshold: 0,
    }),
  )
  const usmStarted = await page.evaluate(() =>
    (window as unknown as { memejpgUnsharpMask: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgUnsharpMask.v1.process(),
  )
  expect(usmStarted.ok).toBe(true)
  expect(usmStarted.ok, 'usmStarted process started').toBe(true)
  if (!usmStarted.ok || !usmStarted.value) throw new Error('usmStarted process did not return a job')
  await waitForJob(page, 'memejpgUnsharpMask', usmStarted.value.jobId)
  await clickDownload(page, 'usm-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('unsharp-mask', 'usm:nav', 'usm:process')

  // 18. B6 chroma key
  audit.setPhase('chroma:nav')
  await page.goto('/tools/chroma-key?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgChromaKey')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const chromaFile = `secret-chroma-${nonce}.png`
  const chromaPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(chromaFile, nonce)
  allSources.push(chromaPng)
  audit.setPhase('chroma:process')
  await page.getByTestId('chroma-file-input').setInputFiles({ name: chromaFile, mimeType: 'image/png', buffer: chromaPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgChromaKey: { v1: { configure(input: unknown): unknown } } }).memejpgChromaKey.v1.configure({
      keyColor: '#000000',
      tolerance: 10,
      edgeMode: 'soft',
      softness: 20,
    }),
  )
  const chromaStarted = await page.evaluate(() =>
    (window as unknown as { memejpgChromaKey: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgChromaKey.v1.process(),
  )
  expect(chromaStarted.ok).toBe(true)
  expect(chromaStarted.ok, 'chromaStarted process started').toBe(true)
  if (!chromaStarted.ok || !chromaStarted.value) throw new Error('chromaStarted process did not return a job')
  await waitForJob(page, 'memejpgChromaKey', chromaStarted.value.jobId)
  await clickDownload(page, 'chroma-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('chroma-key', 'chroma:nav', 'chroma:process')

  // 19. B7 EXIF rename (two marked JPEG copies into a local ZIP)
  audit.setPhase('rename:nav')
  await page.goto('/tools/exif-rename?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgExifRename')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const renameFileA = `secret-rename-a-${nonce}.jpg`
  const renameFileB = `secret-rename-b-${nonce}.jpg`
  const renameMarkerA = buildMarkedExifTiff(nonce)
  const renameMarkerB = buildMarkedExifTiff(nonce)
  const renameXmpA = `PRIVXMPREN${nonce}`
  const renameCommentA = `PRIVCOMREN${nonce}`
  const renameJpegA = await canvasMarkedJpeg(page, renameMarkerA.tiff, renameXmpA, renameCommentA)
  const renameJpegB = await canvasMarkedJpeg(page, renameMarkerB.tiff, `PRIVXMPRENB${nonce}`, `PRIVCOMRENB${nonce}`)
  allMarkers.push(renameFileA, renameFileB, ...renameMarkerA.markers, renameXmpA, renameCommentA, nonce)
  allSources.push(renameJpegA, renameJpegB)
  audit.setPhase('rename:process')
  await page.getByTestId('rename-file-input').setInputFiles([
    { name: renameFileA, mimeType: 'image/jpeg', buffer: renameJpegA },
    { name: renameFileB, mimeType: 'image/jpeg', buffer: renameJpegB },
  ])
  await page.evaluate(() =>
    (window as unknown as { memejpgExifRename: { v1: { configure(input: unknown): unknown } } }).memejpgExifRename.v1.configure({
      prefix: 'priv',
      includeOriginalName: true,
    }),
  )
  const renameStarted = await page.evaluate(() =>
    (window as unknown as { memejpgExifRename: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgExifRename.v1.process(),
  )
  expect(renameStarted.ok).toBe(true)
  expect(renameStarted.ok, 'renameStarted process started').toBe(true)
  if (!renameStarted.ok || !renameStarted.value) throw new Error('renameStarted process did not return a job')
  await waitForJob(page, 'memejpgExifRename', renameStarted.value.jobId)
  await clickDownload(page, 'rename-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('exif-rename', 'rename:nav', 'rename:process')

  // 20. B7 long image slicer
  audit.setPhase('longslice:nav')
  await page.goto('/tools/long-image-slice?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgLongImageSlice')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const longFile = `secret-long-${nonce}.png`
  const longPng = await canvasPng(page, 40, 300, 'changed')
  allMarkers.push(longFile, nonce)
  allSources.push(longPng)
  audit.setPhase('longslice:process')
  await page.getByTestId('longslice-file-input').setInputFiles({ name: longFile, mimeType: 'image/png', buffer: longPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgLongImageSlice: { v1: { configure(input: unknown): unknown } } }).memejpgLongImageSlice.v1.configure({
      height: 100,
      format: 'png',
    }),
  )
  const longStarted = await page.evaluate(() =>
    (window as unknown as { memejpgLongImageSlice: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgLongImageSlice.v1.process(),
  )
  expect(longStarted.ok).toBe(true)
  expect(longStarted.ok, 'longStarted process started').toBe(true)
  if (!longStarted.ok || !longStarted.value) throw new Error('longStarted process did not return a job')
  await waitForJob(page, 'memejpgLongImageSlice', longStarted.value.jobId)
  await clickDownload(page, 'longslice-download-zip')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('long-image-slice', 'longslice:nav', 'longslice:process')

  // 21. B7 RGB channel split
  audit.setPhase('rgb:nav')
  await page.goto('/tools/rgb-split?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgRgbSplit')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const rgbFile = `secret-rgb-${nonce}.png`
  const rgbPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(rgbFile, nonce)
  allSources.push(rgbPng)
  audit.setPhase('rgb:process')
  await page.getByTestId('split-file-input').setInputFiles({ name: rgbFile, mimeType: 'image/png', buffer: rgbPng })
  const rgbStarted = await page.evaluate(() =>
    (window as unknown as { memejpgRgbSplit: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgRgbSplit.v1.process(),
  )
  expect(rgbStarted.ok).toBe(true)
  expect(rgbStarted.ok, 'rgbStarted process started').toBe(true)
  if (!rgbStarted.ok || !rgbStarted.value) throw new Error('rgbStarted process did not return a job')
  await waitForJob(page, 'memejpgRgbSplit', rgbStarted.value.jobId)
  await clickDownload(page, 'split-download-zip')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('rgb-split', 'rgb:nav', 'rgb:process')

  // 22. B8 magic-byte detector (header-only report, never previews or executes)
  audit.setPhase('magic:nav')
  await page.goto('/tools/magic-format-detect?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgMagicFormatDetect')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const magicFile = `secret-magic-${nonce}.png`
  const magicPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(magicFile, nonce)
  allSources.push(magicPng)
  audit.setPhase('magic:process')
  await page.getByTestId('magic-file-input').setInputFiles({ name: magicFile, mimeType: 'image/png', buffer: magicPng })
  const magicStarted = await page.evaluate(() =>
    (window as unknown as { memejpgMagicFormatDetect: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgMagicFormatDetect.v1.process(),
  )
  expect(magicStarted.ok).toBe(true)
  expect(magicStarted.ok, 'magicStarted process started').toBe(true)
  if (!magicStarted.ok || !magicStarted.value) throw new Error('magicStarted process did not return a job')
  await waitForJob(page, 'memejpgMagicFormatDetect', magicStarted.value.jobId)
  await clickDownload(page, 'magic-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('magic-format-detect', 'magic:nav', 'magic:process')

  // 23. B8 flatten on solid background
  audit.setPhase('flatten:nav')
  await page.goto('/tools/flatten-background?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgFlattenBackground')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const flattenFile = `secret-flatten-${nonce}.png`
  const flattenPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(flattenFile, nonce)
  allSources.push(flattenPng)
  audit.setPhase('flatten:process')
  await page.getByTestId('flatten-file-input').setInputFiles({ name: flattenFile, mimeType: 'image/png', buffer: flattenPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgFlattenBackground: { v1: { configure(input: unknown): unknown } } }).memejpgFlattenBackground.v1.configure({
      background: '#ffffff',
      format: 'png',
    }),
  )
  const flattenStarted = await page.evaluate(() =>
    (window as unknown as { memejpgFlattenBackground: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgFlattenBackground.v1.process(),
  )
  expect(flattenStarted.ok).toBe(true)
  expect(flattenStarted.ok, 'flattenStarted process started').toBe(true)
  if (!flattenStarted.ok || !flattenStarted.value) throw new Error('flattenStarted process did not return a job')
  await waitForJob(page, 'memejpgFlattenBackground', flattenStarted.value.jobId)
  await clickDownload(page, 'flatten-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('flatten-background', 'flatten:nav', 'flatten:process')

  // 24. B8 pixel-art nearest-neighbor upscale
  audit.setPhase('pixel:nav')
  await page.goto('/tools/pixel-nearest?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPixelNearest')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const pixelFile = `secret-pixel-${nonce}.png`
  const pixelPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(pixelFile, nonce)
  allSources.push(pixelPng)
  audit.setPhase('pixel:process')
  await page.getByTestId('pixel-file-input').setInputFiles({ name: pixelFile, mimeType: 'image/png', buffer: pixelPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgPixelNearest: { v1: { configure(input: unknown): unknown } } }).memejpgPixelNearest.v1.configure({
      factor: 2,
    }),
  )
  const pixelStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPixelNearest: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPixelNearest.v1.process(),
  )
  expect(pixelStarted.ok).toBe(true)
  expect(pixelStarted.ok, 'pixelStarted process started').toBe(true)
  if (!pixelStarted.ok || !pixelStarted.value) throw new Error('pixelStarted process did not return a job')
  await waitForJob(page, 'memejpgPixelNearest', pixelStarted.value.jobId)
  await clickDownload(page, 'pixel-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('pixel-nearest', 'pixel:nav', 'pixel:process')

  // 25. B9 circle/rounded crop
  audit.setPhase('crop:nav')
  await page.goto('/tools/circle-crop?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgCircleCrop')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const cropFile = `secret-crop-${nonce}.png`
  const cropPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(cropFile, nonce)
  allSources.push(cropPng)
  audit.setPhase('crop:process')
  await page.getByTestId('crop-file-input').setInputFiles({ name: cropFile, mimeType: 'image/png', buffer: cropPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgCircleCrop: { v1: { configure(input: unknown): unknown } } }).memejpgCircleCrop.v1.configure({
      shape: 'rounded',
      radius: 20,
      offsetX: 0,
      offsetY: 0,
    }),
  )
  const cropStarted = await page.evaluate(() =>
    (window as unknown as { memejpgCircleCrop: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgCircleCrop.v1.process(),
  )
  expect(cropStarted.ok).toBe(true)
  expect(cropStarted.ok, 'cropStarted process started').toBe(true)
  if (!cropStarted.ok || !cropStarted.value) throw new Error('cropStarted process did not return a job')
  await waitForJob(page, 'memejpgCircleCrop', cropStarted.value.jobId)
  await clickDownload(page, 'crop-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('circle-crop', 'crop:nav', 'crop:process')

  // 26. B9 black/white threshold
  audit.setPhase('threshold:nav')
  await page.goto('/tools/threshold?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgThreshold')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const thresholdFile = `secret-threshold-${nonce}.png`
  const thresholdPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(thresholdFile, nonce)
  allSources.push(thresholdPng)
  audit.setPhase('threshold:process')
  await page.getByTestId('threshold-file-input').setInputFiles({ name: thresholdFile, mimeType: 'image/png', buffer: thresholdPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgThreshold: { v1: { configure(input: unknown): unknown } } }).memejpgThreshold.v1.configure({
      mode: 'otsu',
      threshold: 128,
    }),
  )
  const thresholdStarted = await page.evaluate(() =>
    (window as unknown as { memejpgThreshold: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgThreshold.v1.process(),
  )
  expect(thresholdStarted.ok).toBe(true)
  expect(thresholdStarted.ok, 'thresholdStarted process started').toBe(true)
  if (!thresholdStarted.ok || !thresholdStarted.value) throw new Error('thresholdStarted process did not return a job')
  await waitForJob(page, 'memejpgThreshold', thresholdStarted.value.jobId)
  await clickDownload(page, 'threshold-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('threshold', 'threshold:nav', 'threshold:process')

  // 27. B9 colour picker and contrast checker
  audit.setPhase('contrast:nav')
  await page.goto('/tools/color-picker-contrast?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgColorPickerContrast')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const contrastFile = `secret-contrast-${nonce}.png`
  const contrastPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(contrastFile, nonce)
  allSources.push(contrastPng)
  audit.setPhase('contrast:process')
  await page.getByTestId('contrast-file-input').setInputFiles({ name: contrastFile, mimeType: 'image/png', buffer: contrastPng })
  await expect(page.getByTestId('contrast-image')).toBeVisible()
  await page.getByTestId('contrast-image').click({ position: { x: 10, y: 10 } })
  await page.getByTestId('contrast-target-background').click()
  await page.getByTestId('contrast-image').click({ position: { x: 20, y: 15 } })
  await page.getByTestId('contrast-copy-ratio').click()
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('color-picker-contrast', 'contrast:nav', 'contrast:process')

  // 28. B10 EXIF Artist/Copyright writer
  audit.setPhase('copyright:nav')
  await page.goto('/tools/exif-copyright?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgExifCopyright')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const copyrightFile = `secret-copyright-${nonce}.jpg`
  const copyrightMarker = buildMarkedExifTiff(nonce)
  const copyrightXmp = `PRIVXMPCOPY${nonce}`
  const copyrightComment = `PRIVCOMCOPY${nonce}`
  const copyrightJpeg = await canvasMarkedJpeg(page, copyrightMarker.tiff, copyrightXmp, copyrightComment)
  allMarkers.push(copyrightFile, ...copyrightMarker.markers, copyrightXmp, copyrightComment, nonce)
  allSources.push(copyrightJpeg)
  audit.setPhase('copyright:process')
  await page.getByTestId('copyright-file-input').setInputFiles({ name: copyrightFile, mimeType: 'image/jpeg', buffer: copyrightJpeg })
  await page.evaluate(() =>
    (window as unknown as { memejpgExifCopyright: { v1: { configure(input: unknown): unknown } } }).memejpgExifCopyright.v1.configure({
      artist: 'Privacy Author',
      copyright: '© 2026 Privacy',
    }),
  )
  const copyrightStarted = await page.evaluate(() =>
    (window as unknown as { memejpgExifCopyright: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgExifCopyright.v1.process(),
  )
  expect(copyrightStarted.ok).toBe(true)
  expect(copyrightStarted.ok, 'copyrightStarted process started').toBe(true)
  if (!copyrightStarted.ok || !copyrightStarted.value) throw new Error('copyrightStarted process did not return a job')
  await waitForJob(page, 'memejpgExifCopyright', copyrightStarted.value.jobId)
  await clickDownload(page, 'copyright-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('exif-copyright', 'copyright:nav', 'copyright:process')

  // 29. B10 batch flip/mirror
  audit.setPhase('flip:nav')
  await page.goto('/tools/batch-flip?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgBatchFlip')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const flipFile = `secret-flip-${nonce}.png`
  const flipPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(flipFile, nonce)
  allSources.push(flipPng)
  audit.setPhase('flip:process')
  await page.getByTestId('flip-file-input').setInputFiles({ name: flipFile, mimeType: 'image/png', buffer: flipPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgBatchFlip: { v1: { configure(input: unknown): unknown } } }).memejpgBatchFlip.v1.configure({
      horizontal: true,
      vertical: false,
    }),
  )
  const flipStarted = await page.evaluate(() =>
    (window as unknown as { memejpgBatchFlip: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgBatchFlip.v1.process(),
  )
  expect(flipStarted.ok).toBe(true)
  expect(flipStarted.ok, 'flipStarted process started').toBe(true)
  if (!flipStarted.ok || !flipStarted.value) throw new Error('flipStarted process did not return a job')
  await waitForJob(page, 'memejpgBatchFlip', flipStarted.value.jobId)
  await clickDownload(page, 'flip-download-zip')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('batch-flip', 'flip:nav', 'flip:process')

  // 30. B10 normal map generator
  audit.setPhase('normal:nav')
  await page.goto('/tools/normal-map?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgNormalMap')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const normalFile = `secret-normal-${nonce}.png`
  const normalPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(normalFile, nonce)
  allSources.push(normalPng)
  audit.setPhase('normal:process')
  await page.getByTestId('normal-file-input').setInputFiles({ name: normalFile, mimeType: 'image/png', buffer: normalPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgNormalMap: { v1: { configure(input: unknown): unknown } } }).memejpgNormalMap.v1.configure({
      strength: 5,
      boundary: 'clamp',
      green: 'opengl',
    }),
  )
  const normalStarted = await page.evaluate(() =>
    (window as unknown as { memejpgNormalMap: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgNormalMap.v1.process(),
  )
  expect(normalStarted.ok).toBe(true)
  expect(normalStarted.ok, 'normalStarted process started').toBe(true)
  if (!normalStarted.ok || !normalStarted.value) throw new Error('normalStarted process did not return a job')
  await waitForJob(page, 'memejpgNormalMap', normalStarted.value.jobId)
  await clickDownload(page, 'normal-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('normal-map', 'normal:nav', 'normal:process')

  // 31. B11 add border/padding
  audit.setPhase('border:nav')
  await page.goto('/tools/add-border?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgAddBorder')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const borderFile = `secret-border-${nonce}.png`
  const borderPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(borderFile, nonce)
  allSources.push(borderPng)
  audit.setPhase('border:process')
  await page.getByTestId('border-file-input').setInputFiles({ name: borderFile, mimeType: 'image/png', buffer: borderPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgAddBorder: { v1: { configure(input: unknown): unknown } } }).memejpgAddBorder.v1.configure({
      top: 4,
      right: 4,
      bottom: 4,
      left: 4,
      color: '#112233',
    }),
  )
  const borderStarted = await page.evaluate(() =>
    (window as unknown as { memejpgAddBorder: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgAddBorder.v1.process(),
  )
  expect(borderStarted.ok).toBe(true)
  expect(borderStarted.ok, 'borderStarted process started').toBe(true)
  if (!borderStarted.ok || !borderStarted.value) throw new Error('borderStarted process did not return a job')
  await waitForJob(page, 'memejpgAddBorder', borderStarted.value.jobId)
  await clickDownload(page, 'border-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('add-border', 'border:nav', 'border:process')

  // 32. B11 duotone gradient map
  audit.setPhase('duotone:nav')
  await page.goto('/tools/duotone?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgDuotone')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const duotoneFile = `secret-duotone-${nonce}.png`
  const duotonePng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(duotoneFile, nonce)
  allSources.push(duotonePng)
  audit.setPhase('duotone:process')
  await page.getByTestId('duotone-file-input').setInputFiles({ name: duotoneFile, mimeType: 'image/png', buffer: duotonePng })
  await page.evaluate(() =>
    (window as unknown as { memejpgDuotone: { v1: { configure(input: unknown): unknown } } }).memejpgDuotone.v1.configure({
      shadow: '#112233',
      highlight: '#ffeecc',
    }),
  )
  const duotoneStarted = await page.evaluate(() =>
    (window as unknown as { memejpgDuotone: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgDuotone.v1.process(),
  )
  expect(duotoneStarted.ok).toBe(true)
  expect(duotoneStarted.ok, 'duotoneStarted process started').toBe(true)
  if (!duotoneStarted.ok || !duotoneStarted.value) throw new Error('duotoneStarted process did not return a job')
  await waitForJob(page, 'memejpgDuotone', duotoneStarted.value.jobId)
  await clickDownload(page, 'duotone-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('duotone', 'duotone:nav', 'duotone:process')

  // 33. B11 alpha extract
  audit.setPhase('alpha:nav')
  await page.goto('/tools/alpha-extract?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgAlphaExtract')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const alphaFile = `secret-alpha-${nonce}.png`
  const alphaPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(alphaFile, nonce)
  allSources.push(alphaPng)
  audit.setPhase('alpha:process')
  await page.getByTestId('alpha-file-input').setInputFiles({ name: alphaFile, mimeType: 'image/png', buffer: alphaPng })
  const alphaStarted = await page.evaluate(() =>
    (window as unknown as { memejpgAlphaExtract: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgAlphaExtract.v1.process(),
  )
  expect(alphaStarted.ok).toBe(true)
  expect(alphaStarted.ok, 'alphaStarted process started').toBe(true)
  if (!alphaStarted.ok || !alphaStarted.value) throw new Error('alphaStarted process did not return a job')
  await waitForJob(page, 'memejpgAlphaExtract', alphaStarted.value.jobId)
  await clickDownload(page, 'alpha-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('alpha-extract', 'alpha:nav', 'alpha:process')

  // 34. B12 reference color correction
  audit.setPhase('correct:nav')
  await page.goto('/tools/color-correct?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgColorCorrect')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const correctFile = `secret-correct-${nonce}.png`
  const correctPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(correctFile, nonce)
  allSources.push(correctPng)
  audit.setPhase('correct:process')
  await page.getByTestId('correct-file-input').setInputFiles({ name: correctFile, mimeType: 'image/png', buffer: correctPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgColorCorrect: { v1: { configure(input: unknown): unknown } } }).memejpgColorCorrect.v1.configure({
      reference: '#c89664',
    }),
  )
  const correctStarted = await page.evaluate(() =>
    (window as unknown as { memejpgColorCorrect: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgColorCorrect.v1.process(),
  )
  expect(correctStarted.ok).toBe(true)
  expect(correctStarted.ok, 'correctStarted process started').toBe(true)
  if (!correctStarted.ok || !correctStarted.value) throw new Error('correctStarted process did not return a job')
  await waitForJob(page, 'memejpgColorCorrect', correctStarted.value.jobId)
  await clickDownload(page, 'correct-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('color-correct', 'correct:nav', 'correct:process')

  // 35. B12 PWA icon pack and manifest
  audit.setPhase('pwa:nav')
  await page.goto('/tools/pwa-icons?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPwaIcons')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const pwaFile = `secret-pwa-${nonce}.png`
  const pwaPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(pwaFile, nonce)
  allSources.push(pwaPng)
  audit.setPhase('pwa:process')
  await page.getByTestId('pwa-file-input').setInputFiles({ name: pwaFile, mimeType: 'image/png', buffer: pwaPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgPwaIcons: { v1: { configure(input: unknown): unknown } } }).memejpgPwaIcons.v1.configure({
      maskable: true,
      background: '#112233',
    }),
  )
  const pwaStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPwaIcons: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPwaIcons.v1.process(),
  )
  expect(pwaStarted.ok).toBe(true)
  expect(pwaStarted.ok, 'pwaStarted process started').toBe(true)
  if (!pwaStarted.ok || !pwaStarted.value) throw new Error('pwaStarted process did not return a job')
  await waitForJob(page, 'memejpgPwaIcons', pwaStarted.value.jobId)
  await clickDownload(page, 'pwa-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('pwa-icons', 'pwa:nav', 'pwa:process')

  // 36. B12 blank/solid image detector
  audit.setPhase('blank:nav')
  await page.goto('/tools/blank-detect?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgBlankDetect')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const blankFile = `secret-blank-${nonce}.png`
  const blankPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(blankFile, nonce)
  allSources.push(blankPng)
  audit.setPhase('blank:process')
  await page.getByTestId('blank-file-input').setInputFiles({ name: blankFile, mimeType: 'image/png', buffer: blankPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgBlankDetect: { v1: { configure(input: unknown): unknown } } }).memejpgBlankDetect.v1.configure({
      tolerance: 8,
    }),
  )
  const blankStarted = await page.evaluate(() =>
    (window as unknown as { memejpgBlankDetect: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgBlankDetect.v1.process(),
  )
  expect(blankStarted.ok).toBe(true)
  expect(blankStarted.ok, 'blankStarted process started').toBe(true)
  if (!blankStarted.ok || !blankStarted.value) throw new Error('blankStarted process did not return a job')
  await waitForJob(page, 'memejpgBlankDetect', blankStarted.value.jobId)
  await clickDownload(page, 'blank-download-report')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('blank-detect', 'blank:nav', 'blank:process')

  // 37. B13 two-image blend modes
  audit.setPhase('blend:nav')
  await page.goto('/tools/blend-modes?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgBlendModes')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const blendBaseFile = `secret-blend-base-${nonce}.png`
  const blendTopFile = `secret-blend-top-${nonce}.png`
  const blendBase = await canvasPng(page, 40, 30, 'changed')
  const blendTop = await canvasPng(page, 20, 15, 'transparent-border')
  allMarkers.push(blendBaseFile, blendTopFile, nonce)
  allSources.push(blendBase, blendTop)
  audit.setPhase('blend:process')
  await page.getByTestId('blend-file-input').setInputFiles([
    { name: blendBaseFile, mimeType: 'image/png', buffer: blendBase },
    { name: blendTopFile, mimeType: 'image/png', buffer: blendTop },
  ])
  await page.evaluate(() =>
    (window as unknown as { memejpgBlendModes: { v1: { configure(input: unknown): unknown } } }).memejpgBlendModes.v1.configure({
      mode: 'screen',
      align: 'center',
    }),
  )
  const blendStarted = await page.evaluate(() =>
    (window as unknown as { memejpgBlendModes: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgBlendModes.v1.process(),
  )
  expect(blendStarted.ok).toBe(true)
  expect(blendStarted.ok, 'blendStarted process started').toBe(true)
  if (!blendStarted.ok || !blendStarted.value) throw new Error('blendStarted process did not return a job')
  await waitForJob(page, 'memejpgBlendModes', blendStarted.value.jobId)
  await clickDownload(page, 'blend-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('blend-modes', 'blend:nav', 'blend:process')

  // 38. B13 sprite sheet split by JSON frames
  audit.setPhase('sprite:nav')
  await page.goto('/tools/sprite-split?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgSpriteSplit')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const spriteFile = `secret-sprite-${nonce}.png`
  const spritePng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(spriteFile, nonce)
  allSources.push(spritePng)
  audit.setPhase('sprite:process')
  await page.getByTestId('sprite-file-input').setInputFiles({ name: spriteFile, mimeType: 'image/png', buffer: spritePng })
  await page.getByTestId('sprite-json').fill(JSON.stringify({ frames: [{ name: 'secret-frame', x: 0, y: 0, w: 20, h: 15 }] }))
  const spriteStarted = await page.evaluate(() =>
    (window as unknown as { memejpgSpriteSplit: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgSpriteSplit.v1.process(),
  )
  expect(spriteStarted.ok).toBe(true)
  expect(spriteStarted.ok, 'spriteStarted process started').toBe(true)
  if (!spriteStarted.ok || !spriteStarted.value) throw new Error('spriteStarted process did not return a job')
  await waitForJob(page, 'memejpgSpriteSplit', spriteStarted.value.jobId)
  await clickDownload(page, 'sprite-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('sprite-split', 'sprite:nav', 'sprite:process')

  // 39. B13 batch blur detector
  audit.setPhase('blurdetect:nav')
  await page.goto('/tools/blur-detect?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgBlurDetect')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const blurDetectFile = `secret-blur-${nonce}.png`
  const blurDetectPng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(blurDetectFile, nonce)
  allSources.push(blurDetectPng)
  audit.setPhase('blurdetect:process')
  await page.getByTestId('blur-file-input').setInputFiles({ name: blurDetectFile, mimeType: 'image/png', buffer: blurDetectPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgBlurDetect: { v1: { configure(input: unknown): unknown } } }).memejpgBlurDetect.v1.configure({
      threshold: 100,
    }),
  )
  const blurDetectStarted = await page.evaluate(() =>
    (window as unknown as { memejpgBlurDetect: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgBlurDetect.v1.process(),
  )
  expect(blurDetectStarted.ok).toBe(true)
  expect(blurDetectStarted.ok, 'blurDetectStarted process started').toBe(true)
  if (!blurDetectStarted.ok || !blurDetectStarted.value) throw new Error('blurDetectStarted process did not return a job')
  await waitForJob(page, 'memejpgBlurDetect', blurDetectStarted.value.jobId)
  await clickDownload(page, 'blur-download-report')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('blur-detect', 'blurdetect:nav', 'blurdetect:process')
}

async function runSegmentTwoTools(ctx: PrivacySegmentContext): Promise<void> {
  const { page, audit, nonce, allMarkers, allSources, verifyToolPhase } = ctx
  void ctx.processingSummary
  // 40. B14 sprite packer
  audit.setPhase('pack:nav')
  await page.goto('/tools/sprite-pack?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgSpritePack')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const packAFile = `secret-pack-a-${nonce}.png`
  const packBFile = `secret-pack-b-${nonce}.png`
  const packA = await canvasPng(page, 24, 18, 'changed')
  const packB = await canvasPng(page, 16, 12, 'transparent-border')
  allMarkers.push(packAFile, packBFile, nonce)
  allSources.push(packA, packB)
  audit.setPhase('pack:process')
  await page.getByTestId('pack-file-input').setInputFiles([
    { name: packAFile, mimeType: 'image/png', buffer: packA },
    { name: packBFile, mimeType: 'image/png', buffer: packB },
  ])
  await page.evaluate(() =>
    (window as unknown as { memejpgSpritePack: { v1: { configure(input: unknown): unknown } } }).memejpgSpritePack.v1.configure({ maxWidth: 64, padding: 2 }),
  )
  const packStarted = await page.evaluate(() =>
    (window as unknown as { memejpgSpritePack: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgSpritePack.v1.process(),
  )
  expect(packStarted.ok).toBe(true)
  expect(packStarted.ok, 'packStarted process started').toBe(true)
  if (!packStarted.ok || !packStarted.value) throw new Error('packStarted process did not return a job')
  await waitForJob(page, 'memejpgSpritePack', packStarted.value.jobId)
  await clickDownload(page, 'pack-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('sprite-pack', 'pack:nav', 'pack:process')

  // 41. B14 exposure detector
  audit.setPhase('exposure:nav')
  await page.goto('/tools/exposure-detect?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgExposureDetect')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const exposureFile = `secret-exposure-${nonce}.png`
  const exposurePng = await canvasPng(page, 32, 24, 'changed')
  allMarkers.push(exposureFile, nonce)
  allSources.push(exposurePng)
  audit.setPhase('exposure:process')
  await page.getByTestId('exposure-file-input').setInputFiles({ name: exposureFile, mimeType: 'image/png', buffer: exposurePng })
  await page.evaluate(() =>
    (window as unknown as { memejpgExposureDetect: { v1: { configure(input: unknown): unknown } } }).memejpgExposureDetect.v1.configure({ low: 5, high: 250 }),
  )
  const exposureStarted = await page.evaluate(() =>
    (window as unknown as { memejpgExposureDetect: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgExposureDetect.v1.process(),
  )
  expect(exposureStarted.ok).toBe(true)
  expect(exposureStarted.ok, 'exposureStarted process started').toBe(true)
  if (!exposureStarted.ok || !exposureStarted.value) throw new Error('exposureStarted process did not return a job')
  await waitForJob(page, 'memejpgExposureDetect', exposureStarted.value.jobId)
  await clickDownload(page, 'exposure-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('exposure-detect', 'exposure:nav', 'exposure:process')

  // 42. B14 calibrated scale measurement
  audit.setPhase('scale:nav')
  await page.goto('/tools/scale-measure?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgScaleMeasure')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const scaleFile = `secret-scale-${nonce}.png`
  const scalePng = await canvasPng(page, 40, 30, 'changed')
  allMarkers.push(scaleFile, nonce)
  allSources.push(scalePng)
  audit.setPhase('scale:process')
  await page.getByTestId('scale-file-input').setInputFiles({ name: scaleFile, mimeType: 'image/png', buffer: scalePng })
  await page.evaluate(() =>
    (window as unknown as { memejpgScaleMeasure: { v1: { configure(input: unknown): unknown } } }).memejpgScaleMeasure.v1.configure({
      reference: { x1: 0, y1: 0, x2: 20, y2: 0 },
      unitLength: 20,
      unit: 'mm',
      segments: [{ name: 'line-1', x1: 0, y1: 0, x2: 10, y2: 0 }],
    }),
  )
  const scaleStarted = await page.evaluate(() =>
    (window as unknown as { memejpgScaleMeasure: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgScaleMeasure.v1.process(),
  )
  expect(scaleStarted.ok).toBe(true)
  expect(scaleStarted.ok, 'scaleStarted process started').toBe(true)
  if (!scaleStarted.ok || !scaleStarted.value) throw new Error('scaleStarted process did not return a job')
  await waitForJob(page, 'memejpgScaleMeasure', scaleStarted.value.jobId)
  await clickDownload(page, 'scale-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('scale-measure', 'scale:nav', 'scale:process')

  // 43. B15 percent-crop
  audit.setPhase('percentcrop:nav')
  await page.goto('/tools/percent-crop?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPercentCrop')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const percentFile = `secret-crop-${nonce}.png`
  const percentPng = await canvasPng(page, 24, 18, 'changed')
  allMarkers.push(percentFile, nonce)
  allSources.push(percentPng)
  audit.setPhase('percentcrop:process')
  await page.getByTestId('crop-file-input').setInputFiles({ name: percentFile, mimeType: 'image/png', buffer: percentPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgPercentCrop: { v1: { configure(input: unknown): unknown } } }).memejpgPercentCrop.v1.configure({ x: 25, y: 0, width: 50, height: 100 }),
  )
  const percentStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPercentCrop: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPercentCrop.v1.process(),
  )
  expect(percentStarted.ok).toBe(true)
  expect(percentStarted.ok, 'percentStarted process started').toBe(true)
  if (!percentStarted.ok || !percentStarted.value) throw new Error('percentStarted process did not return a job')
  await waitForJob(page, 'memejpgPercentCrop', percentStarted.value.jobId)
  await clickDownload(page, 'crop-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('percent-crop', 'percentcrop:nav', 'percentcrop:process')

  // 44. B15 channel-merge
  audit.setPhase('merge:nav')
  await page.goto('/tools/channel-merge?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgChannelMerge')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const mergeRed = `secret-r-${nonce}.png`
  const mergeGreen = `secret-g-${nonce}.png`
  const mergeBlue = `secret-b-${nonce}.png`
  const mergeR = await canvasPng(page, 20, 16, 'changed')
  const mergeG = await canvasPng(page, 20, 16, 'black')
  const mergeB = await canvasPng(page, 20, 16, 'transparent-border')
  allMarkers.push(mergeRed, mergeGreen, mergeBlue, nonce)
  allSources.push(mergeR, mergeG, mergeB)
  audit.setPhase('merge:process')
  await page.getByTestId('merge-file-input').setInputFiles([
    { name: mergeRed, mimeType: 'image/png', buffer: mergeR },
    { name: mergeGreen, mimeType: 'image/png', buffer: mergeG },
    { name: mergeBlue, mimeType: 'image/png', buffer: mergeB },
  ])
  await page.evaluate(() =>
    (window as unknown as { memejpgChannelMerge: { v1: { configure(input: unknown): unknown } } }).memejpgChannelMerge.v1.configure({ alpha: false }),
  )
  const mergeStarted = await page.evaluate(() =>
    (window as unknown as { memejpgChannelMerge: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgChannelMerge.v1.process(),
  )
  expect(mergeStarted.ok).toBe(true)
  expect(mergeStarted.ok, 'mergeStarted process started').toBe(true)
  if (!mergeStarted.ok || !mergeStarted.value) throw new Error('mergeStarted process did not return a job')
  await waitForJob(page, 'memejpgChannelMerge', mergeStarted.value.jobId)
  await clickDownload(page, 'merge-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('channel-merge', 'merge:nav', 'merge:process')

  // 45. B16 rotate-expand
  audit.setPhase('rotate:nav')
  await page.goto('/tools/rotate-expand?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgRotateExpand')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const rotateFile = `secret-rotate-${nonce}.png`
  const rotatePng = await canvasPng(page, 20, 12, 'changed')
  allMarkers.push(rotateFile, nonce)
  allSources.push(rotatePng)
  audit.setPhase('rotate:process')
  await page.getByTestId('rotate-file-input').setInputFiles({ name: rotateFile, mimeType: 'image/png', buffer: rotatePng })
  await page.evaluate(() =>
    (window as unknown as { memejpgRotateExpand: { v1: { configure(input: unknown): unknown } } }).memejpgRotateExpand.v1.configure({ angle: 30 }),
  )
  const rotateStarted = await page.evaluate(() =>
    (window as unknown as { memejpgRotateExpand: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgRotateExpand.v1.process(),
  )
  expect(rotateStarted.ok).toBe(true)
  expect(rotateStarted.ok, 'rotateStarted process started').toBe(true)
  if (!rotateStarted.ok || !rotateStarted.value) throw new Error('rotateStarted process did not return a job')
  await waitForJob(page, 'memejpgRotateExpand', rotateStarted.value.jobId)
  await clickDownload(page, 'rotate-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('rotate-expand', 'rotate:nav', 'rotate:process')

  // 46. B17 mask-coverage
  audit.setPhase('mask:nav')
  await page.goto('/tools/mask-coverage?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgMaskCoverage')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const maskFile = `secret-mask-${nonce}.png`
  const maskPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(maskFile, nonce)
  allSources.push(maskPng)
  audit.setPhase('mask:process')
  await page.getByTestId('mask-file-input').setInputFiles({ name: maskFile, mimeType: 'image/png', buffer: maskPng })
  const maskStarted = await page.evaluate(() =>
    (window as unknown as { memejpgMaskCoverage: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgMaskCoverage.v1.process(),
  )
  expect(maskStarted.ok).toBe(true)
  expect(maskStarted.ok, 'maskStarted process started').toBe(true)
  if (!maskStarted.ok || !maskStarted.value) throw new Error('maskStarted process did not return a job')
  await waitForJob(page, 'memejpgMaskCoverage', maskStarted.value.jobId)
  await clickDownload(page, 'mask-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('mask-coverage', 'mask:nav', 'mask:process')

  // 47. B18 median-denoise
  audit.setPhase('median:nav')
  await page.goto('/tools/median-denoise?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgMedianDenoise')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const medianFile = `secret-median-${nonce}.png`
  const medianPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(medianFile, nonce)
  allSources.push(medianPng)
  audit.setPhase('median:process')
  await page.getByTestId('median-file-input').setInputFiles({ name: medianFile, mimeType: 'image/png', buffer: medianPng })
  const medianStarted = await page.evaluate(() =>
    (window as unknown as { memejpgMedianDenoise: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgMedianDenoise.v1.process(),
  )
  expect(medianStarted.ok).toBe(true)
  expect(medianStarted.ok, 'medianStarted process started').toBe(true)
  if (!medianStarted.ok || !medianStarted.value) throw new Error('medianStarted process did not return a job')
  await waitForJob(page, 'memejpgMedianDenoise', medianStarted.value.jobId)
  await clickDownload(page, 'median-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('median-denoise', 'median:nav', 'median:process')

  // 48. B19 alpha-mask
  audit.setPhase('amask:nav')
  await page.goto('/tools/alpha-mask?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgAlphaMask')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const amaskBaseFile = `secret-amask-base-${nonce}.png`
  const amaskMaskFile = `secret-amask-mask-${nonce}.png`
  const amaskBasePng = await canvasPng(page, 20, 16, 'black')
  const amaskMaskPng = await canvasPng(page, 20, 16, 'white')
  allMarkers.push(amaskBaseFile, amaskMaskFile, nonce)
  allSources.push(amaskBasePng, amaskMaskPng)
  audit.setPhase('amask:process')
  await page.getByTestId('amask-file-input').setInputFiles([
    { name: amaskBaseFile, mimeType: 'image/png', buffer: amaskBasePng },
    { name: amaskMaskFile, mimeType: 'image/png', buffer: amaskMaskPng },
  ])
  const amaskStarted = await page.evaluate(() =>
    (window as unknown as { memejpgAlphaMask: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgAlphaMask.v1.process(),
  )
  expect(amaskStarted.ok).toBe(true)
  expect(amaskStarted.ok, 'amaskStarted process started').toBe(true)
  if (!amaskStarted.ok || !amaskStarted.value) throw new Error('amaskStarted process did not return a job')
  await waitForJob(page, 'memejpgAlphaMask', amaskStarted.value.jobId)
  await clickDownload(page, 'amask-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('alpha-mask', 'amask:nav', 'amask:process')

  // 49. B20 histogram-equalize
  audit.setPhase('histeq:nav')
  await page.goto('/tools/histogram-equalize?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgHistogramEqualize')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const histeqFile = `secret-histeq-${nonce}.png`
  const histeqPng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(histeqFile, nonce)
  allSources.push(histeqPng)
  audit.setPhase('histeq:process')
  await page.getByTestId('histeq-file-input').setInputFiles({ name: histeqFile, mimeType: 'image/png', buffer: histeqPng })
  const histeqStarted = await page.evaluate(() =>
    (window as unknown as { memejpgHistogramEqualize: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgHistogramEqualize.v1.process(),
  )
  expect(histeqStarted.ok).toBe(true)
  expect(histeqStarted.ok, 'histeqStarted process started').toBe(true)
  if (!histeqStarted.ok || !histeqStarted.value) throw new Error('histeqStarted process did not return a job')
  await waitForJob(page, 'memejpgHistogramEqualize', histeqStarted.value.jobId)
  await clickDownload(page, 'histeq-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('histogram-equalize', 'histeq:nav', 'histeq:process')

  // 50. B21 emboss
  audit.setPhase('emboss:nav')
  await page.goto('/tools/emboss?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgEmboss')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const embossFile = `secret-emboss-${nonce}.png`
  const embossPng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(embossFile, nonce)
  allSources.push(embossPng)
  audit.setPhase('emboss:process')
  await page.getByTestId('emboss-file-input').setInputFiles({ name: embossFile, mimeType: 'image/png', buffer: embossPng })
  const embossStarted = await page.evaluate(() =>
    (window as unknown as { memejpgEmboss: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgEmboss.v1.process(),
  )
  expect(embossStarted.ok).toBe(true)
  expect(embossStarted.ok, 'embossStarted process started').toBe(true)
  if (!embossStarted.ok || !embossStarted.value) throw new Error('embossStarted process did not return a job')
  await waitForJob(page, 'memejpgEmboss', embossStarted.value.jobId)
  await clickDownload(page, 'emboss-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('emboss', 'emboss:nav', 'emboss:process')

  // 51. B22 connected-components
  audit.setPhase('components:nav')
  await page.goto('/tools/connected-components?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgConnectedComponents')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const componentsFile = `secret-components-${nonce}.png`
  const componentsPng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(componentsFile, nonce)
  allSources.push(componentsPng)
  audit.setPhase('components:process')
  await page.getByTestId('components-file-input').setInputFiles({ name: componentsFile, mimeType: 'image/png', buffer: componentsPng })
  const componentsStarted = await page.evaluate(() =>
    (window as unknown as { memejpgConnectedComponents: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgConnectedComponents.v1.process(),
  )
  expect(componentsStarted.ok).toBe(true)
  expect(componentsStarted.ok, 'componentsStarted process started').toBe(true)
  if (!componentsStarted.ok || !componentsStarted.value) throw new Error('componentsStarted process did not return a job')
  await waitForJob(page, 'memejpgConnectedComponents', componentsStarted.value.jobId)
  await clickDownload(page, 'components-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('connected-components', 'components:nav', 'components:process')

  // 52. B23 dither
  audit.setPhase('dither:nav')
  await page.goto('/tools/dither?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgDither')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const ditherFile = `secret-dither-${nonce}.png`
  const ditherPng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(ditherFile, nonce)
  allSources.push(ditherPng)
  audit.setPhase('dither:process')
  await page.getByTestId('dither-file-input').setInputFiles({ name: ditherFile, mimeType: 'image/png', buffer: ditherPng })
  const ditherStarted = await page.evaluate(() =>
    (window as unknown as { memejpgDither: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgDither.v1.process(),
  )
  expect(ditherStarted.ok).toBe(true)
  expect(ditherStarted.ok, 'ditherStarted process started').toBe(true)
  if (!ditherStarted.ok || !ditherStarted.value) throw new Error('ditherStarted process did not return a job')
  await waitForJob(page, 'memejpgDither', ditherStarted.value.jobId)
  await clickDownload(page, 'dither-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('dither', 'dither:nav', 'dither:process')

  // 53. B24 clahe
  audit.setPhase('clahe:nav')
  await page.goto('/tools/clahe?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgClahe')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const claheFile = `secret-clahe-${nonce}.png`
  const clahePng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(claheFile, nonce)
  allSources.push(clahePng)
  audit.setPhase('clahe:process')
  await page.getByTestId('clahe-file-input').setInputFiles({ name: claheFile, mimeType: 'image/png', buffer: clahePng })
  const claheStarted = await page.evaluate(() =>
    (window as unknown as { memejpgClahe: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgClahe.v1.process(),
  )
  expect(claheStarted.ok).toBe(true)
  expect(claheStarted.ok, 'claheStarted process started').toBe(true)
  if (!claheStarted.ok || !claheStarted.value) throw new Error('claheStarted process did not return a job')
  await waitForJob(page, 'memejpgClahe', claheStarted.value.jobId)
  await clickDownload(page, 'clahe-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('clahe', 'clahe:nav', 'clahe:process')

  // 54. B25 exact SHA-256 duplicate dedupe (two selected names sharing identical raw bytes)
  audit.setPhase('dedupe:nav')
  await page.goto('/tools/sha256-dedupe?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgSha256Dedupe')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const dedupeFile = `secret-dedupe-${nonce}.png`
  const dedupeCopy = `secret-dedupe-copy-${nonce}.png`
  const dedupePng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(dedupeFile, dedupeCopy, nonce)
  allSources.push(dedupePng)
  audit.setPhase('dedupe:process')
  await page.getByTestId('dedupe-file-input').setInputFiles([
    { name: dedupeFile, mimeType: 'image/png', buffer: dedupePng },
    { name: dedupeCopy, mimeType: 'image/png', buffer: dedupePng },
  ])
  const dedupeStarted = await page.evaluate(() =>
    (window as unknown as { memejpgSha256Dedupe: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgSha256Dedupe.v1.process(),
  )
  expect(dedupeStarted.ok).toBe(true)
  expect(dedupeStarted.ok, 'dedupeStarted process started').toBe(true)
  if (!dedupeStarted.ok || !dedupeStarted.value) throw new Error('dedupeStarted process did not return a job')
  await waitForJob(page, 'memejpgSha256Dedupe', dedupeStarted.value.jobId)
  await clickDownload(page, 'dedupe-download-json')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('sha256-dedupe', 'dedupe:nav', 'dedupe:process')

  // 55. B26 warp-polar (Cartesian -> linear polar, transparent boundary)
  audit.setPhase('polar:nav')
  await page.goto('/tools/warp-polar?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgWarpPolar')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const polarFile = `secret-polar-${nonce}.png`
  const polarPng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(polarFile, nonce)
  allSources.push(polarPng)
  audit.setPhase('polar:process')
  await page.getByTestId('polar-file-input').setInputFiles({ name: polarFile, mimeType: 'image/png', buffer: polarPng })
  const polarStarted = await page.evaluate(() =>
    (window as unknown as { memejpgWarpPolar: { v1: { process(input: { config: { outWidth: number; outHeight: number } }): { ok: boolean; value?: { jobId: string } } } } }).memejpgWarpPolar.v1.process({ config: { outWidth: 32, outHeight: 16 } }),
  )
  expect(polarStarted.ok).toBe(true)
  expect(polarStarted.ok, 'polarStarted process started').toBe(true)
  if (!polarStarted.ok || !polarStarted.value) throw new Error('polarStarted process did not return a job')
  await waitForJob(page, 'memejpgWarpPolar', polarStarted.value.jobId)
  await clickDownload(page, 'polar-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('warp-polar', 'polar:nav', 'polar:process')

  // 56. B26 cmyk-separation (four grayscale ink channel PNGs + ZIP)
  audit.setPhase('cmyk:nav')
  await page.goto('/tools/cmyk-separation?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgCmykSeparation')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const cmykFile = `secret-cmyk-${nonce}.png`
  const cmykPng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(cmykFile, nonce)
  allSources.push(cmykPng)
  audit.setPhase('cmyk:process')
  await page.getByTestId('cmyk-file-input').setInputFiles({ name: cmykFile, mimeType: 'image/png', buffer: cmykPng })
  const cmykStarted = await page.evaluate(() =>
    (window as unknown as { memejpgCmykSeparation: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgCmykSeparation.v1.process(),
  )
  expect(cmykStarted.ok).toBe(true)
  expect(cmykStarted.ok, 'cmykStarted process started').toBe(true)
  if (!cmykStarted.ok || !cmykStarted.value) throw new Error('cmykStarted process did not return a job')
  await waitForJob(page, 'memejpgCmykSeparation', cmykStarted.value.jobId)
  await clickDownload(page, 'cmyk-download-zip')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('cmyk-separation', 'cmyk:nav', 'cmyk:process')

  // 57. B26 damaged-detect (actual browser decode batch report JSON/CSV)
  audit.setPhase('damage:nav')
  await page.goto('/tools/damaged-detect?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgDamagedDetect')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const damageFile = `secret-damage-${nonce}.png`
  const damagePng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(damageFile, nonce)
  allSources.push(damagePng)
  audit.setPhase('damage:process')
  await page.getByTestId('damage-file-input').setInputFiles({ name: damageFile, mimeType: 'image/png', buffer: damagePng })
  const damageStarted = await page.evaluate(() =>
    (window as unknown as { memejpgDamagedDetect: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgDamagedDetect.v1.process(),
  )
  expect(damageStarted.ok).toBe(true)
  expect(damageStarted.ok, 'damageStarted process started').toBe(true)
  if (!damageStarted.ok || !damageStarted.value) throw new Error('damageStarted process did not return a job')
  await waitForJob(page, 'memejpgDamagedDetect', damageStarted.value.jobId)
  await clickDownload(page, 'damage-download-json')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('damaged-detect', 'damage:nav', 'damage:process')

  // 58. B27 levels (manual levels mapping + real histogram)
  audit.setPhase('levels:nav')
  await page.goto('/tools/levels?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgLevels')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const levelsFile = `secret-levels-${nonce}.png`
  const levelsPng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(levelsFile, nonce)
  allSources.push(levelsPng)
  audit.setPhase('levels:process')
  await page.getByTestId('levels-file-input').setInputFiles({ name: levelsFile, mimeType: 'image/png', buffer: levelsPng })
  const levelsStarted = await page.evaluate(() =>
    (window as unknown as { memejpgLevels: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgLevels.v1.process(),
  )
  expect(levelsStarted.ok).toBe(true)
  expect(levelsStarted.ok, 'levelsStarted process started').toBe(true)
  if (!levelsStarted.ok || !levelsStarted.value) throw new Error('levelsStarted process did not return a job')
  await waitForJob(page, 'memejpgLevels', levelsStarted.value.jobId)
  await clickDownload(page, 'levels-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('levels', 'levels:nav', 'levels:process')

  // 59. B27 defringe (trusted opaque neighbor edge color cleanup + before/after)
  audit.setPhase('defringe:nav')
  await page.goto('/tools/defringe?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgDefringe')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const defringeFile = `secret-defringe-${nonce}.png`
  const defringePng = await canvasPng(page, 20, 16, '#446688')
  allMarkers.push(defringeFile, nonce)
  allSources.push(defringePng)
  audit.setPhase('defringe:process')
  await page.getByTestId('defringe-file-input').setInputFiles({ name: defringeFile, mimeType: 'image/png', buffer: defringePng })
  const defringeStarted = await page.evaluate(() =>
    (window as unknown as { memejpgDefringe: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgDefringe.v1.process(),
  )
  expect(defringeStarted.ok).toBe(true)
  expect(defringeStarted.ok, 'defringeStarted process started').toBe(true)
  if (!defringeStarted.ok || !defringeStarted.value) throw new Error('defringeStarted process did not return a job')
  await waitForJob(page, 'memejpgDefringe', defringeStarted.value.jobId)
  await clickDownload(page, 'defringe-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('defringe', 'defringe:nav', 'defringe:process')

  // 60. B27 template-match (same-scale NCC report + marked PNG)
  audit.setPhase('match:nav')
  await page.goto('/tools/template-match?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgTemplateMatch')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const matchImageFile = `secret-match-image-${nonce}.png`
  const matchTemplateFile = `secret-match-template-${nonce}.png`
  const matchImagePng = await canvasPng(page, 20, 16, '#446688')
  const matchTemplatePng = await canvasPng(page, 6, 6, '#446688')
  allMarkers.push(matchImageFile, matchTemplateFile, nonce)
  allSources.push(matchImagePng, matchTemplatePng)
  audit.setPhase('match:process')
  await page.getByTestId('match-file-input').setInputFiles([
    { name: matchImageFile, mimeType: 'image/png', buffer: matchImagePng },
    { name: matchTemplateFile, mimeType: 'image/png', buffer: matchTemplatePng },
  ])
  const matchStarted = await page.evaluate(() =>
    (window as unknown as { memejpgTemplateMatch: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgTemplateMatch.v1.process(),
  )
  expect(matchStarted.ok).toBe(true)
  expect(matchStarted.ok, 'matchStarted process started').toBe(true)
  if (!matchStarted.ok || !matchStarted.value) throw new Error('matchStarted process did not return a job')
  await waitForJob(page, 'memejpgTemplateMatch', matchStarted.value.jobId)
  await clickDownload(page, 'match-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('template-match', 'match:nav', 'match:process')

  // 61. B28 edge-detect (Canny-style opaque edge map)
  audit.setPhase('edge:nav')
  await page.goto('/tools/edge-detect?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgEdgeDetect')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const edgeFile = `secret-edge-${nonce}.png`
  const edgePng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(edgeFile, nonce)
  allSources.push(edgePng)
  audit.setPhase('edge:process')
  await page.getByTestId('edge-file-input').setInputFiles({ name: edgeFile, mimeType: 'image/png', buffer: edgePng })
  const edgeStarted = await page.evaluate(() =>
    (window as unknown as { memejpgEdgeDetect: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgEdgeDetect.v1.process(),
  )
  expect(edgeStarted.ok).toBe(true)
  expect(edgeStarted.ok, 'edgeStarted process started').toBe(true)
  if (!edgeStarted.ok || !edgeStarted.value) throw new Error('edgeStarted process did not return a job')
  await waitForJob(page, 'memejpgEdgeDetect', edgeStarted.value.jobId)
  await clickDownload(page, 'edge-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('edge-detect', 'edge:nav', 'edge:process')

  // 62. B28 alpha-shadow (alpha-derived drop shadow PNG)
  audit.setPhase('shadow:nav')
  await page.goto('/tools/alpha-shadow?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgAlphaShadow')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const shadowFile = `secret-shadow-${nonce}.png`
  const shadowPng = await canvasPng(page, 20, 16, 'transparent-border')
  allMarkers.push(shadowFile, nonce)
  allSources.push(shadowPng)
  audit.setPhase('shadow:process')
  await page.getByTestId('shadow-file-input').setInputFiles({ name: shadowFile, mimeType: 'image/png', buffer: shadowPng })
  const shadowStarted = await page.evaluate(() =>
    (window as unknown as { memejpgAlphaShadow: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgAlphaShadow.v1.process(),
  )
  expect(shadowStarted.ok).toBe(true)
  expect(shadowStarted.ok, 'shadowStarted process started').toBe(true)
  if (!shadowStarted.ok || !shadowStarted.value) throw new Error('shadowStarted process did not return a job')
  await waitForJob(page, 'memejpgAlphaShadow', shadowStarted.value.jobId)
  await clickDownload(page, 'shadow-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('alpha-shadow', 'shadow:nav', 'shadow:process')

  // 63. B28 ssim (local map PNG + verification JSON)
  audit.setPhase('ssim:nav')
  await page.goto('/tools/ssim?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgSsim')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const ssimFileA = `secret-ssim-a-${nonce}.png`
  const ssimFileB = `secret-ssim-b-${nonce}.png`
  const ssimPngA = await canvasPng(page, 20, 16, '#446688')
  const ssimPngB = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(ssimFileA, ssimFileB, nonce)
  allSources.push(ssimPngA, ssimPngB)
  audit.setPhase('ssim:process')
  await page.getByTestId('ssim-file-input').setInputFiles([
    { name: ssimFileA, mimeType: 'image/png', buffer: ssimPngA },
    { name: ssimFileB, mimeType: 'image/png', buffer: ssimPngB },
  ])
  const ssimStarted = await page.evaluate(() =>
    (window as unknown as { memejpgSsim: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgSsim.v1.process(),
  )
  expect(ssimStarted.ok).toBe(true)
  expect(ssimStarted.ok, 'ssimStarted process started').toBe(true)
  if (!ssimStarted.ok || !ssimStarted.value) throw new Error('ssimStarted process did not return a job')
  await waitForJob(page, 'memejpgSsim', ssimStarted.value.jobId)
  await clickDownload(page, 'ssim-download')
  await clickDownload(page, 'ssim-download-json')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('ssim', 'ssim:nav', 'ssim:process')

  // 64. B29 perspective-straighten (automatic border detection + inverse homography PNG)
  audit.setPhase('straighten:nav')
  await page.goto('/tools/perspective-straighten?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPerspectiveStraighten')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const straightenFile = `secret-straighten-${nonce}.png`
  const straightenPng = await canvasPng(page, 40, 32, 'document')
  allMarkers.push(straightenFile, nonce)
  allSources.push(straightenPng)
  audit.setPhase('straighten:process')
  await page.getByTestId('straighten-file-input').setInputFiles({ name: straightenFile, mimeType: 'image/png', buffer: straightenPng })
  const straightenStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPerspectiveStraighten: { v1: { process(input?: unknown): { ok: boolean; value?: { jobId: string } } } } }).memejpgPerspectiveStraighten.v1.process({
      config: { corners: [{ x: 0.05, y: 0.05 }, { x: 0.95, y: 0.05 }, { x: 0.95, y: 0.95 }, { x: 0.05, y: 0.95 }], outputWidth: 20, outputHeight: 16 },
    }),
  )
  expect(straightenStarted.ok).toBe(true)
  expect(straightenStarted.ok, 'straightenStarted process started').toBe(true)
  if (!straightenStarted.ok || !straightenStarted.value) throw new Error('straightenStarted process did not return a job')
  await waitForJob(page, 'memejpgPerspectiveStraighten', straightenStarted.value.jobId)
  await clickDownload(page, 'straighten-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('perspective-straighten', 'straighten:nav', 'straighten:process')

  // 65. B29 mask-composite (three equal-size inputs with straight-alpha source-over PNG)
  audit.setPhase('maskcomp:nav')
  await page.goto('/tools/mask-composite?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgMaskComposite')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const maskFgFile = `secret-mask-fg-${nonce}.png`
  const maskBgFile = `secret-mask-bg-${nonce}.png`
  const maskMaskFile = `secret-mask-mask-${nonce}.png`
  const maskFgPng = await canvasPng(page, 20, 16, 'changed')
  const maskBgPng = await canvasPng(page, 20, 16, 'black')
  const maskMaskPng = await canvasPng(page, 20, 16, 'mask-white')
  allMarkers.push(maskFgFile, maskBgFile, maskMaskFile, nonce)
  allSources.push(maskFgPng, maskBgPng, maskMaskPng)
  audit.setPhase('maskcomp:process')
  await page.getByTestId('maskcomp-file-input').setInputFiles([
    { name: maskFgFile, mimeType: 'image/png', buffer: maskFgPng },
    { name: maskBgFile, mimeType: 'image/png', buffer: maskBgPng },
    { name: maskMaskFile, mimeType: 'image/png', buffer: maskMaskPng },
  ])
  const maskCompStarted = await page.evaluate(() =>
    (window as unknown as { memejpgMaskComposite: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgMaskComposite.v1.process(),
  )
  expect(maskCompStarted.ok).toBe(true)
  expect(maskCompStarted.ok, 'maskCompStarted process started').toBe(true)
  if (!maskCompStarted.ok || !maskCompStarted.value) throw new Error('maskCompStarted process did not return a job')
  await waitForJob(page, 'memejpgMaskComposite', maskCompStarted.value.jobId)
  await clickDownload(page, 'maskcomp-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('mask-composite', 'maskcomp:nav', 'maskcomp:process')

  // 66. B29 phash-group (local perceptual hashes and JSON grouping report)
  audit.setPhase('phash:nav')
  await page.goto('/tools/phash-group?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPhashGroup')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const phashFileA = `secret-phash-a-${nonce}.png`
  const phashFileB = `secret-phash-b-${nonce}.png`
  const phashPngA = await canvasPng(page, 20, 16, 'changed')
  const phashPngB = await canvasPng(page, 20, 16, 'black')
  allMarkers.push(phashFileA, phashFileB, nonce)
  allSources.push(phashPngA, phashPngB)
  audit.setPhase('phash:process')
  await page.getByTestId('phash-file-input').setInputFiles([
    { name: phashFileA, mimeType: 'image/png', buffer: phashPngA },
    { name: phashFileB, mimeType: 'image/png', buffer: phashPngB },
  ])
  const phashStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPhashGroup: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPhashGroup.v1.process(),
  )
  expect(phashStarted.ok).toBe(true)
  expect(phashStarted.ok, 'phashStarted process started').toBe(true)
  if (!phashStarted.ok || !phashStarted.value) throw new Error('phashStarted process did not return a job')
  await waitForJob(page, 'memejpgPhashGroup', phashStarted.value.jobId)
  await clickDownload(page, 'phash-download-json')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('phash-group', 'phash:nav', 'phash:process')

  // 67. B30 responsive-pack (multi-width ZIP + picture/srcset HTML)
  audit.setPhase('resp:nav')
  await page.goto('/tools/responsive-pack?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgResponsivePack')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const respFile = `secret-resp-${nonce}.png`
  const respPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(respFile, nonce)
  allSources.push(respPng)
  audit.setPhase('resp:process')
  await page.getByTestId('resp-file-input').setInputFiles({ name: respFile, mimeType: 'image/png', buffer: respPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgResponsivePack: { v1: { configure(x: unknown): unknown } } }).memejpgResponsivePack.v1.configure({ widths: [10, 20], format: 'png' }),
  )
  const respStarted = await page.evaluate(() =>
    (window as unknown as { memejpgResponsivePack: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgResponsivePack.v1.process(),
  )
  expect(respStarted.ok).toBe(true)
  expect(respStarted.ok, 'respStarted process started').toBe(true)
  if (!respStarted.ok || !respStarted.value) throw new Error('respStarted process did not return a job')
  await waitForJob(page, 'memejpgResponsivePack', respStarted.value.jobId)
  await clickDownload(page, 'resp-download-zip')
  await clickDownload(page, 'resp-download-html')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('responsive-pack', 'resp:nav', 'resp:process')

  // 68. B30 deskew (manual fallback affine correction to keep the privacy fixture deterministic)
  audit.setPhase('deskew:nav')
  await page.goto('/tools/deskew?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgDeskew')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const deskewFile = `secret-deskew-${nonce}.png`
  const deskewPng = await canvasPng(page, 40, 32, 'document')
  allMarkers.push(deskewFile, nonce)
  allSources.push(deskewPng)
  audit.setPhase('deskew:process')
  await page.getByTestId('deskew-file-input').setInputFiles({ name: deskewFile, mimeType: 'image/png', buffer: deskewPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgDeskew: { v1: { configure(x: unknown): unknown } } }).memejpgDeskew.v1.configure({ auto: false, angle: 1.5, background: '#ffffff' }),
  )
  const deskewStarted = await page.evaluate(() =>
    (window as unknown as { memejpgDeskew: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgDeskew.v1.process(),
  )
  expect(deskewStarted.ok).toBe(true)
  expect(deskewStarted.ok, 'deskewStarted process started').toBe(true)
  if (!deskewStarted.ok || !deskewStarted.value) throw new Error('deskewStarted process did not return a job')
  await waitForJob(page, 'memejpgDeskew', deskewStarted.value.jobId)
  await clickDownload(page, 'deskew-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('deskew', 'deskew:nav', 'deskew:process')

  // 69. B30 posterize (per-channel levels PNG)
  audit.setPhase('posterize:nav')
  await page.goto('/tools/posterize?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPosterize')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const posterizeFile = `secret-posterize-${nonce}.png`
  const posterizePng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(posterizeFile, nonce)
  allSources.push(posterizePng)
  audit.setPhase('posterize:process')
  await page.getByTestId('posterize-file-input').setInputFiles({ name: posterizeFile, mimeType: 'image/png', buffer: posterizePng })
  const posterizeStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPosterize: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPosterize.v1.process(),
  )
  expect(posterizeStarted.ok).toBe(true)
  expect(posterizeStarted.ok, 'posterizeStarted process started').toBe(true)
  if (!posterizeStarted.ok || !posterizeStarted.value) throw new Error('posterizeStarted process did not return a job')
  await waitForJob(page, 'memejpgPosterize', posterizeStarted.value.jobId)
  await clickDownload(page, 'posterize-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('posterize', 'posterize:nav', 'posterize:process')

  // 70. B31 multipage-tiff (ordered two-page uncompressed TIFF)
  audit.setPhase('tiff:nav')
  await page.goto('/tools/multipage-tiff?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgMultipageTiff')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const tiffFileA = `secret-tiff-${nonce}-a.png`
  const tiffFileB = `secret-tiff-${nonce}-b.png`
  const tiffPngA = await canvasPng(page, 12, 8, 'changed')
  const tiffPngB = await canvasPng(page, 10, 6, 'transparent-border')
  allMarkers.push(tiffFileA, tiffFileB, nonce)
  allSources.push(tiffPngA, tiffPngB)
  audit.setPhase('tiff:process')
  await page.getByTestId('tiff-file-input').setInputFiles([
    { name: tiffFileA, mimeType: 'image/png', buffer: tiffPngA },
    { name: tiffFileB, mimeType: 'image/png', buffer: tiffPngB },
  ])
  const tiffStarted = await page.evaluate(() =>
    (window as unknown as { memejpgMultipageTiff: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgMultipageTiff.v1.process(),
  )
  expect(tiffStarted.ok).toBe(true)
  expect(tiffStarted.ok, 'tiffStarted process started').toBe(true)
  if (!tiffStarted.ok || !tiffStarted.value) throw new Error('tiffStarted process did not return a job')
  await waitForJob(page, 'memejpgMultipageTiff', tiffStarted.value.jobId)
  await clickDownload(page, 'tiff-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('multipage-tiff', 'tiff:nav', 'tiff:process')

  // 71. B31 oil-paint (luminance-bucket painterly PNG)
  audit.setPhase('oil:nav')
  await page.goto('/tools/oil-paint?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgOilPaint')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const oilFile = `secret-oil-${nonce}.png`
  const oilPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(oilFile, nonce)
  allSources.push(oilPng)
  audit.setPhase('oil:process')
  await page.getByTestId('oil-file-input').setInputFiles({ name: oilFile, mimeType: 'image/png', buffer: oilPng })
  const oilStarted = await page.evaluate(() =>
    (window as unknown as { memejpgOilPaint: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgOilPaint.v1.process(),
  )
  expect(oilStarted.ok).toBe(true)
  expect(oilStarted.ok, 'oilStarted process started').toBe(true)
  if (!oilStarted.ok || !oilStarted.value) throw new Error('oilStarted process did not return a job')
  await waitForJob(page, 'memejpgOilPaint', oilStarted.value.jobId)
  await clickDownload(page, 'oil-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('oil-paint', 'oil:nav', 'oil:process')

  // 72. B31 reflection (expanded-canvas fading mirror PNG)
  audit.setPhase('reflect:nav')
  await page.goto('/tools/reflection?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgReflection')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const reflectFile = `secret-reflect-${nonce}.png`
  const reflectPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(reflectFile, nonce)
  allSources.push(reflectPng)
  audit.setPhase('reflect:process')
  await page.getByTestId('reflect-file-input').setInputFiles({ name: reflectFile, mimeType: 'image/png', buffer: reflectPng })
  const reflectStarted = await page.evaluate(() =>
    (window as unknown as { memejpgReflection: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgReflection.v1.process(),
  )
  expect(reflectStarted.ok).toBe(true)
  expect(reflectStarted.ok, 'reflectStarted process started').toBe(true)
  if (!reflectStarted.ok || !reflectStarted.value) throw new Error('reflectStarted process did not return a job')
  await waitForJob(page, 'memejpgReflection', reflectStarted.value.jobId)
  await clickDownload(page, 'reflect-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('reflection', 'reflect:nav', 'reflect:process')

  // 73. B32 images-to-pdf (ordered two-page PDF with sanitized embedded JPEG)
  audit.setPhase('pdf:nav')
  await page.goto('/tools/images-to-pdf?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgImagesToPdf')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const pdfFileA = `secret-pdf-${nonce}-a.png`
  const pdfFileB = `secret-pdf-${nonce}-b.png`
  const pdfPngA = await canvasPng(page, 16, 12, 'changed')
  const pdfPngB = await canvasPng(page, 12, 16, 'transparent-border')
  allMarkers.push(pdfFileA, pdfFileB, nonce)
  allSources.push(pdfPngA, pdfPngB)
  audit.setPhase('pdf:process')
  await page.getByTestId('pdf-file-input').setInputFiles([
    { name: pdfFileA, mimeType: 'image/png', buffer: pdfPngA },
    { name: pdfFileB, mimeType: 'image/png', buffer: pdfPngB },
  ])
  await page.evaluate(() =>
    (window as unknown as { memejpgImagesToPdf: { v1: { configure(x: unknown): unknown } } }).memejpgImagesToPdf.v1.configure({ pageSize: 'a4', orientation: 'portrait', marginMm: 10, quality: 0.9 }),
  )
  const pdfStarted = await page.evaluate(() =>
    (window as unknown as { memejpgImagesToPdf: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgImagesToPdf.v1.process(),
  )
  expect(pdfStarted.ok).toBe(true)
  expect(pdfStarted.ok, 'pdfStarted process started').toBe(true)
  if (!pdfStarted.ok || !pdfStarted.value) throw new Error('pdfStarted process did not return a job')
  await waitForJob(page, 'memejpgImagesToPdf', pdfStarted.value.jobId)
  await clickDownload(page, 'pdf-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('images-to-pdf', 'pdf:nav', 'pdf:process')

  // 74. B32 alpha-feather (alpha-only Gaussian contour PNG)
  audit.setPhase('feather:nav')
  await page.goto('/tools/alpha-feather?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgAlphaFeather')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const featherFile = `secret-feather-${nonce}.png`
  const featherPng = await canvasPng(page, 24, 20, 'transparent-border')
  allMarkers.push(featherFile, nonce)
  allSources.push(featherPng)
  audit.setPhase('feather:process')
  await page.getByTestId('feather-file-input').setInputFiles({ name: featherFile, mimeType: 'image/png', buffer: featherPng })
  const featherStarted = await page.evaluate(() =>
    (window as unknown as { memejpgAlphaFeather: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgAlphaFeather.v1.process(),
  )
  expect(featherStarted.ok).toBe(true)
  expect(featherStarted.ok, 'featherStarted process started').toBe(true)
  if (!featherStarted.ok || !featherStarted.value) throw new Error('featherStarted process did not return a job')
  await waitForJob(page, 'memejpgAlphaFeather', featherStarted.value.jobId)
  await clickDownload(page, 'feather-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('alpha-feather', 'feather:nav', 'feather:process')

  // 75. B32 adaptive-threshold (local Gaussian threshold black/white PNG)
  audit.setPhase('adaptive:nav')
  await page.goto('/tools/adaptive-threshold?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgAdaptiveThreshold')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const adaptiveFile = `secret-adaptive-${nonce}.png`
  const adaptivePng = await canvasPng(page, 24, 20, 'changed')
  allMarkers.push(adaptiveFile, nonce)
  allSources.push(adaptivePng)
  audit.setPhase('adaptive:process')
  await page.getByTestId('adaptive-file-input').setInputFiles({ name: adaptiveFile, mimeType: 'image/png', buffer: adaptivePng })
  const adaptiveStarted = await page.evaluate(() =>
    (window as unknown as { memejpgAdaptiveThreshold: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgAdaptiveThreshold.v1.process(),
  )
  expect(adaptiveStarted.ok).toBe(true)
  expect(adaptiveStarted.ok, 'adaptiveStarted process started').toBe(true)
  if (!adaptiveStarted.ok || !adaptiveStarted.value) throw new Error('adaptiveStarted process did not return a job')
  await waitForJob(page, 'memejpgAdaptiveThreshold', adaptiveStarted.value.jobId)
  await clickDownload(page, 'adaptive-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('adaptive-threshold', 'adaptive:nav', 'adaptive:process')

  // 76. B33 tiff-split (classic multi-page TIFF to PNG ZIP)
  audit.setPhase('tiffsplit:nav')
  await page.goto('/tools/tiff-split?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgTiffSplit')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const tiffsplitFile = `secret-tiffsplit-${nonce}.tiff`
  const tiffsplitBytes = Buffer.from('SUkqAAgAAAALAAABBAABAAAAAgAAAAEBBAABAAAAAQAAAAIBAwAEAAAAkgAAAAMBAwABAAAAAQAAAAYBAwABAAAAAgAAABEBBAABAAAAmgAAABUBAwABAAAABAAAABYBBAABAAAAAQAAABcBBAABAAAACAAAABwBAwABAAAAAQAAAFIBAwABAAAAAgAAAAAAAAAIAAgACAAIAP8AAP8A/wCA', 'base64')
  allMarkers.push(tiffsplitFile, nonce)
  allSources.push(tiffsplitBytes)
  audit.setPhase('tiffsplit:process')
  await page.getByTestId('tiffsplit-file-input').setInputFiles({ name: tiffsplitFile, mimeType: 'image/tiff', buffer: tiffsplitBytes })
  const tiffsplitStarted = await page.evaluate(() =>
    (window as unknown as { memejpgTiffSplit: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgTiffSplit.v1.process(),
  )
  expect(tiffsplitStarted.ok).toBe(true)
  expect(tiffsplitStarted.ok, 'tiffsplitStarted process started').toBe(true)
  if (!tiffsplitStarted.ok || !tiffsplitStarted.value) throw new Error('tiffsplitStarted process did not return a job')
  await waitForJob(page, 'memejpgTiffSplit', tiffsplitStarted.value.jobId)
  await clickDownload(page, 'tiffsplit-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('tiff-split', 'tiffsplit:nav', 'tiffsplit:process')

  // 77. B33 motion-blur (directional linear premultiplied blur PNG)
  audit.setPhase('motion:nav')
  await page.goto('/tools/motion-blur?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgMotionBlur')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const motionFile = `secret-motion-${nonce}.png`
  const motionPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(motionFile, nonce)
  allSources.push(motionPng)
  audit.setPhase('motion:process')
  await page.getByTestId('motion-file-input').setInputFiles({ name: motionFile, mimeType: 'image/png', buffer: motionPng })
  const motionStarted = await page.evaluate(() =>
    (window as unknown as { memejpgMotionBlur: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgMotionBlur.v1.process(),
  )
  expect(motionStarted.ok).toBe(true)
  expect(motionStarted.ok, 'motionStarted process started').toBe(true)
  if (!motionStarted.ok || !motionStarted.value) throw new Error('motionStarted process did not return a job')
  await waitForJob(page, 'memejpgMotionBlur', motionStarted.value.jobId)
  await clickDownload(page, 'motion-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('motion-blur', 'motion:nav', 'motion:process')

  // 78. B33 sketch (pencil sketch PNG)
  audit.setPhase('sketch:nav')
  await page.goto('/tools/sketch?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgSketch')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const sketchFile = `secret-sketch-${nonce}.png`
  const sketchPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(sketchFile, nonce)
  allSources.push(sketchPng)
  audit.setPhase('sketch:process')
  await page.getByTestId('sketch-file-input').setInputFiles({ name: sketchFile, mimeType: 'image/png', buffer: sketchPng })
  const sketchStarted = await page.evaluate(() =>
    (window as unknown as { memejpgSketch: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgSketch.v1.process(),
  )
  expect(sketchStarted.ok).toBe(true)
  expect(sketchStarted.ok, 'sketchStarted process started').toBe(true)
  if (!sketchStarted.ok || !sketchStarted.value) throw new Error('sketchStarted process did not return a job')
  await waitForJob(page, 'memejpgSketch', sketchStarted.value.jobId)
  await clickDownload(page, 'sketch-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('sketch', 'sketch:nav', 'sketch:process')

  // 79. B34 png-palette-quantize (real indexed-color PNG)
  audit.setPhase('quant:nav')
  await page.goto('/tools/png-palette-quantize?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPngPaletteQuantize')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const quantFile = `secret-quant-${nonce}.png`
  const quantPng = await canvasPng(page, 20, 16, 'transparent-border')
  allMarkers.push(quantFile, nonce)
  allSources.push(quantPng)
  audit.setPhase('quant:process')
  await page.getByTestId('quant-file-input').setInputFiles({ name: quantFile, mimeType: 'image/png', buffer: quantPng })
  const quantStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPngPaletteQuantize: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPngPaletteQuantize.v1.process(),
  )
  expect(quantStarted.ok).toBe(true)
  expect(quantStarted.ok, 'quantStarted process started').toBe(true)
  if (!quantStarted.ok || !quantStarted.value) throw new Error('quantStarted process did not return a job')
  await waitForJob(page, 'memejpgPngPaletteQuantize', quantStarted.value.jobId)
  await clickDownload(page, 'quant-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('png-palette-quantize', 'quant:nav', 'quant:process')

  // 80. B34 frames-to-gif (ordered equal-size frames into animated GIF89a)
  audit.setPhase('gifseq:nav')
  await page.goto('/tools/frames-to-gif?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgFramesToGif')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const gifseqFileA = `secret-gifseq-a-${nonce}.png`
  const gifseqFileB = `secret-gifseq-b-${nonce}.png`
  const gifseqA = await canvasPng(page, 20, 16, 'changed')
  const gifseqB = await canvasPng(page, 20, 16, 'black')
  allMarkers.push(gifseqFileA, gifseqFileB, nonce)
  allSources.push(gifseqA, gifseqB)
  audit.setPhase('gifseq:process')
  await page.getByTestId('gifseq-file-input').setInputFiles([
    { name: gifseqFileA, mimeType: 'image/png', buffer: gifseqA },
    { name: gifseqFileB, mimeType: 'image/png', buffer: gifseqB },
  ])
  const gifseqStarted = await page.evaluate(() =>
    (window as unknown as { memejpgFramesToGif: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgFramesToGif.v1.process(),
  )
  expect(gifseqStarted.ok).toBe(true)
  expect(gifseqStarted.ok, 'gifseqStarted process started').toBe(true)
  if (!gifseqStarted.ok || !gifseqStarted.value) throw new Error('gifseqStarted process did not return a job')
  await waitForJob(page, 'memejpgFramesToGif', gifseqStarted.value.jobId)
  await clickDownload(page, 'gifseq-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('frames-to-gif', 'gifseq:nav', 'gifseq:process')

  // 81. B34 pixel-grid (ruler-aligned pixel grid PNG)
  audit.setPhase('pgrid:nav')
  await page.goto('/tools/pixel-grid?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPixelGrid')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const pgridFile = `secret-pgrid-${nonce}.png`
  const pgridPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(pgridFile, nonce)
  allSources.push(pgridPng)
  audit.setPhase('pgrid:process')
  await page.getByTestId('pgrid-file-input').setInputFiles({ name: pgridFile, mimeType: 'image/png', buffer: pgridPng })
  const pgridStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPixelGrid: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPixelGrid.v1.process(),
  )
  expect(pgridStarted.ok).toBe(true)
  expect(pgridStarted.ok, 'pgridStarted process started').toBe(true)
  if (!pgridStarted.ok || !pgridStarted.value) throw new Error('pgridStarted process did not return a job')
  await waitForJob(page, 'memejpgPixelGrid', pgridStarted.value.jobId)
  await clickDownload(page, 'pgrid-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('pixel-grid', 'pgrid:nav', 'pgrid:process')

  // 82. B35 png-lossless-optimize (true lossless PNG chunk/filter recompression)
  audit.setPhase('pngopt:nav')
  await page.goto('/tools/png-lossless-optimize?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgPngLosslessOptimize')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const pngoptFile = `secret-pngopt-${nonce}.png`
  const pngoptPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(pngoptFile, nonce)
  allSources.push(pngoptPng)
  audit.setPhase('pngopt:process')
  await page.getByTestId('pngopt-file-input').setInputFiles({ name: pngoptFile, mimeType: 'image/png', buffer: pngoptPng })
  const pngoptStarted = await page.evaluate(() =>
    (window as unknown as { memejpgPngLosslessOptimize: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgPngLosslessOptimize.v1.process(),
  )
  expect(pngoptStarted.ok).toBe(true)
  expect(pngoptStarted.ok, 'pngoptStarted process started').toBe(true)
  if (!pngoptStarted.ok || !pngoptStarted.value) throw new Error('pngoptStarted process did not return a job')
  await waitForJob(page, 'memejpgPngLosslessOptimize', pngoptStarted.value.jobId)
  await clickDownload(page, 'pngopt-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('png-lossless-optimize', 'pngopt:nav', 'pngopt:process')

  // 83. B35 blur-background (sharp contain foreground over blurred cover background)
  audit.setPhase('blurbg:nav')
  await page.goto('/tools/blur-background?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgBlurBackground')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const blurbgFile = `secret-blurbg-${nonce}.png`
  const blurbgPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(blurbgFile, nonce)
  allSources.push(blurbgPng)
  audit.setPhase('blurbg:process')
  await page.getByTestId('blurbg-file-input').setInputFiles({ name: blurbgFile, mimeType: 'image/png', buffer: blurbgPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgBlurBackground: { v1: { configure(input: unknown): unknown } } }).memejpgBlurBackground.v1.configure({
      width: 64,
      height: 48,
      blurRadius: 4,
      background: '#ffffff',
    }),
  )
  const blurbgStarted = await page.evaluate(() =>
    (window as unknown as { memejpgBlurBackground: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgBlurBackground.v1.process(),
  )
  expect(blurbgStarted.ok).toBe(true)
  expect(blurbgStarted.ok, 'blurbgStarted process started').toBe(true)
  if (!blurbgStarted.ok || !blurbgStarted.value) throw new Error('blurbgStarted process did not return a job')
  await waitForJob(page, 'memejpgBlurBackground', blurbgStarted.value.jobId)
  await clickDownload(page, 'blurbg-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('blur-background', 'blurbg:nav', 'blurbg:process')

  // 84. B35 gaussian-blur (separable Gaussian convolution with premultiplied alpha)
  audit.setPhase('gauss:nav')
  await page.goto('/tools/gaussian-blur?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgGaussianBlur')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const gaussFile = `secret-gauss-${nonce}.png`
  const gaussPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(gaussFile, nonce)
  allSources.push(gaussPng)
  audit.setPhase('gauss:process')
  await page.getByTestId('gauss-file-input').setInputFiles({ name: gaussFile, mimeType: 'image/png', buffer: gaussPng })
  await page.evaluate(() =>
    (window as unknown as { memejpgGaussianBlur: { v1: { configure(input: unknown): unknown } } }).memejpgGaussianBlur.v1.configure({
      sigma: 1,
      radius: 2,
      boundary: 'clamp',
    }),
  )
  const gaussStarted = await page.evaluate(() =>
    (window as unknown as { memejpgGaussianBlur: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgGaussianBlur.v1.process(),
  )
  expect(gaussStarted.ok).toBe(true)
  expect(gaussStarted.ok, 'gaussStarted process started').toBe(true)
  if (!gaussStarted.ok || !gaussStarted.value) throw new Error('gaussStarted process did not return a job')
  await waitForJob(page, 'memejpgGaussianBlur', gaussStarted.value.jobId)
  await clickDownload(page, 'gauss-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('gaussian-blur', 'gauss:nav', 'gauss:process')

  // 85. B36 gif-edit (real animated GIF timeline editor)
  audit.setPhase('gifedit:nav')
  await page.goto('/tools/gif-edit?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgGifEdit')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const gifeditFile = `secret-gifedit-${nonce}.gif`
  const gifeditBytes = Buffer.from('R0lGODlhAgACAIEAAAAAAP8AAAD/AAAA/yH/C05FVFNDQVBFMi4wAwEAAAAh+QQIBQAAACwAAAAAAgACAAACBAzDMCwAIfkECAcAAAAsAAAAAAIAAgAAAgQURVEsADs=', 'base64')
  allMarkers.push(gifeditFile, nonce)
  allSources.push(gifeditBytes)
  audit.setPhase('gifedit:process')
  await page.getByTestId('gifedit-file-input').setInputFiles({ name: gifeditFile, mimeType: 'image/gif', buffer: gifeditBytes })
  const gifeditStarted = await page.evaluate(() =>
    (window as unknown as { memejpgGifEdit: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgGifEdit.v1.process(),
  )
  expect(gifeditStarted.ok).toBe(true)
  expect(gifeditStarted.ok, 'gifeditStarted process started').toBe(true)
  if (!gifeditStarted.ok || !gifeditStarted.value) throw new Error('gifeditStarted process did not return a job')
  await waitForJob(page, 'memejpgGifEdit', gifeditStarted.value.jobId)
  await clickDownload(page, 'gifedit-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('gif-edit', 'gifedit:nav', 'gifedit:process')

  // 86. B36 vector-trace (connected colour contours and holes into safe SVG paths)
  audit.setPhase('vtrace:nav')
  await page.goto('/tools/vector-trace?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgVectorTrace')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const vtraceFile = `secret-vtrace-${nonce}.png`
  const vtracePng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(vtraceFile, nonce)
  allSources.push(vtracePng)
  audit.setPhase('vtrace:process')
  await page.getByTestId('vtrace-file-input').setInputFiles({ name: vtraceFile, mimeType: 'image/png', buffer: vtracePng })
  const vtraceStarted = await page.evaluate(() =>
    (window as unknown as { memejpgVectorTrace: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgVectorTrace.v1.process(),
  )
  expect(vtraceStarted.ok).toBe(true)
  expect(vtraceStarted.ok, 'vtraceStarted process started').toBe(true)
  if (!vtraceStarted.ok || !vtraceStarted.value) throw new Error('vtraceStarted process did not return a job')
  await waitForJob(page, 'memejpgVectorTrace', vtraceStarted.value.jobId)
  await clickDownload(page, 'vtrace-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('vector-trace', 'vtrace:nav', 'vtrace:process')

  // 87. B36 thumbhash (official-compatible alpha ThumbHash codec and preview PNG)
  audit.setPhase('thash:nav')
  await page.goto('/tools/thumbhash?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgThumbhash')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const thashFile = `secret-thash-${nonce}.png`
  const thashPng = await canvasPng(page, 20, 16, 'changed')
  allMarkers.push(thashFile, nonce)
  allSources.push(thashPng)
  audit.setPhase('thash:process')
  await page.getByTestId('thumbhash-file-input').setInputFiles({ name: thashFile, mimeType: 'image/png', buffer: thashPng })
  const thashStarted = await page.evaluate(() =>
    (window as unknown as { memejpgThumbhash: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgThumbhash.v1.process(),
  )
  expect(thashStarted.ok).toBe(true)
  expect(thashStarted.ok, 'thashStarted process started').toBe(true)
  if (!thashStarted.ok || !thashStarted.value) throw new Error('thashStarted process did not return a job')
  await waitForJob(page, 'memejpgThumbhash', thashStarted.value.jobId)
  await clickDownload(page, 'thumbhash-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('thumbhash', 'thash:nav', 'thash:process')

  // 88. B37 svg-rasterize (strict static SVG subset to transparent PNG)
  audit.setPhase('svgraster:nav')
  await page.goto('/tools/svg-rasterize?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgSvgRasterize')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const svgrasterFile = `secret-svgraster-${nonce}.svg`
  const svgrasterSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 12"><rect width="8" height="12" fill="#ff0000"/><rect x="8" width="8" height="12" fill="#0000ff" fill-opacity="0.5"/></svg>`)
  allMarkers.push(svgrasterFile, nonce)
  allSources.push(svgrasterSvg)
  audit.setPhase('svgraster:process')
  await page.getByTestId('svgraster-file-input').setInputFiles({ name: svgrasterFile, mimeType: 'image/svg+xml', buffer: svgrasterSvg })
  const svgrasterStarted = await page.evaluate(() =>
    (window as unknown as { memejpgSvgRasterize: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgSvgRasterize.v1.process(),
  )
  expect(svgrasterStarted.ok).toBe(true)
  expect(svgrasterStarted.ok, 'svgrasterStarted process started').toBe(true)
  if (!svgrasterStarted.ok || !svgrasterStarted.value) throw new Error('svgrasterStarted process did not return a job')
  await waitForJob(page, 'memejpgSvgRasterize', svgrasterStarted.value.jobId)
  await clickDownload(page, 'svgraster-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('svg-rasterize', 'svgraster:nav', 'svgraster:process')

  // 89. B37 svg-optimize (strict static SVG cleanup, idempotence and render equivalence)
  audit.setPhase('svgopt:nav')
  await page.goto('/tools/svg-optimize?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgSvgOptimize')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const svgoptFile = `secret-svgopt-${nonce}.svg`
  const svgoptSvg = Buffer.from(`<?xml version="1.0"?><!-- ${nonce} --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 12"><g fill="#000000" fill-opacity="1"><rect width="16" height="12" fill="black"/><rect x="2" y="2" width="12" height="8" fill="#ff0000"/></g></svg>`)
  allMarkers.push(svgoptFile, nonce)
  allSources.push(svgoptSvg)
  audit.setPhase('svgopt:process')
  await page.getByTestId('svgopt-file-input').setInputFiles({ name: svgoptFile, mimeType: 'image/svg+xml', buffer: svgoptSvg })
  const svgoptStarted = await page.evaluate(() =>
    (window as unknown as { memejpgSvgOptimize: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgSvgOptimize.v1.process(),
  )
  expect(svgoptStarted.ok).toBe(true)
  expect(svgoptStarted.ok, 'svgoptStarted process started').toBe(true)
  if (!svgoptStarted.ok || !svgoptStarted.value) throw new Error('svgoptStarted process did not return a job')
  await waitForJob(page, 'memejpgSvgOptimize', svgoptStarted.value.jobId)
  await clickDownload(page, 'svgopt-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('svg-optimize', 'svgopt:nav', 'svgopt:process')

  // 90. B37 date-stamp (real EXIF DateTimeOriginal, orientation, pixel stamp and metadata strip)
  audit.setPhase('datestamp:nav')
  await page.goto('/tools/date-stamp?lang=en', { waitUntil: 'domcontentloaded' })
  await waitForToolApi(page, 'memejpgDateStamp')
  await page.waitForTimeout(SETTLE_MS)
  await settlePageInteractions(page)
  const datestampFile = `secret-datestamp-${nonce}.jpg`
  const datestampJpeg = await canvasDateJpeg(page)
  allMarkers.push(datestampFile, nonce)
  allSources.push(datestampJpeg)
  audit.setPhase('datestamp:process')
  await page.getByTestId('datestamp-file-input').setInputFiles({ name: datestampFile, mimeType: 'image/jpeg', buffer: datestampJpeg })
  const datestampStarted = await page.evaluate(() =>
    (window as unknown as { memejpgDateStamp: { v1: { process(): { ok: boolean; value?: { jobId: string } } } } }).memejpgDateStamp.v1.process(),
  )
  expect(datestampStarted.ok).toBe(true)
  expect(datestampStarted.ok, 'datestampStarted process started').toBe(true)
  if (!datestampStarted.ok || !datestampStarted.value) throw new Error('datestampStarted process did not return a job')
  await waitForJob(page, 'memejpgDateStamp', datestampStarted.value.jobId)
  await clickDownload(page, 'datestamp-download')
  await page.waitForTimeout(AFTER_DOWNLOAD_MS)
  await verifyToolPhase('date-stamp', 'datestamp:nav', 'datestamp:process')
}

test.describe('image toolkit privacy audit (B1–B37, 90 tools, unblocked requests)', () => {
  test('segment 1/2 (tools 1–39): navigation stays within control-page baseline; import→process→download sends no image data, metadata, file name or new telemetry', async ({ page, context }) => {
    const memoryReason = getMemoryPreconditionReason({ maxAgeMs: 0 })
    test.skip(memoryReason !== null, memoryReason ?? '')
    test.setTimeout(600_000)
    await runPrivacySegment(page, context, 'segment-1', SEGMENT_ONE_TOOLS, runSegmentOneTools)
  })

  test('segment 2/2 (tools 40–90): navigation stays within control-page baseline; import→process→download sends no image data, metadata, file name or new telemetry; cross-segment leak scan', async ({ page, context }) => {
    const memoryReason = getMemoryPreconditionReason({ maxAgeMs: 0 })
    test.skip(memoryReason !== null, memoryReason ?? '')
    test.setTimeout(600_000)
    await runPrivacySegment(page, context, 'segment-2', SEGMENT_TWO_TOOLS, runSegmentTwoTools)
    verifyCrossSegmentAudit()
  })
})
