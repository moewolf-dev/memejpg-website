import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const STRAIGHTEN_API = 'memejpgPerspectiveStraighten'
const MASKCOMP_API = 'memejpgMaskComposite'
const PHASH_API = 'memejpgPhashGroup'

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBytes = Buffer.from(type, 'ascii')
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  typeBytes.copy(out, 4)
  data.copy(out, 8)
  out.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 8 + data.length)
  return out
}

function ihdr(width: number, height: number): Buffer {
  const data = Buffer.alloc(13)
  data.writeUInt32BE(width, 0)
  data.writeUInt32BE(height, 4)
  data[8] = 8
  data[9] = 6
  return data
}

function pngFromPixels(width: number, height: number, pixels: number[][], level = 9): Buffer {
  if (pixels.length !== width * height) throw new Error('pixel count mismatch')
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1)
    raw[rowStart] = 0
    for (let x = 0; x < width; x += 1) raw.set(pixels[y * width + x], rowStart + 1 + x * 4)
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr(width, height)),
    pngChunk('IDAT', deflateSync(raw, { level })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function solidPng(width: number, height: number, rgba: number[], level = 1): Buffer {
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const start = y * (width * 4 + 1)
    raw[start] = 0
    for (let x = 0; x < width; x += 1) {
      raw[start + 1 + x * 4] = rgba[0]
      raw[start + 2 + x * 4] = rgba[1]
      raw[start + 3 + x * 4] = rgba[2]
      raw[start + 4 + x * 4] = rgba[3]
    }
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr(width, height)),
    pngChunk('IDAT', deflateSync(raw, { level })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function pngPixels(bytes: Buffer): { width: number; height: number; data: Uint8ClampedArray } {
  let offset = 8
  let width = 0
  let height = 0
  const idat: Buffer[] = []
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error('expected 8-bit non-interlaced RGBA PNG')
    } else if (type === 'IDAT') idat.push(data)
    offset += 12 + length
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * 4
  const out = Buffer.alloc(height * stride)
  let pos = 0
  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos]
    pos += 1
    const row = raw.subarray(pos, pos + stride)
    pos += stride
    const start = y * stride
    const prevStart = (y - 1) * stride
    for (let x = 0; x < stride; x += 1) {
      const a = x >= 4 ? out[start + x - 4] : 0
      const b = y > 0 ? out[prevStart + x] : 0
      const c = y > 0 && x >= 4 ? out[prevStart + x - 4] : 0
      let predictor = 0
      if (filter === 1) predictor = a
      else if (filter === 2) predictor = b
      else if (filter === 3) predictor = (a + b) >> 1
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        predictor = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[start + x] = (row[x] + predictor) & 0xff
    }
  }
  return { width, height, data: new Uint8ClampedArray(out) }
}

function pixelAt(image: { width: number; data: Uint8ClampedArray }, x: number, y: number): number[] {
  const at = (y * image.width + x) * 4
  return Array.from(image.data.subarray(at, at + 4))
}

async function waitForApi(page: Page, apiName: string): Promise<void> {
  await expect
    .poll(async () => page.evaluate((name) => Boolean((window as unknown as Record<string, { v1?: unknown }>)[name]?.v1), apiName), { timeout: 10_000 })
    .toBe(true)
}

interface JobSnapshot {
  status?: string
  results?: Array<Record<string, unknown>>
  failures?: Array<Record<string, unknown>>
}

async function readJob(page: Page, apiName: string, jobId: string): Promise<JobSnapshot | undefined> {
  return page.evaluate(
    ({ api, id }) => {
      const holder = (window as unknown as Record<string, { v1: { getJob(input: { jobId: string }): { ok: boolean; value?: JobSnapshot } } }>)[api].v1
      const job = holder.getJob({ jobId: id })
      return job.ok ? job.value : undefined
    },
    { api: apiName, id: jobId },
  )
}

