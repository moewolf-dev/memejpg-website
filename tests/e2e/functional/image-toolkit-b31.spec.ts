import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const TIFF_API = 'memejpgMultipageTiff'
const OIL_API = 'memejpgOilPaint'
const REFLECT_API = 'memejpgReflection'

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

interface ParsedTiffPage {
  ifdOffset: number
  nextIfdOffset: number
  width: number
  height: number
  bits: number[]
  compression: number
  photometric: number
  stripOffset: number
  samplesPerPixel: number
  rowsPerStrip: number
  stripBytes: number
  planar: number
  extraSamples: number
  pixels: Uint8Array
}

function parseTiffPages(bytes: Buffer): ParsedTiffPage[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  expect(bytes.subarray(0, 2).toString('ascii')).toBe('II')
  expect(view.getUint16(2, true)).toBe(42)
  const pages: ParsedTiffPage[] = []
  const seen = new Set<number>()
  let ifd = view.getUint32(4, true)
  while (ifd !== 0) {
    expect(seen.has(ifd), 'IFD offsets form a chain without cycles').toBe(false)
    seen.add(ifd)
    expect(ifd % 2, 'IFD offsets are word aligned').toBe(0)
    expect(ifd + 2 <= bytes.length).toBe(true)
    const count = view.getUint16(ifd, true)
    expect(count).toBe(11)
    const tags = new Map<number, { type: number; count: number; value: number }>()
    for (let i = 0; i < count; i += 1) {
      const at = ifd + 2 + i * 12
      const tag = view.getUint16(at, true)
      const type = view.getUint16(at + 2, true)
      const n = view.getUint32(at + 4, true)
      const value = type === 3 && n === 1 ? view.getUint16(at + 8, true) : view.getUint32(at + 8, true)
      tags.set(tag, { type, count: n, value })
    }
    const next = view.getUint32(ifd + 2 + count * 12, true)
    const bitsTag = tags.get(258)
    expect(bitsTag).toBeDefined()
    const bits: number[] = []
    for (let i = 0; i < bitsTag!.count; i += 1) bits.push(view.getUint16(bitsTag!.value + i * 2, true))
    const stripOffset = tags.get(273)!.value
    const stripBytes = tags.get(279)!.value
    expect(stripOffset + stripBytes <= bytes.length).toBe(true)
    pages.push({
      ifdOffset: ifd,
      nextIfdOffset: next,
      width: tags.get(256)!.value,
      height: tags.get(257)!.value,
      bits,
      compression: tags.get(259)!.value,
      photometric: tags.get(262)!.value,
      stripOffset,
      samplesPerPixel: tags.get(277)!.value,
      rowsPerStrip: tags.get(278)!.value,
      stripBytes,
      planar: tags.get(284)!.value,
      extraSamples: tags.get(338)?.value ?? -1,
      pixels: bytes.subarray(stripOffset, stripOffset + stripBytes),
    })
    ifd = next
  }
  return pages
}

