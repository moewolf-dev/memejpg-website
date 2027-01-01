import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import { unzipSync } from 'fflate'
import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const TIFFSPLIT_API = 'memejpgTiffSplit'
const MOTION_API = 'memejpgMotionBlur'
const SKETCH_API = 'memejpgSketch'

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

function pngFromRaw(width: number, height: number, rgba: Buffer, level = 6): Buffer {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const start = y * (stride + 1)
    raw[start] = 0
    rgba.copy(raw, start + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr(width, height)),
    pngChunk('IDAT', deflateSync(raw, { level })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function pngFromPixels(width: number, height: number, pixels: number[][], level = 9): Buffer {
  if (pixels.length !== width * height) throw new Error('pixel count mismatch')
  const rgba = Buffer.alloc(width * height * 4)
  pixels.forEach((pixel, index) => {
    rgba[index * 4] = pixel[0]
    rgba[index * 4 + 1] = pixel[1]
    rgba[index * 4 + 2] = pixel[2]
    rgba[index * 4 + 3] = pixel[3]
  })
  return pngFromRaw(width, height, rgba, level)
}

function solidPng(width: number, height: number, rgba: number[], level = 1, overrides: Array<[number, number, number[]]> = []): Buffer {
  const pixels = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    pixels[i * 4] = rgba[0]
    pixels[i * 4 + 1] = rgba[1]
    pixels[i * 4 + 2] = rgba[2]
    pixels[i * 4 + 3] = rgba[3]
  }
  for (const [x, y, value] of overrides) {
    const at = (y * width + x) * 4
    pixels[at] = value[0]
    pixels[at + 1] = value[1]
    pixels[at + 2] = value[2]
    pixels[at + 3] = value[3]
  }
  return pngFromRaw(width, height, pixels, level)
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

test.describe('B33 image toolkit', () => {
  test('tiff-split roundtrips B31 multipage TIFF into ordered page-NN.png ZIP with pixels/alpha, reports per-page errors and never fakes full success', async ({ page }) => {
    test.setTimeout(240_000)
    // Produce a real B31 multi-page TIFF through the existing tool first.
    await page.goto('/tools/multipage-tiff?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgMultipageTiff')
    const page1 = [
      [255, 0, 0, 255], [0, 255, 0, 128],
      [0, 0, 255, 255], [10, 20, 30, 0],
    ]
    const page2 = [
      [1, 2, 3, 255], [255, 0, 255, 128], [250, 240, 230, 255],
    ]
    await page.getByTestId('tiff-file-input').setInputFiles([
      { name: 'pageA.png', mimeType: 'image/png', buffer: pngFromPixels(2, 2, page1) },
      { name: 'pageB.png', mimeType: 'image/png', buffer: pngFromPixels(3, 1, page2) },
    ])
    await page.getByTestId('tiff-process').click()
    await expect(page.getByTestId('tiff-result')).toContainText('pageA-multipage.tiff', { timeout: 30_000 })
    const tiff = (await downloadBytes(page, 'tiff-download', /^pageA-multipage\.tiff$/)).bytes

    await page.goto('/tools/tiff-split?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, TIFFSPLIT_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Multi-page TIFF to PNG ZIP')
    await expect(page.locator('.tk-note')).toContainText('Strictly validates input, pages, IFD loops')
    await expect(page.locator('.tk-note')).toContainText('per-page errors are reported and never faked as success')
    await page.getByTestId('tiffsplit-file-input').setInputFiles({ name: 'roundtrip.tiff', mimeType: 'image/tiff', buffer: tiff })
    await page.getByTestId('tiffsplit-process').click()
    await expect(page.getByTestId('tiffsplit-result')).toContainText('roundtrip-pages.zip', { timeout: 30_000 })
    await expect(page.getByTestId('tiffsplit-summary')).toHaveText('2 pages · 2 ok · 0 failed')
    const reportLines = (await page.getByTestId('tiffsplit-report').innerText()).split('\n').map((line) => line.trim()).filter(Boolean)
    expect(reportLines).toHaveLength(2)
    expect(reportLines[0]).toContain('1. page-01.png · 2×2')
    expect(reportLines[1]).toContain('2. page-02.png · 3×1')
    const zip = await downloadBytes(page, 'tiffsplit-download', /^roundtrip-pages\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual(['page-01.png', 'page-02.png'])
    const out1 = pngPixels(Buffer.from(entries['page-01.png']))
    const out2 = pngPixels(Buffer.from(entries['page-02.png']))
    expect([out1.width, out1.height]).toEqual([2, 2])
    expect([out2.width, out2.height]).toEqual([3, 1])
    expect(pixelAt(out1, 0, 0)).toEqual(page1[0])
    expect(pixelAt(out1, 1, 0)).toEqual(page1[1])
    expect(pixelAt(out1, 1, 1)).toEqual([0, 0, 0, 0])
    expect(pixelAt(out2, 0, 0)).toEqual(page2[0])
    expect(pixelAt(out2, 1, 0)).toEqual(page2[1])
    expect(pixelAt(out2, 2, 0)).toEqual(page2[2])

    // Page 1 gets unsupported compression=5; page 2 remains valid -> partial success + explicit failure report.
    const partialTiff = Buffer.from(tiff)
    partialTiff.writeUInt16LE(5, 8 + 2 + 3 * 12 + 8)
    await page.getByTestId('tiffsplit-clear-files').click()
    await page.getByTestId('tiffsplit-file-input').setInputFiles({ name: 'partial.tiff', mimeType: 'image/tiff', buffer: partialTiff })
    await page.getByTestId('tiffsplit-process').click()
    await expect(page.getByTestId('tiffsplit-summary')).toHaveText('2 pages · 1 ok · 1 failed', { timeout: 30_000 })
    const partialLines = (await page.getByTestId('tiffsplit-report').innerText()).split('\n').map((line) => line.trim()).filter(Boolean)
    expect(partialLines).toHaveLength(2)
    expect(partialLines[0]).toContain('1. failed · TIFFSPLIT-1003')
    expect(partialLines[1]).toContain('2. page-02.png · 3×1')
    const partialZip = unzipSync(new Uint8Array((await downloadBytes(page, 'tiffsplit-download', /^partial-pages\.zip$/)).bytes))
    expect(Object.keys(partialZip).sort()).toEqual(['page-02.png', 'tiff-split-errors.json'])
    expect(partialZip['page-01.png']).toBeUndefined()
    const errors = JSON.parse(Buffer.from(partialZip['tiff-split-errors.json']).toString('utf8')) as { failures: Array<{ page: number; code: string }> }
    expect(errors.failures).toEqual([expect.objectContaining({ page: 1, code: 'TIFFSPLIT-1003' })])
    expect(pixelAt(pngPixels(Buffer.from(partialZip['page-02.png'])), 0, 0)).toEqual(page2[0])

    // All pages failed -> job fails, never fake success.
    const allBad = Buffer.from(tiff)
    allBad.writeUInt16LE(5, 8 + 2 + 3 * 12 + 8)
    // Change second page compression via locating second IFD from first next-IFD offset.
    const firstNext = allBad.readUInt32LE(8 + 2 + 11 * 12)
    allBad.writeUInt16LE(5, firstNext + 2 + 3 * 12 + 8)
    await page.getByTestId('tiffsplit-clear-files').click()
    await page.getByTestId('tiffsplit-file-input').setInputFiles({ name: 'allbad.tiff', mimeType: 'image/tiff', buffer: allBad })
    await page.getByTestId('tiffsplit-process').click()
    await expect(page.getByTestId('tiffsplit-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgTiffSplit!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'TIFFSPLIT-1003' } } })

    // BigTIFF magic 43 rejected explicitly; configure validation.
    const bigTiff = Buffer.from(tiff)
    bigTiff.writeUInt16LE(43, 2)
    await page.getByTestId('tiffsplit-clear-files').click()
    await page.getByTestId('tiffsplit-file-input').setInputFiles({ name: 'big.tiff', mimeType: 'image/tiff', buffer: bigTiff })
    await page.getByTestId('tiffsplit-process').click()
    await expect(page.getByTestId('tiffsplit-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgTiffSplit!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'TIFFSPLIT-1003' } } })
    expect(await page.evaluate(() => window.memejpgTiffSplit!.v1.configure({}))).toMatchObject({ ok: true, value: { config: {}, warnings: [] } })
    expect(await page.evaluate(() => window.memejpgTiffSplit!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'TIFFSPLIT-1001' } })

    // Cancellation at the first safe boundary.
    await page.getByTestId('tiffsplit-clear-files').click()
    await page.getByTestId('tiffsplit-file-input').setInputFiles({ name: 'cancel.tiff', mimeType: 'image/tiff', buffer: tiff })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgTiffSplit!.v1
      const startedJob = await api.process()
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, TIFFSPLIT_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('motion-blur uses explicit directional linear kernel, premultiplied alpha, replicate borders and validates config/cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/motion-blur?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, MOTION_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Motion blur')
    await expect(page.locator('.tk-note')).toContainText('Not a region blur and not a secure privacy redaction tool')
    await expect(page.getByTestId('motion-angle')).toHaveValue('0')
    await expect(page.getByTestId('motion-length')).toHaveValue('9')

    const dot = solidPng(9, 9, [0, 0, 0, 255], 9, [[4, 4, [255, 255, 255, 255]]])
    await page.getByTestId('motion-length').fill('5')
    await page.getByTestId('motion-file-input').setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: dot })
    await page.getByTestId('motion-process').click()
    await expect(page.getByTestId('motion-result')).toContainText('dot-motion-blur.png', { timeout: 30_000 })
    await expect(page.getByTestId('motion-summary')).toHaveText('0° · 5px · 9×9')
    const horizontal = pngPixels((await downloadBytes(page, 'motion-download', /^dot-motion-blur\.png$/)).bytes)
    expect([horizontal.width, horizontal.height]).toEqual([9, 9])
    for (const x of [2, 3, 4, 5, 6]) expect(pixelAt(horizontal, x, 4)).toEqual([51, 51, 51, 255])
    expect(pixelAt(horizontal, 4, 2)).toEqual([0, 0, 0, 255])
    expect(pixelAt(horizontal, 2, 2)).toEqual([0, 0, 0, 255])

    await page.getByTestId('motion-angle').fill('90')
    await page.getByTestId('motion-process').click()
    await expect(page.getByTestId('motion-summary')).toHaveText('90° · 5px · 9×9', { timeout: 30_000 })
    const vertical = pngPixels((await downloadBytes(page, 'motion-download', /^dot-motion-blur\.png$/)).bytes)
    for (const y of [2, 3, 4, 5, 6]) expect(pixelAt(vertical, 4, y)).toEqual([51, 51, 51, 255])
    expect(pixelAt(vertical, 2, 4)).toEqual([0, 0, 0, 255])
    expect(pixelAt(vertical, 2, 2)).toEqual([0, 0, 0, 255])

    // Premultiplied alpha with stable alpha=128/0 samples: transparent hidden neighbors cannot leak or darken.
    await page.getByTestId('motion-clear-files').click()
    const alphaFixture = pngFromPixels(3, 1, [
      [0, 255, 0, 0],
      [255, 0, 0, 255],
      [0, 0, 255, 0],
    ])
    await page.getByTestId('motion-angle').fill('0')
    await page.getByTestId('motion-length').fill('3')
    await page.getByTestId('motion-file-input').setInputFiles({ name: 'alpha.png', mimeType: 'image/png', buffer: alphaFixture })
    await page.getByTestId('motion-process').click()
    await expect(page.getByTestId('motion-summary')).toHaveText('0° · 3px · 3×1', { timeout: 30_000 })
    const alphaOut = pngPixels((await downloadBytes(page, 'motion-download', /^alpha-motion-blur\.png$/)).bytes)
    expect(pixelAt(alphaOut, 0, 0)).toEqual([255, 0, 0, 85])
    expect(pixelAt(alphaOut, 1, 0)).toEqual([255, 0, 0, 85])
    expect(pixelAt(alphaOut, 2, 0)).toEqual([255, 0, 0, 85])

    expect(await page.evaluate(() => window.memejpgMotionBlur!.v1.configure({ angle: 181, length: 0 }))).toMatchObject({
      ok: true,
      value: {
        config: { angle: 0, length: 3 },
        warnings: [
          { field: 'angle', reason: 'expected-number-0-180' },
          { field: 'length', reason: 'expected-integer-1-64' },
        ],
      },
    })
    await page.getByTestId('motion-angle').fill('181')
    await page.getByTestId('motion-process').click()
    await expect(page.getByTestId('motion-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgMotionBlur!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MOTION-1001' } } })
    await page.getByTestId('motion-angle').fill('0')

    await page.getByTestId('motion-clear-files').click()
    await page.getByTestId('motion-file-input').setInputFiles({ name: 'cancel-motion.png', mimeType: 'image/png', buffer: solidPng(512, 512, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgMotionBlur!.v1
      const startedJob = await api.process({ config: { angle: 0, length: 32 } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, MOTION_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('sketch runs grayscale inversion + Gaussian blur + color dodge with tonal levels, preserved alpha, clears hidden RGB and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/sketch?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, SKETCH_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Photo to pencil sketch')
    await expect(page.locator('.tk-note')).toContainText('Not an edge detector or binary threshold')
    await expect(page.getByTestId('sketch-radius')).toHaveValue('4')

    const width = 15
    const height = 9
    const pixels: number[][] = []
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const value = x === 7 ? 30 : x === 6 || x === 8 ? 150 : 255
        pixels.push([value, value, value, 255])
      }
    }
    await page.getByTestId('sketch-radius').fill('2')
    await page.getByTestId('sketch-file-input').setInputFiles({ name: 'line.png', mimeType: 'image/png', buffer: pngFromPixels(width, height, pixels, 9) })
    await page.getByTestId('sketch-process').click()
    await expect(page.getByTestId('sketch-result')).toContainText('line-sketch.png', { timeout: 30_000 })
    await expect(page.getByTestId('sketch-summary')).toHaveText('2px radius · 15×9')
    const out = pngPixels((await downloadBytes(page, 'sketch-download', /^line-sketch\.png$/)).bytes)
    expect([out.width, out.height]).toEqual([15, 9])
    const gray = (x: number, y: number) => pixelAt(out, x, y)
    const bg = gray(0, 0)
    const line = gray(7, 4)
    const side = gray(6, 4)
    expect(bg[0]).toBeGreaterThan(245)
    expect(bg[0]).toBe(bg[1])
    expect(bg[1]).toBe(bg[2])
    expect(bg[3]).toBe(255)
    expect(line[0]).toBeLessThan(150)
    expect(line[0]).toBe(line[1])
    expect(line[1]).toBe(line[2])
    expect(side[0]).toBeGreaterThan(line[0])
    expect(side[0]).toBeLessThan(bg[0])
    const levels = new Set<number>()
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) levels.add(pixelAt(out, x, y)[0])
    expect(levels.size).toBeGreaterThan(2)

    const started = await page.evaluate(async () => window.memejpgSketch!.v1.process({ config: { radius: 2 } }))
    expect(started.ok).toBe(true)
    if (!started.ok || !started.value) return
    const job = await waitForJob(page, SKETCH_API, started.value.jobId)
    const report = (job?.results?.[0] as { sketch?: Record<string, unknown> } | undefined)?.sketch
    expect(report).toMatchObject({ radius: 2, visiblePixels: width * height, transparentPixels: 0 })
    expect(Number(report?.distinctGrayLevels)).toBeGreaterThan(2)
    expect(Number(report?.minGray)).toBeLessThan(Number(report?.maxGray))

    // Alpha preservation for a stable semi-transparent pixel and hidden RGB clearing at alpha=0.
    await page.getByTestId('sketch-clear-files').click()
    const alphaPixels = pngFromPixels(2, 1, [[0, 0, 0, 128], [255, 0, 255, 0]])
    await page.getByTestId('sketch-radius').fill('1')
    await page.getByTestId('sketch-file-input').setInputFiles({ name: 'alpha-sketch.png', mimeType: 'image/png', buffer: alphaPixels })
    await page.getByTestId('sketch-process').click()
    await expect(page.getByTestId('sketch-result')).toContainText('alpha-sketch-sketch.png', { timeout: 30_000 })
    const alphaOut = pngPixels((await downloadBytes(page, 'sketch-download', /^alpha-sketch-sketch\.png$/)).bytes)
    expect(pixelAt(alphaOut, 0, 0)[3]).toBe(128)
    expect(pixelAt(alphaOut, 0, 0)[0]).toBe(pixelAt(alphaOut, 0, 0)[1])
    expect(pixelAt(alphaOut, 0, 0)[1]).toBe(pixelAt(alphaOut, 0, 0)[2])
    expect(pixelAt(alphaOut, 1, 0)).toEqual([0, 0, 0, 0])

    expect(await page.evaluate(() => window.memejpgSketch!.v1.configure({ radius: 0 }))).toMatchObject({
      ok: true,
      value: { config: { radius: 1 }, warnings: [{ field: 'radius', reason: 'expected-integer-1-16' }] },
    })
    await page.getByTestId('sketch-radius').fill('17')
    await page.getByTestId('sketch-process').click()
    await expect(page.getByTestId('sketch-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgSketch!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SKETCH-1001' } } })
    await page.getByTestId('sketch-radius').fill('1')

    await page.getByTestId('sketch-clear-files').click()
    await page.getByTestId('sketch-file-input').setInputFiles({ name: 'cancel-sketch.png', mimeType: 'image/png', buffer: solidPng(512, 512, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgSketch!.v1
      const startedJob = await api.process({ config: { radius: 8 } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, SKETCH_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('B33 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'tiff-split', api: TIFFSPLIT_API, prefix: 'tiffsplit', title: 'Multi-page TIFF to PNG ZIP', apiPrefix: 'TIFFSPLIT', zh: '多页 TIFF 拆分为 PNG ZIP', entry: /TiffSplitView/ },
      { slug: 'motion-blur', api: MOTION_API, prefix: 'motion', title: 'Motion blur', apiPrefix: 'MOTION', zh: '运动模糊', entry: /MotionBlurView/ },
      { slug: 'sketch', api: SKETCH_API, prefix: 'sketch', title: 'Photo to pencil sketch', apiPrefix: 'SKETCH', zh: '照片转铅笔素描', entry: /SketchView/ },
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
      if (route.slug === 'tiff-split') {
        await expect(page.getByTestId('tiffsplit-api-example')).toContainText('tiffsplit-file-input')
        await expect(page.getByTestId('tiffsplit-api-example')).toContainText('./multi-page.tiff')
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
        const title = (await page.locator('.toolkit-head h1').innerText()).trim()
        const description = (await page.locator('.toolkit-head p').innerText()).trim()
        const note = (await page.locator('.tk-note').innerText()).trim()
        expect(title, `${route.slug} ${locale} title line`).not.toBe('')
        expect(title, `${route.slug} ${locale} raw title key`).not.toContain('tools.')
        expect(description, `${route.slug} ${locale} description line`).not.toBe('')
        expect(description, `${route.slug} ${locale} raw description key`).not.toContain('tools.')
        expect(note, `${route.slug} ${locale} note line`).not.toMatch(/tiffSplit\.|motion\.|sketch\./)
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