async function waitForJob(page: Page, apiName: string, jobId: string, status = 'succeeded'): Promise<JobSnapshot | undefined> {
  await expect
    .poll(async () => (await readJob(page, apiName, jobId))?.status ?? 'missing', { timeout: 30_000 })
    .toBe(status)
  return readJob(page, apiName, jobId)
}

async function downloadBytes(page: Page, testId: string, namePattern?: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  if (namePattern) expect(download.suggestedFilename()).toMatch(namePattern)
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(path) }
}

function insidePolygon(x: number, y: number, points: Array<{ x: number; y: number }>): boolean {
  let hit = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[i]
    const b = points[j]
    if (((a.y > y) !== (b.y > y)) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

function documentPng(width: number, height: number, quad: Array<{ x: number; y: number }>): Buffer {
  const points = quad.map((point) => ({ x: point.x * width, y: point.y * height }))
  const pixels: number[][] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      pixels.push(insidePolygon(x + 0.5, y + 0.5, points) ? [30, 40, 50, 255] : [245, 245, 245, 255])
    }
  }
  return pngFromPixels(width, height, pixels, 6)
}

const PERSPECTIVE_IDENTITY_PIXELS = [
  [10, 20, 30, 255], [250, 0, 250, 0], [100, 150, 200, 153], [1, 2, 3, 255],
  [200, 100, 50, 204], [0, 0, 0, 0], [5, 10, 15, 255], [255, 255, 255, 255],
  [12, 24, 36, 170], [100, 150, 200, 153], [255, 0, 0, 255], [0, 255, 0, 255],
]
const PERSPECTIVE_IDENTITY_EXPECTED = [
  [10, 20, 30, 255], [0, 0, 0, 0], [100, 150, 200, 153], [1, 2, 3, 255],
  [200, 100, 50, 204], [0, 0, 0, 0], [5, 10, 15, 255], [255, 255, 255, 255],
  [12, 24, 36, 170], [100, 150, 200, 153], [255, 0, 0, 255], [0, 255, 0, 255],
]

const MASK_FIXTURE_FG = [
  [255, 0, 0, 255], [0, 255, 0, 0], [0, 0, 255, 153],
  [255, 255, 255, 255], [10, 20, 30, 255], [0, 0, 0, 0],
]
const MASK_FIXTURE_BG = [
  [0, 0, 255, 255], [200, 100, 50, 255], [250, 0, 250, 0],
  [0, 0, 0, 0], [100, 150, 200, 102], [255, 255, 255, 255],
]
const MASK_FIXTURE_MASK = [
  [255, 255, 255, 255], [255, 255, 255, 255], [128, 128, 128, 255],
  [0, 0, 0, 255], [255, 255, 255, 255], [255, 255, 255, 0],
]
const MASK_FIXTURE_EXPECTED = [
  [255, 0, 0, 255], [200, 100, 50, 255], [0, 0, 255, 77],
  [0, 0, 0, 0], [10, 20, 30, 255], [255, 255, 255, 255],
]

function phashPatternPng(rows: string[]): Buffer {
  const pixels: number[][] = []
  for (const row of rows) {
    for (const bit of row) pixels.push(bit === '1' ? [255, 255, 255, 255] : [0, 0, 0, 255])
  }
  return pngFromPixels(4, 4, pixels)
}

