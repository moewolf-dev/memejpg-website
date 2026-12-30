import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const TIFF_1X1_BASE64 = 'SUkqAAgAAAAKAAABBAABAAAAAQAAAAEBBAABAAAAAQAAAAIBAwADAAAAhgAAAAMBAwABAAAAAQAAAAYBAwABAAAAAgAAABEBBAABAAAAjAAAABUBAwABAAAAAwAAABYBBAABAAAAAQAAABcBBAABAAAAAwAAABwBAwABAAAAAQAAAAAAAAAIAAgACADIHig='
const JPEG_1X1_BASE64 =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQgJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDkaKKK8c/VD//Z'
const WARP_API = 'memejpgWarpPolar'
const CMYK_API = 'memejpgCmykSeparation'
const DAMAGE_API = 'memejpgDamagedDetect'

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

function pngFromPixels(width: number, height: number, pixels: number[][], level = 9): Buffer {
  if (pixels.length !== width * height) throw new Error('pixel count mismatch')
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1)
    raw[rowStart] = 0
    for (let x = 0; x < width; x += 1) {
      const pixel = pixels[y * width + x]
      raw.set(pixel, rowStart + 1 + x * 4)
    }
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function solidPng(width: number, height: number, rgba: number[], level = 9): Buffer {
  const row = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const start = y * (width * 4 + 1)
    row[start] = 0
    for (let x = 0; x < width; x += 1) {
      row[start + 1 + x * 4] = rgba[0]
      row[start + 2 + x * 4] = rgba[1]
      row[start + 3 + x * 4] = rgba[2]
      row[start + 4 + x * 4] = rgba[3]
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(row, { level })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function hugePngHeader(width = 5000, height = 5000): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([PNG_SIGNATURE, pngChunk('IHDR', ihdr), pngChunk('IEND', Buffer.alloc(0))])
}

function jpegWithCommentBeforeSof(): Buffer {
  const jpeg = Buffer.from(JPEG_1X1_BASE64, 'base64')
  const comment = Buffer.alloc(5000, 0x41)
  const segment = Buffer.alloc(4)
  segment[0] = 0xff
  segment[1] = 0xfe
  segment.writeUInt16BE(comment.length + 2, 2)
  return Buffer.concat([jpeg.subarray(0, 2), segment, comment, jpeg.subarray(2)])
}

/** Valid PNG signature and bounded IHDR dims, but illegal color type 7; IHDR CRC recomputed, IDAT/IEND preserved. */
function invalidColorTypePng(): Buffer {
  const source = solidPng(2, 2, [20, 180, 90, 255])
  const bytes = Buffer.from(source)
  // Signature 8 + length 4 + type 4 => IHDR data starts at 16; color type is data byte 9 (offset 25).
  expect(bytes.toString('ascii', 12, 16)).toBe('IHDR')
  bytes[25] = 7
  bytes.writeUInt32BE(crc32(bytes.subarray(12, 29)), 29)
  return bytes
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

function warpFixture(): Buffer {
  const width = 9
  const height = 9
  const pixels: number[][] = Array.from({ length: width * height }, () => [10, 10, 10, 255])
  const set = (x: number, y: number, rgba: number[]) => {
    pixels[y * width + x] = rgba
  }
  set(4, 4, [255, 255, 255, 255])
  set(6, 4, [255, 0, 0, 255])
  set(8, 4, [200, 0, 0, 0])
  set(4, 8, [0, 255, 0, 255])
  set(0, 4, [0, 0, 255, 255])
  set(4, 0, [255, 255, 0, 255])
  return pngFromPixels(width, height, pixels)
}

const CMYK_FIXTURE_PIXELS = [
  [255, 255, 255, 255],
  [255, 0, 0, 255],
  [32, 128, 255, 255],
  [128, 64, 32, 255],
  [0, 0, 0, 255],
  [200, 100, 50, 0],
  [255, 0, 0, 128],
]

// PNG display grayscale = 255 - mathematical ink (alpha=0 pixels stay RGBA 0).
const CMYK_EXPECTED: Record<string, number[]> = {
  c: [255, 255, 32, 255, 255, 0, 255],
  m: [255, 0, 128, 127, 255, 0, 0],
  y: [255, 0, 255, 64, 255, 0, 0],
  k: [255, 255, 255, 128, 0, 0, 255],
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

interface NativeDecodeObservation {
  ok: boolean
  width: number | null
  height: number | null
  error: string | null
}

/** Independent native decode with a safe raster MIME before any product call monitor is installed. */
async function nativeDecodePng(page: Page, bytes: Buffer): Promise<NativeDecodeObservation> {
  return page.evaluate(async (base64) => {
    const binary = atob(base64)
    const data = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) data[index] = binary.charCodeAt(index)
    const blob = new Blob([data], { type: 'image/png' })
    let bitmap: ImageBitmap | null = null
    try {
      bitmap = await createImageBitmap(blob)
      return { ok: true, width: bitmap.width, height: bitmap.height, error: null }
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error)
      return { ok: false, width: null, height: null, error: text.length > 200 ? `${text.slice(0, 197)}...` : text }
    } finally {
      bitmap?.close()
    }
  }, bytes.toString('base64'))
}

function csvCell(value: string): string {
  let text = value
  if (/^(?:[\t\r]|\s*[=+\-@＝＋－＠−])/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

test.describe('B26 image toolkit', () => {
  test('warp-polar maps known radius/direction pixels, clears hidden RGB, fills bounds transparent and enforces output limits', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/warp-polar?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, WARP_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Polar coordinate warp')
    await expect(page.locator('.tk-note')).toContainText('+X')
    await expect(page.locator('.tk-note')).toContainText('transparent')
    await expect(page.getByTestId('polar-center-x')).toHaveValue('50')
    await expect(page.getByTestId('polar-center-y')).toHaveValue('50')
    await expect(page.getByTestId('polar-width')).toHaveValue('256')
    await expect(page.getByTestId('polar-height')).toHaveValue('128')

    const fixture = warpFixture()
    await page.getByTestId('polar-file-input').setInputFiles({ name: 'polar-fixture.png', mimeType: 'image/png', buffer: fixture })
    await page.getByTestId('polar-width').fill('9')
    await page.getByTestId('polar-height').fill('4')
    await page.getByTestId('polar-process').click()
    await expect(page.getByTestId('polar-result')).toContainText('polar-fixture-polar.png', { timeout: 30_000 })
    await expect(page.getByTestId('polar-result')).toContainText('9 × 4')
    await expect(page.getByTestId('polar-summary')).toContainText('9×4 · center 50%, 50% · max radius 4 px · +X → +Y clockwise')
    await expect(page.getByTestId('polar-preview')).toBeVisible()

    const out = await downloadBytes(page, 'polar-download', /^polar-fixture-polar\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(out.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([9, 4])
    expect(pixelAt(image, 0, 0)).toEqual([255, 255, 255, 255]) // center
    expect(pixelAt(image, 4, 0)).toEqual([255, 0, 0, 255]) // radius 2, angle 0 / +X
    expect(pixelAt(image, 8, 0)).toEqual([0, 0, 0, 0]) // radius 4, alpha=0 hidden RGB cleared
    expect(pixelAt(image, 8, 1)).toEqual([0, 255, 0, 255]) // radius 4, angle pi/2 / +Y down
    expect(pixelAt(image, 8, 2)).toEqual([0, 0, 255, 255]) // radius 4, angle pi / -X
    expect(pixelAt(image, 8, 3)).toEqual([255, 255, 0, 255]) // radius 4, angle 3pi/2 / -Y up

    // Custom center at bottom-right: samples outside the source become transparent.
    await page.getByTestId('polar-clear-files').click()
    await page.getByTestId('polar-center-x').fill('100')
    await page.getByTestId('polar-center-y').fill('100')
    await page.getByTestId('polar-width').fill('9')
    await page.getByTestId('polar-height').fill('4')
    await page.getByTestId('polar-file-input').setInputFiles({ name: 'edge.png', mimeType: 'image/png', buffer: fixture })
    await page.getByTestId('polar-process').click()
    await expect(page.getByTestId('polar-result')).toContainText('edge-polar.png', { timeout: 30_000 })
    await expect(page.getByTestId('polar-summary')).toContainText('center 100%, 100%')
    const edge = pngPixels((await downloadBytes(page, 'polar-download', /^edge-polar\.png$/)).bytes)
    expect(pixelAt(edge, 0, 0)).toEqual([10, 10, 10, 255])
    expect(pixelAt(edge, 8, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(edge, 8, 1)).toEqual([0, 0, 0, 0])
    expect(pixelAt(edge, 8, 2)).toEqual([0, 255, 0, 255])
    expect(pixelAt(edge, 8, 3)).toEqual([0, 0, 0, 0])

    // Output >1,000,000 pixels fails explicitly with POLAR-1004.
    await page.getByTestId('polar-width').fill('2048')
    await page.getByTestId('polar-height').fill('2048')
    await page.getByTestId('polar-process').click()
    await expect(page.getByTestId('polar-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgWarpPolar!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'POLAR-1004' } },
    })

    // A large valid job can be cancelled before async decoding finishes and at bounded yield boundaries.
    await page.getByTestId('polar-width').fill('1000')
    await page.getByTestId('polar-height').fill('1000')
    const cancelledJob = await page.evaluate(async () => {
      const api = window.memejpgWarpPolar!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelledJob.started.ok).toBe(true)
    expect(cancelledJob.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelledJob.started.ok || !cancelledJob.started.value) return
    await waitForJob(page, WARP_API, cancelledJob.started.value.jobId, 'cancelled')
    expect(await page.evaluate(() => window.memejpgWarpPolar!.v1.getJob({ jobId: 'missing' }))).toMatchObject({
      ok: false,
      error: { code: 'POLAR-1001' },
    })
  })

  test('cmyk-separation writes four real grayscale ink PNGs and ZIP with verified known RGB/alpha pixels and enforces limits', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/cmyk-separation?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, CMYK_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('CMYK separation preview')
    await expect(page.locator('.tk-note')).toContainText('not ICC or GCR')
    await expect(page.locator('.tk-note')).toContainText('255 - ink')
    await expect(page.locator('.tk-note')).toContainText('(0,0,0,0)')

    const fixture = pngFromPixels(7, 1, CMYK_FIXTURE_PIXELS)
    await page.getByTestId('cmyk-file-input').setInputFiles({ name: 'cmyk-fixture.png', mimeType: 'image/png', buffer: fixture })
    await page.getByTestId('cmyk-process').click()
    await expect(page.getByTestId('cmyk-result')).toContainText('cmyk-fixture-cmyk-separation.zip', { timeout: 30_000 })
    await expect(page.getByTestId('cmyk-result')).toContainText('7 × 1')
    await expect(page.getByTestId('cmyk-summary')).toContainText('7×1 · 1 transparent · 1 partial alpha · 4 channel PNGs + ZIP')
    await expect(page.getByTestId('cmyk-channels')).toContainText('C channel · cmyk-fixture-cmyk-c.png')
    await expect(page.getByTestId('cmyk-channels')).toContainText('K channel · cmyk-fixture-cmyk-k.png')
    await expect(page.getByTestId('cmyk-preview')).toBeVisible()

    const expectedAlpha = [255, 255, 255, 255, 255, 0, 128]
    const channels: Record<string, { width: number; data: Uint8ClampedArray }> = {}
    for (const key of ['c', 'm', 'y', 'k'] as const) {
      const shown = await page.getByTestId(`cmyk-download-${key}`).innerText()
      expect(shown).toBe(`${key.toUpperCase()} channel`)
      const channel = pngPixels((await downloadBytes(page, `cmyk-download-${key}`, new RegExp(`^cmyk-fixture-cmyk-${key}\\.png$`))).bytes)
      channels[key] = channel
      expect([channel.width, channel.height]).toEqual([7, 1])
      expect(channel.data).toHaveLength(7 * 4)
      for (let index = 0; index < 7; index += 1) {
        const at = index * 4
        const pngValue = CMYK_EXPECTED[key][index]
        const alpha = expectedAlpha[index]
        expect(Array.from(channel.data.subarray(at, at + 4))).toEqual(alpha === 0 ? [0, 0, 0, 0] : [pngValue, pngValue, pngValue, alpha])
      }
    }
    // White => all four white; red => C white/M,Y black/K white; black => C,M,Y white/K black; semi red keeps alpha 128.
    for (const key of ['c', 'm', 'y', 'k'] as const) expect(pixelAt(channels[key], 0, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(channels.c, 1, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(channels.m, 1, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(channels.y, 1, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(channels.k, 1, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(channels.c, 4, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(channels.m, 4, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(channels.y, 4, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(channels.k, 4, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(channels.c, 6, 0)).toEqual([255, 255, 255, 128])
    expect(pixelAt(channels.m, 6, 0)).toEqual([0, 0, 0, 128])
    expect(pixelAt(channels.y, 6, 0)).toEqual([0, 0, 0, 128])
    expect(pixelAt(channels.k, 6, 0)).toEqual([255, 255, 255, 128])
    for (const key of ['c', 'm', 'y', 'k'] as const) expect(pixelAt(channels[key], 5, 0)).toEqual([0, 0, 0, 0])

    const zip = await downloadBytes(page, 'cmyk-download-zip', /^cmyk-fixture-cmyk-separation\.zip$/)
    expect(zip.bytes.subarray(0, 4).toString('hex')).toBe('504b0304')
    for (const key of ['c', 'm', 'y', 'k']) expect(zip.bytes.includes(Buffer.from(`cmyk-fixture-cmyk-${key}.png`))).toBe(true)

    // Input edge limit: 4097 px exceeds the 4096 px CMYK decode limit.
    const tooBig = solidPng(4097, 1, [100, 150, 200, 255], 1)
    await page.getByTestId('cmyk-clear-files').click()
    await page.getByTestId('cmyk-file-input').setInputFiles({ name: 'too-many-pixels.png', mimeType: 'image/png', buffer: tooBig })
    await page.getByTestId('cmyk-process').click()
    await expect(page.getByTestId('cmyk-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgCmykSeparation!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'CMYK-1004' } },
    })
  })

  test('damaged-detect reports actual decode classification, blocks SVG/HTML, avoids unsafe decode, protects CSV formulas and downloads stable JSON/CSV', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/damaged-detect?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, DAMAGE_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Batch damaged image check')
    await expect(page.locator('.tk-note')).toContainText('4096')
    await expect(page.locator('.tk-note')).toContainText('SVG/HTML')
    await expect(page.locator('.tk-note')).toContainText('first/default frame')

    const valid = solidPng(2, 2, [20, 180, 90, 255])
    const idatType = valid.indexOf(Buffer.from('IDAT'))
    expect(idatType).toBeGreaterThan(0)
    // Keep a valid signature + bounded IHDR but truncate inside the compressed IDAT payload.
    const truncated = valid.subarray(0, idatType + 4 + 2)
    const invalidColor = invalidColorTypePng()
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><image href="https://example.invalid/x.png"/></svg>')
    const tiff = Buffer.from(TIFF_1X1_BASE64, 'base64')
    const huge = hugePngHeader()
    const deepJpeg = jpegWithCommentBeforeSof()
    const notImage = Buffer.from('this is plain text, not an image')
    const blockedSvgRequests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('example.invalid')) blockedSvgRequests.push(request.url())
    })

    // Native decoder observations before installing any product call monitor:
    // browsers may tolerate truncated PNG IDAT (success is not integrity); invalid color type 7 must fail.
    const nativeTruncated = await nativeDecodePng(page, truncated)
    const nativeInvalidColor = await nativeDecodePng(page, invalidColor)
    expect(nativeInvalidColor.ok).toBe(false)
    expect(nativeInvalidColor.error).toBeTruthy()
    if (nativeTruncated.ok) {
      expect(nativeTruncated.width).toBe(2)
      expect(nativeTruncated.height).toBe(2)
      expect(nativeTruncated.error).toBeNull()
    } else {
      expect(nativeTruncated.width).toBeNull()
      expect(nativeTruncated.height).toBeNull()
      expect(nativeTruncated.error).toBeTruthy()
    }

    await page.evaluate(() => {
      const w = window as unknown as {
        createImageBitmap: (source: Blob, ...rest: unknown[]) => Promise<ImageBitmap>
        __b26DecodeCalls?: Array<{ type: string; size: number }>
      }
      const original = w.createImageBitmap.bind(window)
      w.__b26DecodeCalls = []
      w.createImageBitmap = async (source: Blob, ...rest: unknown[]) => {
        w.__b26DecodeCalls!.push({ type: source?.type ?? '', size: source?.size ?? 0 })
        return original(source, ...rest)
      }
    })
    await page.getByTestId('damage-file-input').setInputFiles([
      // User MIME is deliberately not a safe raster type: signature + safe MIME slice govern decode.
      { name: 'valid.png', mimeType: 'text/plain', buffer: valid },
      { name: 'truncated.png', mimeType: 'text/plain', buffer: truncated },
      { name: 'invalid-color.png', mimeType: 'text/plain', buffer: invalidColor },
      { name: '=notes.png', mimeType: 'image/png', buffer: notImage },
      { name: 'active.svg', mimeType: 'image/png', buffer: svg },
      { name: 'scan.tif', mimeType: 'application/octet-stream', buffer: tiff },
      { name: 'huge.png', mimeType: 'image/png', buffer: huge },
      { name: 'deep-sof.jpg', mimeType: 'image/png', buffer: deepJpeg },
    ])
    await expect(page.getByTestId('damage-file-count')).toContainText('8')
    await page.getByTestId('damage-process').click()
    await expect(page.getByTestId('damage-result')).toContainText('memejpg-damaged-detect.json', { timeout: 30_000 })
    await expect(page.getByTestId('damage-files')).toContainText('Decoded')
    await expect(page.getByTestId('damage-files')).toContainText('Failed')
    await expect(page.getByTestId('damage-files')).toContainText('Unsupported')
    await expect(page.getByTestId('damage-files')).toContainText('Limited')
    await expect(page.getByTestId('damage-files')).toContainText('Uncertain')

    const jsonDownload = await downloadBytes(page, 'damage-download-json', /^memejpg-damaged-detect\.json$/)
    const report = JSON.parse(jsonDownload.bytes.toString('utf8'))
    const expectedSummary = {
      totalFiles: 8,
      totalBytes: valid.length + truncated.length + invalidColor.length + notImage.length + svg.length + tiff.length + huge.length + deepJpeg.length,
      ok: nativeTruncated.ok ? 2 : 1,
      failed: nativeTruncated.ok ? 1 : 2,
      unsupported: 2,
      unrecognized: 1,
      uncertain: 1,
      limited: 1,
      decodedPixels: 4 + (nativeTruncated.ok ? (nativeTruncated.width ?? 0) * (nativeTruncated.height ?? 0) : 0),
    }
    expect(report).toMatchObject({
      tool: 'damaged-detect',
      version: '1.0',
      decoder: 'browser-createImageBitmap',
      probeSupport: { bmp: true, gif: true, jpeg: true, png: true, webp: true },
      summary: expectedSummary,
    })
    expect(report.notice).toContain('first/default frame')
    expect(report.notice).toContain('whole-file integrity')
    expect(report.notice).toContain('not proven corrupt')
    expect(report.notice).toContain('never modified')
    expect(report.files[0]).toEqual({ index: 1, id: 'damage-1', name: 'valid.png', bytes: valid.length, status: 'ok', reason: 'decoded', format: 'png', width: 2, height: 2, error: null })
    if (nativeTruncated.ok) {
      expect(report.files[1]).toEqual({
        index: 2,
        id: 'damage-2',
        name: 'truncated.png',
        bytes: truncated.length,
        status: 'ok',
        reason: 'decoded',
        format: 'png',
        width: nativeTruncated.width,
        height: nativeTruncated.height,
        error: null,
      })
    } else {
      expect(report.files[1]).toMatchObject({
        index: 2,
        id: 'damage-2',
        name: 'truncated.png',
        bytes: truncated.length,
        status: 'failed',
        reason: 'decoder-rejected',
        format: 'png',
        width: null,
        height: null,
      })
      expect(report.files[1].error).toBe(nativeTruncated.error)
    }
    expect(report.files[2]).toMatchObject({
      index: 3,
      id: 'damage-3',
      name: 'invalid-color.png',
      bytes: invalidColor.length,
      status: 'failed',
      reason: 'decoder-rejected',
      format: 'png',
      width: null,
      height: null,
    })
    expect(report.files[2].error).toBeTruthy()
    expect(report.files[3]).toMatchObject({ index: 4, id: 'damage-4', name: '=notes.png', bytes: notImage.length, status: 'unrecognized', reason: 'unknown-signature', format: null, width: null, height: null, error: null })
    expect(report.files[4]).toMatchObject({ index: 5, id: 'damage-5', name: 'active.svg', bytes: svg.length, status: 'unsupported', reason: 'active-markup-blocked', format: null, width: null, height: null, error: null })
    expect(report.files[5]).toMatchObject({ index: 6, id: 'damage-6', name: 'scan.tif', bytes: tiff.length, status: 'unsupported', reason: 'unsupported-header-dimensions', format: 'tiff', width: null, height: null, error: null })
    expect(report.files[6]).toMatchObject({ index: 7, id: 'damage-7', name: 'huge.png', bytes: huge.length, status: 'limited', reason: 'pixel-limit', format: 'png', width: 5000, height: 5000, error: null })
    expect(report.files[7]).toMatchObject({ index: 8, id: 'damage-8', name: 'deep-sof.jpg', bytes: deepJpeg.length, status: 'uncertain', reason: 'dimensions-unavailable', format: 'jpeg', width: null, height: null, error: null })
    expect(blockedSvgRequests).toEqual([])

    await expect(page.getByTestId('damage-summary')).toHaveText(
      `${expectedSummary.totalFiles} files · ${expectedSummary.ok} decoded · ${expectedSummary.failed} failed · ${expectedSummary.unsupported} unsupported · ${expectedSummary.unrecognized} unrecognized · ${expectedSummary.uncertain} uncertain · ${expectedSummary.limited} limited`,
    )

    // Five baseline probes + exactly valid.png, truncated.png and invalid-color.png decodes;
    // TIFF/huge/deep-SOF/SVG/text never decode.
    const decodeCalls = await page.evaluate(
      () => (window as unknown as { __b26DecodeCalls?: Array<{ type: string; size: number }> }).__b26DecodeCalls ?? [],
    )
    expect(decodeCalls.map((call) => call.type)).toEqual([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'image/bmp',
      'image/png',
      'image/png',
      'image/png',
    ])
    expect(decodeCalls).toHaveLength(8)
    expect(decodeCalls[5].size).toBe(valid.length)
    expect(decodeCalls[6].size).toBe(truncated.length)
    expect(decodeCalls[7].size).toBe(invalidColor.length)
    expect(JSON.stringify(report)).not.toContain('exportedAt')

    const csvDownload = await downloadBytes(page, 'damage-download-csv', /^memejpg-damaged-detect\.csv$/)
    const lines = csvDownload.bytes.toString('utf8').trimEnd().split('\n')
    expect(lines[0]).toBe('index,file_id,name,bytes,status,reason,format,width,height,error')
    expect(lines).toHaveLength(9)
    expect(lines[1]).toBe(`1,damage-1,valid.png,${valid.length},ok,decoded,png,2,2,`)
    expect(lines[2]).toBe(
      nativeTruncated.ok
        ? `2,damage-2,truncated.png,${truncated.length},ok,decoded,png,${nativeTruncated.width},${nativeTruncated.height},`
        : `2,damage-2,truncated.png,${truncated.length},failed,decoder-rejected,png,,,${csvCell(report.files[1].error)}`,
    )
    expect(lines[3]).toBe(
      `3,damage-3,invalid-color.png,${invalidColor.length},failed,decoder-rejected,png,,,${csvCell(report.files[2].error)}`,
    )
    expect(lines[4]).toBe(`4,damage-4,'=notes.png,${notImage.length},unrecognized,unknown-signature,,,,`)
    expect(lines[5]).toBe(`5,damage-5,active.svg,${svg.length},unsupported,active-markup-blocked,,,,`)
    expect(lines[6]).toBe(`6,damage-6,scan.tif,${tiff.length},unsupported,unsupported-header-dimensions,tiff,,,`)
    expect(lines[7]).toBe(`7,damage-7,huge.png,${huge.length},limited,pixel-limit,png,5000,5000,`)
    expect(lines[8]).toBe(`8,damage-8,deep-sof.jpg,${deepJpeg.length},uncertain,dimensions-unavailable,jpeg,,,`)

    // Same selected files produce byte-identical stable JSON/CSV.
    await page.getByTestId('damage-process').click()
    await expect(page.getByTestId('damage-result')).toContainText('memejpg-damaged-detect.json')
    const repeat = await downloadBytes(page, 'damage-download-json', /^memejpg-damaged-detect\.json$/)
    expect(repeat.bytes.equals(jsonDownload.bytes)).toBe(true)

    // File picker enforces the 20-file batch budget.
    await page.getByTestId('damage-clear-files').click()
    const many = Array.from({ length: 21 }, (_, index) => ({ name: `f-${index}.png`, mimeType: 'image/png', buffer: valid }))
    await page.getByTestId('damage-file-input').setInputFiles(many)
    await expect(page.getByTestId('damage-file-count')).toContainText('20')
    await expect(page.locator('.tk-file-row[data-testid^="damage-file-"]')).toHaveCount(20)
    await expect(page.locator('.tk-card .tk-error').first()).toBeVisible()
  })

  test('B26 routes expose versioned API, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'warp-polar', api: WARP_API, prefix: 'polar', title: 'Polar coordinate warp', apiPrefix: 'POLAR', zh: '图片极坐标变换' },
      { slug: 'cmyk-separation', api: CMYK_API, prefix: 'cmyk', title: 'CMYK separation preview', apiPrefix: 'CMYK', zh: 'CMYK 分色预览' },
      { slug: 'damaged-detect', api: DAMAGE_API, prefix: 'damage', title: 'Batch damaged image check', apiPrefix: 'DAMAGE', zh: '批量图片可解码性检测' },
    ]
    for (const route of routes) {
      await page.goto(`/tools/${route.slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, route.api)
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
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: /Polar coordinate warp/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /CMYK separation preview/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Batch damaged image check/i }).first()).toBeVisible()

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