function expectPagePixels(actual: Uint8Array, expected: number[][], pageLabel: string): void {
  expect(actual.length).toBe(expected.length * 4)
  expected.forEach((pixel, index) => {
    const actualPixel = Array.from(actual.subarray(index * 4, index * 4 + 4))
    expect(actualPixel[3], `${pageLabel} pixel ${index} alpha`).toBe(pixel[3])
    if (pixel[3] > 0) {
      if (pixel[3] === 255) expect(actualPixel, `${pageLabel} pixel ${index} opaque RGBA`).toEqual(pixel)
      else {
        expect(Math.abs(actualPixel[0] - pixel[0]), `${pageLabel} pixel ${index} R`).toBeLessThanOrEqual(1)
        expect(Math.abs(actualPixel[1] - pixel[1]), `${pageLabel} pixel ${index} G`).toBeLessThanOrEqual(1)
        expect(Math.abs(actualPixel[2] - pixel[2]), `${pageLabel} pixel ${index} B`).toBeLessThanOrEqual(1)
      }
    }
  })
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

const TIFF_PAGE_1 = [
  [255, 0, 0, 255],
  [0, 255, 0, 128],
  [0, 0, 255, 255],
  [10, 20, 30, 0],
]
const TIFF_PAGE_2 = [
  [1, 2, 3, 255],
  [255, 0, 255, 77],
  [250, 240, 230, 0],
]

const OIL_FIXTURE_A = [255, 150, 0, 255]
const OIL_FIXTURE_B = [10, 20, 30, 255]
const OIL_FIXTURE = [
  OIL_FIXTURE_A, OIL_FIXTURE_A, OIL_FIXTURE_A,
  OIL_FIXTURE_A, OIL_FIXTURE_A, OIL_FIXTURE_B,
  OIL_FIXTURE_B, OIL_FIXTURE_B, OIL_FIXTURE_B,
]

// Choose RGB that round-trips exactly through 8-bit canvas premultiplication at alpha 64 and 128.
const REFLECTION_FIXTURE = [
  [10, 20, 30, 255],
  [40, 50, 60, 255],
  [255, 255, 0, 255],
  [100, 110, 120, 0],
  [255, 0, 255, 255],
  [0, 255, 255, 255],
]

test.describe('B31 image toolkit', () => {
  test('multipage-tiff merges ordered images into an independently readable classic TIFF IFD chain with RGBA/alpha', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/multipage-tiff?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, TIFF_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Multi-page TIFF merge')
    await expect(page.locator('.tk-note')).toContainText('real IFD chain')
    await expect(page.locator('.tk-note')).toContainText('RGBA pixels and alpha')

    await page.getByTestId('tiff-file-input').setInputFiles([
      { name: 'first.png', mimeType: 'image/png', buffer: pngFromPixels(2, 2, TIFF_PAGE_1) },
      { name: 'second.png', mimeType: 'image/png', buffer: pngFromPixels(3, 1, TIFF_PAGE_2) },
    ])
    await expect(page.getByTestId('tiff-order').locator(':scope > div')).toHaveText(['1. first.png', '2. second.png'])
    await page.getByTestId('tiff-process').click()
    await expect(page.getByTestId('tiff-result')).toContainText('first-multipage.tiff', { timeout: 30_000 })
    await expect(page.getByTestId('tiff-summary')).toHaveText('2 pages · first 2×2')
    const reportText = await page.getByTestId('tiff-report').innerText()
    expect(reportText).toContain('1. 2×2 · IFD 8 →')
    expect(reportText).toContain('2. 3×1 · IFD')

    const tiff = await downloadBytes(page, 'tiff-download', /^first-multipage\.tiff$/)
    const pages = parseTiffPages(tiff.bytes)
    expect(pages).toHaveLength(2)
    expect(pages[0].ifdOffset).toBe(8)
    expect(pages[0].nextIfdOffset).toBe(pages[1].ifdOffset)
    expect(pages[1].nextIfdOffset).toBe(0)
    expect(pages.map((item) => [item.width, item.height])).toEqual([[2, 2], [3, 1]])
    for (const item of pages) {
      expect(item.bits).toEqual([8, 8, 8, 8])
      expect(item.compression).toBe(1)
      expect(item.photometric).toBe(2)
      expect(item.samplesPerPixel).toBe(4)
      expect(item.rowsPerStrip).toBe(item.height)
      expect(item.planar).toBe(1)
      expect(item.extraSamples).toBe(2)
      expect(item.stripBytes).toBe(item.width * item.height * 4)
    }
    expectPagePixels(pages[0].pixels, TIFF_PAGE_1, 'page 1')
    expectPagePixels(pages[1].pixels, TIFF_PAGE_2, 'page 2')
    expect([pages[0].pixels[7], pages[0].pixels[15], pages[1].pixels[7], pages[1].pixels[11]]).toEqual([128, 0, 77, 0])

    // Selection order controls page order: reverse the two files and read again.
    await page.getByTestId('tiff-clear-files').click()
    await page.getByTestId('tiff-file-input').setInputFiles([
      { name: 'second.png', mimeType: 'image/png', buffer: pngFromPixels(3, 1, TIFF_PAGE_2) },
      { name: 'first.png', mimeType: 'image/png', buffer: pngFromPixels(2, 2, TIFF_PAGE_1) },
    ])
    await expect(page.getByTestId('tiff-order').locator(':scope > div')).toHaveText(['1. second.png', '2. first.png'])
    await page.getByTestId('tiff-process').click()
    await expect(page.getByTestId('tiff-summary')).toHaveText('2 pages · first 3×1', { timeout: 30_000 })
    const reversed = parseTiffPages((await downloadBytes(page, 'tiff-download', /^second-multipage\.tiff$/)).bytes)
    expect(reversed.map((item) => [item.width, item.height])).toEqual([[3, 1], [2, 2]])
    expect(reversed[0].nextIfdOffset).toBe(reversed[1].ifdOffset)
    expect(reversed[1].nextIfdOffset).toBe(0)
    expectPagePixels(reversed[0].pixels, TIFF_PAGE_2, 'reversed page 1')
    expectPagePixels(reversed[1].pixels, TIFF_PAGE_1, 'reversed page 2')

    expect(await page.evaluate(() => window.memejpgMultipageTiff!.v1.configure({}))).toMatchObject({ ok: true, value: { config: {}, warnings: [] } })
    expect(await page.evaluate(() => window.memejpgMultipageTiff!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'TIFF-1001' } })

    // Cancellation during multi-page processing.
    await page.getByTestId('tiff-clear-files').click()
    await page.getByTestId('tiff-file-input').setInputFiles([
      { name: 'cancel-a.png', mimeType: 'image/png', buffer: solidPng(512, 512, [40, 80, 120, 255]) },
      { name: 'cancel-b.png', mimeType: 'image/png', buffer: solidPng(512, 512, [120, 80, 40, 255]) },
    ])
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgMultipageTiff!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, TIFF_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('oil-paint uses luminance bucket dominant means, excludes transparent/border pixels, preserves alpha and caps complexity', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/oil-paint?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, OIL_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Oil paint filter')
    await expect(page.locator('.tk-note')).toContainText('Not posterization and not a median filter')
    await expect(page.getByTestId('oil-radius')).toHaveValue('2')
    await expect(page.getByTestId('oil-intensity')).toHaveValue('20')

    await page.getByTestId('oil-radius').fill('1')
    await page.getByTestId('oil-intensity').fill('2')
    await page.getByTestId('oil-file-input').setInputFiles({
      name: 'paint.png',
      mimeType: 'image/png',
      buffer: pngFromPixels(3, 3, OIL_FIXTURE),
    })
    await page.getByTestId('oil-process').click()
    await expect(page.getByTestId('oil-result')).toContainText('paint-oil-paint.png', { timeout: 30_000 })
    await expect(page.getByTestId('oil-summary')).toHaveText('1px radius · 2 buckets · 3×3')
    const out = await downloadBytes(page, 'oil-download', /^paint-oil-paint\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([3, 3])
    expect(pixelAt(image, 0, 0)).toEqual(OIL_FIXTURE_A)
    expect(pixelAt(image, 1, 1)).toEqual(OIL_FIXTURE_A)
    expect(pixelAt(image, 2, 2)).toEqual(OIL_FIXTURE_B)
    expect(pixelAt(image, 2, 0)).toEqual(OIL_FIXTURE_A)

    // Transparent neighbors are excluded from luminance buckets; alpha is preserved and hidden RGB cleared.
    await page.getByTestId('oil-clear-files').click()
    await page.getByTestId('oil-file-input').setInputFiles({
      name: 'transparent.png',
      mimeType: 'image/png',
      buffer: pngFromPixels(2, 1, [[255, 0, 255, 200], [255, 255, 255, 0]]),
    })
    await page.getByTestId('oil-process').click()
    await expect(page.getByTestId('oil-result')).toContainText('transparent-oil-paint.png', { timeout: 30_000 })
    const transparent = pngPixels((await downloadBytes(page, 'oil-download', /^transparent-oil-paint\.png$/)).bytes)
    const first = pixelAt(transparent, 0, 0)
    expect(first[3]).toBe(200)
    expect(first[0]).toBeGreaterThanOrEqual(254)
    expect(first[1]).toBeLessThanOrEqual(1)
    expect(first[2]).toBeGreaterThanOrEqual(254)
    expect(pixelAt(transparent, 1, 0)).toEqual([0, 0, 0, 0])

    expect(await page.evaluate(() => window.memejpgOilPaint!.v1.configure({ radius: 9, intensity: 1 }))).toMatchObject({
      ok: true,
      value: {
        config: { radius: 1, intensity: 2 },
        warnings: [
          { field: 'radius', reason: 'expected-integer-1-8' },
          { field: 'intensity', reason: 'expected-integer-2-64' },
        ],
      },
    })
    await page.getByTestId('oil-radius').fill('9')
    await page.getByTestId('oil-process').click()
    await expect(page.getByTestId('oil-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgOilPaint!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'OIL-1001' } } })

    // Complexity limit: 500×1000×(2·8+1)² exceeds 128,000,000.
    await page.getByTestId('oil-radius').fill('8')
    await page.getByTestId('oil-intensity').fill('2')
    await page.getByTestId('oil-clear-files').click()
    await page.getByTestId('oil-file-input').setInputFiles({ name: 'complex.png', mimeType: 'image/png', buffer: solidPng(500, 1000, [80, 90, 100, 255], 1) })
    await page.getByTestId('oil-process').click()
    await expect(page.getByTestId('oil-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgOilPaint!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'OIL-1004' } } })

    await page.getByTestId('oil-clear-files').click()
    await page.getByTestId('oil-file-input').setInputFiles({ name: 'cancel-oil.png', mimeType: 'image/png', buffer: solidPng(512, 512, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgOilPaint!.v1
      const started = await api.process({ config: { radius: 8, intensity: 2 } })
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, OIL_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('reflection preserves original rows, inserts a transparent gap and fades a bottom-edge mirror by configured gap/height/opacity', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/reflection?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, REFLECT_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Image reflection effect')
    await expect(page.locator('.tk-note')).toContainText('not a simple flip or drop shadow')
    await expect(page.getByTestId('reflect-gap')).toHaveValue('16')
    await expect(page.getByTestId('reflect-height')).toHaveValue('50')
    await expect(page.getByTestId('reflect-opacity')).toHaveValue('50')

    await page.getByTestId('reflect-gap').fill('2')
    await page.getByTestId('reflect-height').fill('100')
    await page.getByTestId('reflect-opacity').fill('50')
    await page.getByTestId('reflect-file-input').setInputFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: pngFromPixels(2, 3, REFLECTION_FIXTURE),
    })
    await page.getByTestId('reflect-process').click()
    await expect(page.getByTestId('reflect-result')).toContainText('photo-reflection.png', { timeout: 30_000 })
    await expect(page.getByTestId('reflect-result')).toContainText('2 × 8')
    await expect(page.getByTestId('reflect-summary')).toHaveText('2px gap · 3px reflection · 50% start')
    const out = await downloadBytes(page, 'reflect-download', /^photo-reflection\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([2, 8])
    // Original rows are retained in place (opaque RGB exact, alpha including hidden transparent preserved).
    expect(pixelAt(image, 0, 0)).toEqual([10, 20, 30, 255])
    expect(pixelAt(image, 1, 0)).toEqual([40, 50, 60, 255])
    expect(pixelAt(image, 0, 1)).toEqual([255, 255, 0, 255])
    expect(pixelAt(image, 1, 1)[3]).toBe(0)
    expect(pixelAt(image, 0, 2)).toEqual([255, 0, 255, 255])
    expect(pixelAt(image, 1, 2)).toEqual([0, 255, 255, 255])
    // Gap rows are fully transparent.
    for (let y = 3; y <= 4; y += 1) {
      expect(pixelAt(image, 0, y)).toEqual([0, 0, 0, 0])
      expect(pixelAt(image, 1, y)).toEqual([0, 0, 0, 0])
    }
    // Reflection rows: k=0 (bottom source row, fade=1), k=1 (middle row, fade=0.5), k=2 (top row, fade=0).
    expect(pixelAt(image, 0, 5)).toEqual([255, 0, 255, 128])
    expect(pixelAt(image, 1, 5)).toEqual([0, 255, 255, 128])
    expect(pixelAt(image, 0, 6)).toEqual([255, 255, 0, 64])
    expect(pixelAt(image, 1, 6)).toEqual([0, 0, 0, 0])
    expect(pixelAt(image, 0, 7)).toEqual([0, 0, 0, 0])
    expect(pixelAt(image, 1, 7)).toEqual([0, 0, 0, 0])

    // Gap 0 and height 50% (one-row reflection for a 3-row source) keep source opacity only on its sole row.
    expect(await page.evaluate(() => window.memejpgReflection!.v1.configure({ gap: -1, heightPercent: 0, opacity: 101 }))).toMatchObject({
      ok: true,
      value: {
        config: { gap: 2, heightPercent: 100, opacity: 50 },
        warnings: [
          { field: 'gap', reason: 'expected-integer-0-1024' },
          { field: 'heightPercent', reason: 'expected-integer-1-100' },
          { field: 'opacity', reason: 'expected-integer-0-100' },
        ],
      },
    })
    await page.getByTestId('reflect-opacity').fill('101')
    await page.getByTestId('reflect-process').click()
    await expect(page.getByTestId('reflect-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgReflection!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'REFLECT-1001' } } })

    await page.getByTestId('reflect-opacity').fill('50')
    await page.getByTestId('reflect-clear-files').click()
    const tallPixels: number[][] = []
    for (let y = 0; y < 1024; y += 1) for (let x = 0; x < 512; x += 1) tallPixels.push([x % 256, y % 256, 128, 255])
    await page.getByTestId('reflect-file-input').setInputFiles({ name: 'cancel-reflect.png', mimeType: 'image/png', buffer: pngFromPixels(512, 1024, tallPixels, 1) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgReflection!.v1
      const started = await api.process({ config: { gap: 0, heightPercent: 100, opacity: 50 } })
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, REFLECT_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('B31 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'multipage-tiff', api: TIFF_API, prefix: 'tiff', title: 'Multi-page TIFF merge', apiPrefix: 'TIFF', zh: '多图有序合并多页 TIFF', entry: /MultipageTiffView/ },
      { slug: 'oil-paint', api: OIL_API, prefix: 'oil', title: 'Oil paint filter', apiPrefix: 'OIL', zh: '油画艺术滤镜', entry: /OilPaintView/ },
      { slug: 'reflection', api: REFLECT_API, prefix: 'reflect', title: 'Image reflection effect', apiPrefix: 'REFLECT', zh: '图片倒影效果', entry: /ReflectionView/ },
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
      if (route.slug === 'multipage-tiff') {
        await expect(page.getByTestId('tiff-api-example')).toContainText('tiff-file-input')
        await expect(page.getByTestId('tiff-api-example')).toContainText('./page1.png')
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
        await expect(page.locator('.tk-note')).not.toContainText(/multipageTiff\.|oilPaint\.|reflection\./)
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