test.describe('B29 image toolkit', () => {
  test('perspective-straighten warps pixel-exactly for full frame, auto-detects and drags corners, handles fallback, rejects invalid quads/limits and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/perspective-straighten?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, STRAIGHTEN_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Document perspective straighten')
    await expect(page.locator('.tk-note')).toContainText('Auto-detect the document border')
    await expect(page.locator('.tk-note')).toContainText('degenerate or self-intersecting')
    await expect(page.getByTestId('straighten-output-width')).toHaveValue('0')
    await expect(page.getByTestId('straighten-output-height')).toHaveValue('0')

    await page.getByTestId('straighten-file-input').setInputFiles({
      name: 'identity.png',
      mimeType: 'image/png',
      buffer: pngFromPixels(4, 3, PERSPECTIVE_IDENTITY_PIXELS),
    })
    await expect(page.getByTestId('straighten-handle-0')).toBeVisible()
    await expect(page.getByTestId('straighten-handle-3')).toBeVisible()
    await expect(page.getByTestId('straighten-detect-status')).not.toHaveText('', { timeout: 30_000 })
    await page.evaluate(() => {
      const api = (window as unknown as { memejpgPerspectiveStraighten: { v1: { configure(input: unknown): unknown } } }).memejpgPerspectiveStraighten.v1
      api.configure({
        corners: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
        outputWidth: 0,
        outputHeight: 0,
      })
    })
    await page.getByTestId('straighten-process').click()
    await expect(page.getByTestId('straighten-result')).toContainText('identity-straightened.png', { timeout: 30_000 })
    await expect(page.getByTestId('straighten-result')).toContainText('4 × 3')
    await expect(page.getByTestId('straighten-summary')).toHaveText('4×3 → 4×3 · manual')
    await expect(page.getByTestId('straighten-preview')).toBeVisible()
    const out = await downloadBytes(page, 'straighten-download', /^identity-straightened\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(out.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const identity = pngPixels(out.bytes)
    expect([identity.width, identity.height]).toEqual([4, 3])
    for (let index = 0; index < PERSPECTIVE_IDENTITY_EXPECTED.length; index += 1) {
      expect(pixelAt(identity, index % 4, Math.floor(index / 4)), `identity pixel ${index}`).toEqual(PERSPECTIVE_IDENTITY_EXPECTED[index])
    }

    // Auto-detect a tilted dark document on a light background, then drag corner 0.
    const quad = [
      { x: 0.15, y: 0.1 },
      { x: 0.86, y: 0.16 },
      { x: 0.82, y: 0.88 },
      { x: 0.1, y: 0.82 },
    ]
    await page.getByTestId('straighten-clear-files').click()
    await page.getByTestId('straighten-file-input').setInputFiles({
      name: 'scan.png',
      mimeType: 'image/png',
      buffer: documentPng(120, 100, quad),
    })
    await expect(page.getByTestId('straighten-detect-status')).toContainText('Border detected', { timeout: 30_000 })
    const detected = await page.evaluate(() => {
      const api = (window as unknown as { memejpgPerspectiveStraighten: { v1: { getConfig(): { ok: boolean; value?: { corners?: Array<{ x: number; y: number }> } } } } }).memejpgPerspectiveStraighten.v1
      return api.getConfig()
    })
    expect(detected.ok).toBe(true)
    expect(detected.value?.corners).toHaveLength(4)
    const before = detected.value!.corners![0]
    const handle = page.getByTestId('straighten-handle-0')
    const box = await handle.boundingBox()
    expect(box).not.toBeNull()
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
    await page.mouse.down()
    await page.mouse.move(box!.x + box!.width / 2 + 8, box!.y + box!.height / 2 + 4)
    await page.mouse.up()
    const dragged = await page.evaluate(() => {
      const api = (window as unknown as { memejpgPerspectiveStraighten: { v1: { getConfig(): { ok: boolean; value?: { corners?: Array<{ x: number; y: number }> } } } } }).memejpgPerspectiveStraighten.v1
      return api.getConfig()
    })
    expect(dragged.ok).toBe(true)
    expect(dragged.value?.corners?.[0]).not.toEqual(before)

    await page.getByTestId('straighten-process').click()
    await expect(page.getByTestId('straighten-result')).toContainText('scan-straightened.png', { timeout: 30_000 })
    const scanOut = await downloadBytes(page, 'straighten-download', /^scan-straightened\.png$/)
    const scanImage = pngPixels(scanOut.bytes)
    expect(scanImage.width).toBeGreaterThan(40)
    expect(scanImage.height).toBeGreaterThan(40)
    expect(pixelAt(scanImage, Math.floor(scanImage.width / 2), Math.floor(scanImage.height / 2))).toEqual([30, 40, 50, 255])

    // Flat image has no detectable border: UI falls back to default inset corners and still processes.
    await page.getByTestId('straighten-clear-files').click()
    await page.getByTestId('straighten-file-input').setInputFiles({ name: 'flat.png', mimeType: 'image/png', buffer: solidPng(40, 30, [255, 255, 255, 255]) })
    await expect(page.getByTestId('straighten-detect-status')).toContainText('No clear border found', { timeout: 30_000 })
    const fallbackConfig = await page.evaluate(() => {
      const api = (window as unknown as { memejpgPerspectiveStraighten: { v1: { getConfig(): { ok: boolean; value?: { corners?: Array<{ x: number; y: number }> } } } } }).memejpgPerspectiveStraighten.v1
      return api.getConfig()
    })
    expect(fallbackConfig.value?.corners?.[0]).toEqual({ x: 0.05, y: 0.05 })
    await page.getByTestId('straighten-process').click()
    await expect(page.getByTestId('straighten-result')).toContainText('flat-straightened.png', { timeout: 30_000 })

    const configured = await page.evaluate(() => {
      const api = (window as unknown as { memejpgPerspectiveStraighten: { v1: { configure(input: unknown): unknown } } }).memejpgPerspectiveStraighten
      return api.v1.configure({ corners: [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.9 }, { x: 0.9, y: 0.1 }, { x: 0.1, y: 0.9 }], outputWidth: 5000 })
    })
    expect(configured).toMatchObject({
      ok: true,
      value: { warnings: [{ field: 'corners', reason: 'expected-clockwise-convex-quad-within-0-1' }, { field: 'outputWidth', reason: 'expected-integer-0-4096' }] },
    })

    // Auto-detect failure through the API path (clear valid corners first).
    await page.evaluate(() => {
      const api = (window as unknown as { memejpgPerspectiveStraighten: { v1: { configure(input: unknown): unknown } } }).memejpgPerspectiveStraighten.v1
      api.configure({ corners: null, outputWidth: 8, outputHeight: 8 })
    })
    const autoFail = await page.evaluate(async () => {
      const api = (window as unknown as { memejpgPerspectiveStraighten: { v1: { process(input?: unknown): Promise<{ ok: boolean; value?: { jobId: string } }> } } }).memejpgPerspectiveStraighten.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started }
      return { started }
    })
    expect(autoFail.started.ok).toBe(true)
    if (!autoFail.started.ok || !autoFail.started.value) return
    await waitForJob(page, STRAIGHTEN_API, autoFail.started.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgPerspectiveStraighten!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'STRAIGHTEN-1005' } } })

    // Output limit through the UI fields.
    await page.evaluate(() => {
      const api = (window as unknown as { memejpgPerspectiveStraighten: { v1: { configure(input: unknown): unknown } } }).memejpgPerspectiveStraighten.v1
      api.configure({ corners: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }] })
    })
    await page.getByTestId('straighten-output-width').fill('4096')
    await page.getByTestId('straighten-output-height').fill('4096')
    await page.getByTestId('straighten-process').click()
    await expect(page.getByTestId('straighten-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgPerspectiveStraighten!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'STRAIGHTEN-1004' } } })

    // Cancellation.
    await page.getByTestId('straighten-output-width').fill('0')
    await page.getByTestId('straighten-output-height').fill('0')
    await page.getByTestId('straighten-clear-files').click()
    await page.getByTestId('straighten-file-input').setInputFiles({ name: 'cancel-straighten.png', mimeType: 'image/png', buffer: solidPng(512, 512, [60, 120, 180, 255]) })
    await page.waitForTimeout(150)
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgPerspectiveStraighten!.v1
      const started = await api.process({ config: { corners: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], outputWidth: 1024, outputHeight: 1024 } })
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, STRAIGHTEN_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('mask-composite composites three equal-size images with exact straight-alpha source-over, preserves alpha, rejects mismatch/count/limits and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/mask-composite?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, MASKCOMP_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Three-image mask composite')
    await expect(page.locator('.tk-note')).toContainText('foreground, background, grayscale mask')
    await expect(page.locator('.tk-note')).toContainText('straight-alpha source-over')
    await expect(page.locator('.tk-note')).toContainText('not the single-image alpha-mask tool')
    await expect(page.getByTestId('maskcomp-process')).toBeDisabled()

    await page.getByTestId('maskcomp-file-input').setInputFiles([
      { name: 'fg.png', mimeType: 'image/png', buffer: pngFromPixels(3, 2, MASK_FIXTURE_FG) },
      { name: 'bg.png', mimeType: 'image/png', buffer: pngFromPixels(3, 2, MASK_FIXTURE_BG) },
      { name: 'mask.png', mimeType: 'image/png', buffer: pngFromPixels(3, 2, MASK_FIXTURE_MASK) },
    ])
    await expect(page.getByTestId('maskcomp-order')).toContainText('fg.png → bg.png → mask.png')
    await page.getByTestId('maskcomp-process').click()
    await expect(page.getByTestId('maskcomp-result')).toContainText('fg-composite.png', { timeout: 30_000 })
    await expect(page.getByTestId('maskcomp-result')).toContainText('3 × 2')
    await expect(page.getByTestId('maskcomp-summary')).toHaveText('3×2 · mask 4 px · transparent 1 px')
    await expect(page.getByTestId('maskcomp-preview')).toBeVisible()
    const out = await downloadBytes(page, 'maskcomp-download', /^fg-composite\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([3, 2])
    for (let index = 0; index < MASK_FIXTURE_EXPECTED.length; index += 1) {
      expect(pixelAt(image, index % 3, Math.floor(index / 3)), `composite pixel ${index}`).toEqual(MASK_FIXTURE_EXPECTED[index])
    }
    expect(pixelAt(image, 2, 0)).toEqual([0, 0, 255, 77])
    expect(pixelAt(image, 0, 1)).toEqual([0, 0, 0, 0])

    // Wrong count through the API returns MASKCOMP-1006 without starting a job.
    await page.getByTestId('maskcomp-clear-files').click()
    await page.getByTestId('maskcomp-file-input').setInputFiles([
      { name: 'fg.png', mimeType: 'image/png', buffer: pngFromPixels(3, 2, MASK_FIXTURE_FG) },
      { name: 'bg.png', mimeType: 'image/png', buffer: pngFromPixels(3, 2, MASK_FIXTURE_BG) },
    ])
    expect(await page.evaluate(() => window.memejpgMaskComposite!.v1.process())).toMatchObject({ ok: false, error: { code: 'MASKCOMP-1006' } })
    expect(await page.evaluate(() => window.memejpgMaskComposite!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'MASKCOMP-1001' } })

    // Size mismatch fails MASKCOMP-1005.
    await page.getByTestId('maskcomp-clear-files').click()
    await page.getByTestId('maskcomp-file-input').setInputFiles([
      { name: 'fg.png', mimeType: 'image/png', buffer: pngFromPixels(3, 2, MASK_FIXTURE_FG) },
      { name: 'bg-wide.png', mimeType: 'image/png', buffer: solidPng(4, 2, [1, 2, 3, 255]) },
      { name: 'mask.png', mimeType: 'image/png', buffer: pngFromPixels(3, 2, MASK_FIXTURE_MASK) },
    ])
    await page.getByTestId('maskcomp-process').click()
    await expect(page.getByTestId('maskcomp-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgMaskComposite!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MASKCOMP-1005' } } })

    // Dimension limit fails MASKCOMP-1004.
    await page.getByTestId('maskcomp-clear-files').click()
    await page.getByTestId('maskcomp-file-input').setInputFiles([
      { name: 'fg-wide.png', mimeType: 'image/png', buffer: solidPng(4097, 1, [10, 20, 30, 255]) },
      { name: 'bg-wide.png', mimeType: 'image/png', buffer: solidPng(4097, 1, [30, 20, 10, 255]) },
      { name: 'mask-wide.png', mimeType: 'image/png', buffer: solidPng(4097, 1, [255, 255, 255, 255]) },
    ])
    await page.getByTestId('maskcomp-process').click()
    await expect(page.getByTestId('maskcomp-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgMaskComposite!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MASKCOMP-1004' } } })

    // Cancellation.
    await page.getByTestId('maskcomp-clear-files').click()
    const big = solidPng(512, 512, [60, 120, 180, 255])
    await page.getByTestId('maskcomp-file-input').setInputFiles([
      { name: 'cancel-fg.png', mimeType: 'image/png', buffer: big },
      { name: 'cancel-bg.png', mimeType: 'image/png', buffer: big },
      { name: 'cancel-mask.png', mimeType: 'image/png', buffer: big },
    ])
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgMaskComposite!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, MASKCOMP_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('phash-group produces explainable block-mean hashes, threshold grouping, chain-aware JSON, validates config and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/phash-group?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, PHASH_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Perceptual hash grouping')
    await expect(page.locator('.tk-note')).toContainText('not byte equality')
    await expect(page.locator('.tk-note')).toContainText('single-linkage chaining')
    await expect(page.getByTestId('phash-bits')).toHaveValue('8')
    await expect(page.getByTestId('phash-threshold')).toHaveValue('8')

    await page.getByTestId('phash-bits').selectOption('4')
    await page.getByTestId('phash-threshold').fill('1')
    await page.getByTestId('phash-file-input').setInputFiles([
      { name: 'phash-a.png', mimeType: 'image/png', buffer: phashPatternPng(['0011', '0011', '0011', '0011']) },
      { name: 'phash-b.png', mimeType: 'image/png', buffer: phashPatternPng(['0011', '0011', '0011', '0011']) },
      { name: 'phash-d.png', mimeType: 'image/png', buffer: phashPatternPng(['1011', '0011', '0011', '0010']) },
      { name: 'phash-c.png', mimeType: 'image/png', buffer: phashPatternPng(['0000', '0000', '1111', '1111']) },
    ])
    await page.getByTestId('phash-process').click()
    await expect(page.getByTestId('phash-result')).toContainText('memejpg-phash-group.json', { timeout: 30_000 })
    await expect(page.getByTestId('phash-summary')).toHaveText('4 files · 1 groups · threshold 1')
    await expect(page.getByTestId('phash-groups')).toContainText('g1 · 2 files · max distance 0')
    await expect(page.getByTestId('phash-groups')).toContainText('phash-a.png 3333')
    await expect(page.getByTestId('phash-groups')).toContainText('phash-b.png 3333')
    await expect(page.getByTestId('phash-notice')).toContainText('Grouping is approximate and transitive')
    const out = await downloadBytes(page, 'phash-download-json', /^memejpg-phash-group\.json$/)
    const report = JSON.parse(out.bytes.toString('utf8'))
    expect(report).toMatchObject({
      tool: 'phash-group',
      algorithm: 'block-mean-hash',
      distance: 'hamming',
      bits: 4,
      hashBits: 16,
      threshold: 1,
      summary: { totalFiles: 4, groups: 1, groupedFiles: 2, uniqueFiles: 2 },
    })
    expect(report.files.map((file: { hash: string }) => file.hash)).toEqual(['3333', '3333', 'b332', '00ff'])
    expect(report.files.map((file: { role: string }) => file.role)).toEqual(['member', 'member', 'unique', 'unique'])
    expect(report.groups[0]).toMatchObject({ groupId: 'g1', size: 2, diameter: 0, isChain: false, chainExample: null })
    expect(report.groups[0].members.map((member: { index: number }) => member.index)).toEqual([1, 2])
    expect(report.pairs).toContainEqual({ a: 1, b: 3, distance: 2, withinThreshold: false })
    expect(report.notice).toContain('not byte equality')
    expect(report.notice).toContain('never modified or deleted')

    // Raise threshold to 2: A, B and D become one connected group with diameter 2.
    await page.getByTestId('phash-threshold').fill('2')
    await page.getByTestId('phash-process').click()
    await expect(page.getByTestId('phash-summary')).toHaveText('4 files · 1 groups · threshold 2', { timeout: 30_000 })
    await expect(page.getByTestId('phash-groups')).toContainText('g1 · 3 files · max distance 2')
    const out2 = await downloadBytes(page, 'phash-download-json', /^memejpg-phash-group\.json$/)
    const report2 = JSON.parse(out2.bytes.toString('utf8'))
    expect(report2.groups[0].members.map((member: { index: number }) => member.index)).toEqual([1, 2, 3])
    expect(report2.groups[0].isChain).toBe(false)
    expect(report2.pairs).toContainEqual({ a: 1, b: 3, distance: 2, withinThreshold: true })

    // Invalid threshold for bits=4 fails PHASH-1001 at process time; configure keeps previous.
    await page.getByTestId('phash-threshold').fill('17')
    await page.getByTestId('phash-process').click()
    await expect(page.getByTestId('phash-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgPhashGroup!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PHASH-1001' } } })
    expect(await page.evaluate(() => window.memejpgPhashGroup!.v1.configure({ bits: 5, threshold: 3 }))).toMatchObject({
      ok: true,
      value: { warnings: [{ field: 'bits', reason: 'expected-4-8-12-or-16' }] },
    })

    // Cancellation on a large raster.
    await page.getByTestId('phash-threshold').fill('8')
    await page.getByTestId('phash-clear-files').click()
    await page.getByTestId('phash-file-input').setInputFiles([
      { name: 'cancel-a.png', mimeType: 'image/png', buffer: solidPng(1024, 1024, [10, 20, 30, 255]) },
      { name: 'cancel-b.png', mimeType: 'image/png', buffer: solidPng(1024, 1024, [30, 20, 10, 255]) },
    ])
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgPhashGroup!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, PHASH_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('B29 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'perspective-straighten', api: STRAIGHTEN_API, prefix: 'straighten', title: 'Document perspective straighten', apiPrefix: 'STRAIGHTEN', zh: '文档透视拉直', entry: /PerspectiveStraightenView/ },
      { slug: 'mask-composite', api: MASKCOMP_API, prefix: 'maskcomp', title: 'Three-image mask composite', apiPrefix: 'MASKCOMP', zh: '三图蒙版合成', entry: /MaskCompositeView/ },
      { slug: 'phash-group', api: PHASH_API, prefix: 'phash', title: 'Perceptual hash grouping', apiPrefix: 'PHASH', zh: '感知哈希相似分组', entry: /PhashGroupView/ },
    ]
    for (const route of routes) {
      const requested: string[] = []
      const onRequest = (request: import('@playwright/test').Request) => requested.push(request.url())
      page.on('request', onRequest)
      await page.goto(`/tools/${route.slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, route.api)
      page.off('request', onRequest)
      const loadedResources = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name))
      const loaded = [...new Set([...requested, ...loadedResources])]
      expect(loaded.some((url) => route.entry.test(url)), `${route.slug} own view requested`).toBe(true)
      for (const other of routes.filter((item) => item.slug !== route.slug)) {
        expect(loaded.some((url) => other.entry.test(url)), `${route.slug} must not request ${other.slug} view`).toBe(false)
      }
      expect(loaded.some((url) => /toolkit-views/i.test(url)), 'no shared toolkit-views barrel').toBe(false)

      await expect(page.locator('.toolkit-head h1')).toContainText(route.title)
      expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe(`https://memejpg.com/tools/${route.slug}?lang=en`)
      expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBe(9)
      expect(await page.locator('link[rel="alternate"][hreflang="zh"]').getAttribute('href')).toContain(`/tools/${route.slug}?lang=zh`)
      expect(await page.locator('link[rel="alternate"][hreflang="x-default"]').getAttribute('href')).toBe(`https://memejpg.com/tools/${route.slug}`)
      expect(await page.title()).toContain(route.title)
      const jsonLd = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}'))
      expect(jsonLd).toMatchObject({ '@type': 'SoftwareApplication', url: `https://memejpg.com/tools/${route.slug}` })

      const apiChecks = await page.evaluate(async (name) => {
        const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown; cancel(x: unknown): unknown; getConfig(): unknown; schema(): unknown; capabilities(): unknown; process(): Promise<unknown> } }>)[name].v1
        return {
          configure: api.configure('bad'),
          job: api.getJob({}),
          cancel: api.cancel({ jobId: 'nope' }),
          config: api.getConfig(),
          schema: api.schema(),
          capabilities: api.capabilities(),
          process: await api.process(),
        }
      }, route.api)
      expect(apiChecks.configure).toMatchObject({ ok: false, error: { code: `${route.apiPrefix}-1001` } })
      expect(apiChecks.job).toMatchObject({ ok: false, error: { code: `${route.apiPrefix}-1001` } })
      expect(apiChecks.cancel).toMatchObject({ ok: false, error: { code: `${route.apiPrefix}-1001` } })
      expect(apiChecks.config).toMatchObject({ ok: true, value: expect.any(Object) })
      expect(apiChecks.schema).toMatchObject({ ok: true, value: { version: '1.0', methods: expect.any(Array) } })
      expect(apiChecks.capabilities).toMatchObject({ ok: true, value: { apiVersion: '1.0', tool: route.slug } })
      expect(apiChecks.process).toMatchObject({ ok: false, error: { code: `${route.apiPrefix}-1006` } })

      await page.getByTestId(`${route.prefix}-automation-open`).click()
      await expect(page.getByTestId(`${route.prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${route.prefix}-api-example`)).toContainText(`${route.api}.v1`)
      if (route.slug === 'mask-composite') {
        await expect(page.getByTestId('maskcomp-api-example')).toContainText('maskcomp-file-input')
        await expect(page.getByTestId('maskcomp-api-example')).toContainText('foreground.png')
      }
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const route of routes) await expect(page.getByRole('link', { name: new RegExp(route.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const route of routes) await expect(page.getByTestId(`docs-guide-${route.slug}`)).toBeVisible()
    const sitemapResponse = await page.request.get('/sitemap.xml')
    expect(sitemapResponse.status()).toBe(200)
    const sitemap = await sitemapResponse.text()
    for (const route of routes) {
      expect(sitemap).toContain(`<loc>https://memejpg.com/tools/${route.slug}</loc>`)
      for (const locale of ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']) {
        expect(sitemap).toContain(`hreflang="${locale}" href="https://memejpg.com/tools/${route.slug}?lang=${locale}"`)
      }
    }

    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const route of routes) {
      for (const locale of locales) {
        await page.goto(`/tools/${route.slug}?lang=${locale}`, { waitUntil: 'domcontentloaded' })
        await waitForApi(page, route.api)
        await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
        await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
        await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
        await expect(page.locator('.tk-note')).not.toContainText(/straighten\.|maskComposite\.|phash\./)
        expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
      }
      await page.goto(`/tools/${route.slug}?lang=zh`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toHaveText(route.zh)

      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`/tools/${route.slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      await expect(page.getByTestId(`${route.prefix}-process`)).toBeVisible()
      await expect(page.getByTestId(`${route.prefix}-file-input`)).toBeAttached()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${route.slug} mobile overflow`).toBeLessThanOrEqual(width.client + 1)
      await page.setViewportSize({ width: 1280, height: 800 })
    }
  })
})
