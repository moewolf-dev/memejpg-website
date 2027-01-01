import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'
import { parseGif } from '../../../sub/image-toolkit/core/gif'

const QUANT_API = 'memejpgPngPaletteQuantize'
const GIFSEQ_API = 'memejpgFramesToGif'
const PGRID_API = 'memejpgPixelGrid'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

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

function pngFromRaw(width: number, height: number, rgba: Buffer, level = 6): Buffer {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const start = y * (stride + 1)
    raw[start] = 0
    rgba.copy(raw, start + 1, y * stride, (y + 1) * stride)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([PNG_SIGNATURE, pngChunk('IHDR', ihdr), pngChunk('IDAT', deflateSync(raw, { level })), pngChunk('IEND', Buffer.alloc(0))])
}

function pngFromPixels(width: number, height: number, pixels: number[][], level = 9): Buffer {
  if (pixels.length !== width * height) throw new Error('pixel count mismatch')
  const rgba = Buffer.alloc(width * height * 4)
  pixels.forEach((pixel, index) => rgba.set(pixel, index * 4))
  return pngFromRaw(width, height, rgba, level)
}

function solidPng(width: number, height: number, rgba: number[], level = 1): Buffer {
  const pixels = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    pixels[i * 4] = rgba[0]
    pixels[i * 4 + 1] = rgba[1]
    pixels[i * 4 + 2] = rgba[2]
    pixels[i * 4 + 3] = rgba[3]
  }
  return pngFromRaw(width, height, pixels, level)
}

interface IndexedPng {
  width: number
  height: number
  bitDepth: number
  colorType: number
  palette: number[][]
  trns: number[] | null
  indices: Uint8Array
  chunks: string[]
}

function decodeIndexedPng(bytes: Buffer): IndexedPng {
  expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let palette: number[][] = []
  let trns: number[] | null = null
  const idat: Buffer[] = []
  const chunks: string[] = []
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    const crc = bytes.readUInt32BE(offset + 8 + length)
    expect(crc, `${type} CRC`).toBe(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])))
    chunks.push(type)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
      expect(data[12]).toBe(0)
    } else if (type === 'PLTE') {
      palette = []
      for (let i = 0; i < data.length / 3; i += 1) palette.push([data[i * 3], data[i * 3 + 1], data[i * 3 + 2]])
    } else if (type === 'tRNS') {
      trns = Array.from(data)
    } else if (type === 'IDAT') {
      idat.push(data)
    }
    offset += 12 + length
  }
  const raw = inflateSync(Buffer.concat(idat))
  const indices = new Uint8Array(width * height)
  for (let y = 0; y < height; y += 1) {
    expect(raw[y * (width + 1)]).toBe(0)
    for (let x = 0; x < width; x += 1) indices[y * width + x] = raw[y * (width + 1) + 1 + x]
  }
  return { width, height, bitDepth, colorType, palette, trns, indices, chunks }
}

function indexedRgba(png: IndexedPng, index: number): number[] {
  const entry = png.palette[index]
  if (!entry) throw new Error(`missing palette entry ${index}`)
  return [entry[0], entry[1], entry[2], png.trns?.[index] ?? 255]
}

interface RgbaPng {
  width: number
  height: number
  bitDepth: number
  colorType: number
  pixels: Uint8ClampedArray
  chunks: string[]
}

function decodeRgbaPng(bytes: Buffer): RgbaPng {
  expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  const idat: Buffer[] = []
  const chunks: string[] = []
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    chunks.push(type)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
    } else if (type === 'IDAT') idat.push(data)
    offset += 12 + length
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * 4
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    expect(raw[y * (stride + 1)]).toBe(0)
    pixels.set(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), y * stride)
  }
  return { width, height, bitDepth, colorType, pixels, chunks }
}

function pngPixelAt(image: RgbaPng, x: number, y: number): number[] {
  if (x < 0 || x >= image.width || y < 0 || y >= image.height) throw new RangeError('Pixel outside PNG')
  const at = (y * image.width + x) * 4
  return Array.from(image.pixels.subarray(at, at + 4))
}

function expectPixelNear(actual: number[], expected: number[], tolerance = 2): void {
  expect(actual).toHaveLength(4)
  expected.forEach((value, index) => expect(Math.abs(actual[index] - value), `channel ${index} (${actual.join(',')} vs ${expected.join(',')})`).toBeLessThanOrEqual(tolerance))
}

async function downloadBytes(page: Page, testId: string, namePattern: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(namePattern)
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(path) }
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

async function setControl(page: Page, testId: string, value: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = next
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

async function clearFiles(page: Page, prefix: string): Promise<void> {
  await page.getByTestId(`${prefix}-clear-files`).click()
}

async function moveOverPreviewGrid(page: Page, sourceX: number, sourceY: number, ruler: number, scale: number, outputWidth: number, outputHeight: number): Promise<void> {
  await page.getByTestId('pgrid-preview').evaluate(
    (element, target) => {
      const image = element as HTMLImageElement
      const rect = image.getBoundingClientRect()
      const outputX = target.ruler + target.sourceX * target.scale + target.scale / 2
      const outputY = target.ruler + target.sourceY * target.scale + target.scale / 2
      const clientX = rect.left + (outputX * rect.width) / target.outputWidth
      const clientY = rect.top + (outputY * rect.height) / target.outputHeight
      image.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX, clientY }))
    },
    { sourceX, sourceY, ruler, scale, outputWidth, outputHeight },
  )
}

test.describe('B34 image toolkit', () => {
  test('png-palette-quantize writes a real indexed-color PNG (color type 3, PLTE/tRNS) with keep/binary/flatten strategies, lossy preview, validation and cancellation', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/png-palette-quantize?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, QUANT_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('PNG palette quantization')
    await expect(page.locator('.tk-note')).toContainText('real indexed-color PNG (IHDR color type 3')
    await expect(page.locator('.tk-note')).toContainText('not color levels or palette extraction')
    await expect(page.getByTestId('quant-colors')).toHaveValue('64')
    await expect(page.getByTestId('quant-transparency')).toHaveValue('keep')

    await setControl(page, 'quant-colors', '3')
    await page.getByTestId('quant-transparency').selectOption('keep')
    const keepPng = pngFromPixels(3, 1, [[255, 0, 0, 255], [0, 255, 0, 128], [10, 20, 30, 0]])
    await page.getByTestId('quant-file-input').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: keepPng })
    await page.getByTestId('quant-process').click()
    await expect(page.getByTestId('quant-result')).toContainText('sample-palette.png', { timeout: 30_000 })
    await expect(page.getByTestId('quant-summary')).toHaveText('3 palette entries · Keep alpha (tRNS) · 3×1')
    await expect(page.getByTestId('quant-lossy')).toContainText('Lossy preview: mean error')
    const keep = decodeIndexedPng((await downloadBytes(page, 'quant-download', /^sample-palette\.png$/)).bytes)
    expect(keep.width).toBe(3)
    expect(keep.height).toBe(1)
    expect(keep.colorType).toBe(3)
    expect(keep.bitDepth).toBe(8)
    expect(keep.chunks).toContain('PLTE')
    expect(keep.chunks).toContain('tRNS')
    expect(keep.chunks).not.toContain('tEXt')
    expect(keep.palette.length).toBeLessThanOrEqual(3)
    expect(keep.indices.every((index) => index < keep.palette.length)).toBe(true)
    expect(indexedRgba(keep, keep.indices[0])).toEqual([255, 0, 0, 255])
    expectPixelNear(indexedRgba(keep, keep.indices[1]), [0, 255, 0, 128], 2)
    expect(indexedRgba(keep, keep.indices[2])[3]).toBe(0)

    await clearFiles(page, 'quant')
    await page.getByTestId('quant-transparency').selectOption('flatten')
    await setControl(page, 'quant-colors', '2')
    await page.getByTestId('quant-file-input').setInputFiles({
      name: 'flat.png',
      mimeType: 'image/png',
      buffer: pngFromPixels(2, 1, [[255, 0, 255, 0], [0, 0, 0, 255]]),
    })
    await page.getByTestId('quant-process').click()
    await expect(page.getByTestId('quant-result')).toContainText('flat-palette.png', { timeout: 30_000 })
    await expect(page.getByTestId('quant-summary')).toHaveText('2 palette entries · Flatten over white · 2×1')
    const flat = decodeIndexedPng((await downloadBytes(page, 'quant-download', /^flat-palette\.png$/)).bytes)
    expect(flat.colorType).toBe(3)
    expect(flat.trns).toBeNull()
    expect(flat.palette.length).toBeLessThanOrEqual(2)
    expectPixelNear(indexedRgba(flat, flat.indices[0]), [255, 255, 255, 255], 1)
    expect(indexedRgba(flat, flat.indices[1])).toEqual([0, 0, 0, 255])

    await clearFiles(page, 'quant')
    await page.getByTestId('quant-transparency').selectOption('binary')
    await setControl(page, 'quant-colors', '3')
    await page.getByTestId('quant-file-input').setInputFiles({
      name: 'binary.png',
      mimeType: 'image/png',
      buffer: pngFromPixels(3, 1, [[255, 0, 0, 127], [0, 255, 0, 128], [0, 0, 255, 255]]),
    })
    await page.getByTestId('quant-process').click()
    await expect(page.getByTestId('quant-result')).toContainText('binary-palette.png', { timeout: 30_000 })
    await expect(page.getByTestId('quant-summary')).toHaveText('3 palette entries · Binary (<128 transparent) · 3×1')
    const binary = decodeIndexedPng((await downloadBytes(page, 'quant-download', /^binary-palette\.png$/)).bytes)
    expect(binary.colorType).toBe(3)
    expect(binary.trns?.[0]).toBe(0)
    expect(binary.palette.length).toBeLessThanOrEqual(3)
    expect(binary.indices[0]).toBe(0)
    expectPixelNear(indexedRgba(binary, binary.indices[1]), [0, 255, 0, 255], 1)
    expectPixelNear(indexedRgba(binary, binary.indices[2]), [0, 0, 255, 255], 1)

    expect(await page.evaluate(() => window.memejpgPngPaletteQuantize!.v1.configure({ colors: 1, transparency: 'bad' }))).toMatchObject({
      ok: true,
      value: {
        config: { colors: 3, transparency: 'binary' },
        warnings: [
          { field: 'colors', reason: 'expected-integer-2-256' },
          { field: 'transparency', reason: 'expected-keep-binary-or-flatten' },
        ],
      },
    })
    expect(await page.evaluate(() => window.memejpgPngPaletteQuantize!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'QUANT-1001' } })
    await setControl(page, 'quant-colors', '1')
    await page.getByTestId('quant-process').click()
    await expect(page.getByTestId('quant-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgPngPaletteQuantize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'QUANT-1001' } } })
    await setControl(page, 'quant-colors', '64')

    await clearFiles(page, 'quant')
    await page.getByTestId('quant-file-input').setInputFiles({ name: 'cancel-quant.png', mimeType: 'image/png', buffer: solidPng(1024, 1024, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgPngPaletteQuantize!.v1
      const startedJob = await api.process({ config: { colors: 256, transparency: 'keep' } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, QUANT_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('frames-to-gif composes ordered equal-size frames into a real animated GIF89a with delays, loop, transparency/background composite and no ghosting', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/frames-to-gif?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, GIFSEQ_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Image sequence to GIF')
    await expect(page.locator('.tk-note')).toContainText('animated GIF89a')
    await expect(page.getByTestId('gifseq-delay')).toHaveValue('100')
    await expect(page.getByTestId('gifseq-loop')).toHaveValue('0')
    await expect(page.getByTestId('gifseq-transparent')).not.toBeChecked()

    const frame1 = pngFromPixels(2, 1, [[255, 0, 0, 255], [0, 0, 255, 255]])
    const frame2 = pngFromPixels(2, 1, [[0, 255, 0, 255], [255, 255, 255, 255]])
    await page.getByTestId('gifseq-file-input').setInputFiles([
      { name: 'frame1.png', mimeType: 'image/png', buffer: frame1 },
      { name: 'frame2.png', mimeType: 'image/png', buffer: frame2 },
    ])
    await expect(page.getByTestId('gifseq-order')).toContainText('1. frame1.png')
    await expect(page.getByTestId('gifseq-order')).toContainText('2. frame2.png')
    await page.getByTestId('gifseq-process').click()
    await expect(page.getByTestId('gifseq-result')).toContainText('frame1-animation.gif', { timeout: 30_000 })
    await expect(page.getByTestId('gifseq-summary')).toHaveText('2 frames · 100 ms · loop 0 · 2×1')
    const opaqueBytes = (await downloadBytes(page, 'gifseq-download', /^frame1-animation\.gif$/)).bytes
    expect(opaqueBytes.subarray(0, 6).toString('ascii')).toBe('GIF89a')
    const opaque = parseGif(new Uint8Array(opaqueBytes))
    expect([opaque.width, opaque.height]).toEqual([2, 1])
    expect(opaque.loop).toBe(0)
    expect(opaque.frames).toHaveLength(2)
    expect(opaque.frames.map((frame) => frame.delayMs)).toEqual([100, 100])
    expect(opaque.frames.map((frame) => frame.disposal)).toEqual([2, 2])
    expect(opaque.frames.map((frame) => frame.transparent)).toEqual([false, false])
    expect(Array.from(opaque.frames[0].data)).toEqual([255, 0, 0, 255, 0, 0, 255, 255])
    expect(Array.from(opaque.frames[1].data)).toEqual([0, 255, 0, 255, 255, 255, 255, 255])
    const started = await page.evaluate(async () => {
      const api = window.memejpgFramesToGif!.v1
      const job = await api.process({ config: { delayMs: 100, loop: 0, transparent: false, background: '#ffffff' } })
      return job
    })
    expect(started.ok).toBe(true)
    if (started.ok && started.value) {
      const snapshot = await waitForJob(page, GIFSEQ_API, started.value.jobId)
      expect(snapshot?.results?.[0]).toMatchObject({ name: 'frame1-animation.gif', mime: 'image/gif', frameCount: 2, sourceCount: 2 })
      expect((snapshot?.results?.[0] as { gifSeq?: Record<string, unknown> } | undefined)?.gifSeq).toMatchObject({
        frames: 2, delayMs: 100, requestedDelayMs: 100, loop: 0, transparent: false, background: '#ffffff',
      })
    }

    await clearFiles(page, 'gifseq')
    await setControl(page, 'gifseq-delay', '25')
    await setControl(page, 'gifseq-loop', '3')
    await page.getByTestId('gifseq-transparent').check()
    await page.getByTestId('gifseq-file-input').setInputFiles([
      { name: 'trans1.png', mimeType: 'image/png', buffer: pngFromPixels(2, 1, [[255, 0, 0, 255], [0, 255, 0, 0]]) },
      { name: 'trans2.png', mimeType: 'image/png', buffer: pngFromPixels(2, 1, [[0, 0, 255, 0], [255, 255, 255, 255]]) },
    ])
    await page.getByTestId('gifseq-process').click()
    await expect(page.getByTestId('gifseq-result')).toContainText('trans1-animation.gif', { timeout: 30_000 })
    await expect(page.getByTestId('gifseq-summary')).toHaveText('2 frames · 30 ms · loop 3 · 2×1')
    const transparent = parseGif(new Uint8Array((await downloadBytes(page, 'gifseq-download', /^trans1-animation\.gif$/)).bytes))
    expect(transparent.loop).toBe(3)
    expect(transparent.frames).toHaveLength(2)
    expect(transparent.frames.map((frame) => frame.delayMs)).toEqual([30, 30])
    expect(transparent.frames.map((frame) => frame.disposal)).toEqual([2, 2])
    expect(transparent.frames.map((frame) => frame.transparent)).toEqual([true, true])
    expect(Array.from(transparent.frames[0].data)).toEqual([255, 0, 0, 255, 0, 0, 0, 0])
    expect(Array.from(transparent.frames[1].data)).toEqual([0, 0, 0, 0, 255, 255, 255, 255])

    await clearFiles(page, 'gifseq')
    await setControl(page, 'gifseq-delay', '50')
    await setControl(page, 'gifseq-loop', '7')
    await page.getByTestId('gifseq-transparent').uncheck()
    await setControl(page, 'gifseq-background', '#000000')
    await page.getByTestId('gifseq-file-input').setInputFiles([
      { name: 'bg1.png', mimeType: 'image/png', buffer: pngFromPixels(2, 1, [[255, 0, 0, 128], [0, 0, 0, 0]]) },
      { name: 'bg2.png', mimeType: 'image/png', buffer: pngFromPixels(2, 1, [[0, 0, 0, 0], [255, 255, 255, 255]]) },
    ])
    await page.getByTestId('gifseq-process').click()
    await expect(page.getByTestId('gifseq-result')).toContainText('bg1-animation.gif', { timeout: 30_000 })
    await expect(page.getByTestId('gifseq-summary')).toHaveText('2 frames · 50 ms · loop 7 · 2×1')
    const composed = parseGif(new Uint8Array((await downloadBytes(page, 'gifseq-download', /^bg1-animation\.gif$/)).bytes))
    expect(composed.loop).toBe(7)
    expect(composed.frames.map((frame) => frame.delayMs)).toEqual([50, 50])
    expect(composed.frames.map((frame) => frame.transparent)).toEqual([false, false])
    expectPixelNear(Array.from(composed.frames[0].data.subarray(0, 4)), [128, 0, 0, 255], 2)
    expect(Array.from(composed.frames[0].data.subarray(4, 8))).toEqual([0, 0, 0, 255])
    expect(Array.from(composed.frames[1].data.subarray(0, 4))).toEqual([0, 0, 0, 255])
    expect(Array.from(composed.frames[1].data.subarray(4, 8))).toEqual([255, 255, 255, 255])

    await clearFiles(page, 'gifseq')
    await page.getByTestId('gifseq-file-input').setInputFiles([
      { name: 'bad1.png', mimeType: 'image/png', buffer: pngFromPixels(2, 1, [[255, 0, 0, 255], [0, 0, 0, 255]]) },
      { name: 'bad2.png', mimeType: 'image/png', buffer: pngFromPixels(1, 1, [[0, 255, 0, 255]]) },
    ])
    await page.getByTestId('gifseq-process').click()
    await expect(page.getByTestId('gifseq-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgFramesToGif!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'GIFSEQ-1005' } } })

    await clearFiles(page, 'gifseq')
    await page.getByTestId('gifseq-file-input').setInputFiles([{ name: 'one.png', mimeType: 'image/png', buffer: frame1 }])
    await expect(page.getByTestId('gifseq-process')).toBeDisabled()
    expect(await page.evaluate(() => window.memejpgFramesToGif!.v1.process())).toMatchObject({ ok: false, error: { code: 'GIFSEQ-1006' } })

    expect(await page.evaluate(() => window.memejpgFramesToGif!.v1.configure({ delayMs: 5, loop: -1, transparent: 'x', background: 'red' }))).toMatchObject({
      ok: true,
      value: {
        config: { delayMs: 50, loop: 7, transparent: false, background: '#000000' },
        warnings: [
          { field: 'delayMs', reason: 'expected-integer-10-10000' },
          { field: 'loop', reason: 'expected-integer-0-65535' },
          { field: 'transparent', reason: 'expected-boolean' },
          { field: 'background', reason: 'expected-hex-rrggbb' },
        ],
      },
    })
    expect(await page.evaluate(() => window.memejpgFramesToGif!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'GIFSEQ-1001' } })
    await clearFiles(page, 'gifseq')
    await page.getByTestId('gifseq-file-input').setInputFiles([
      { name: 'valid1.png', mimeType: 'image/png', buffer: frame1 },
      { name: 'valid2.png', mimeType: 'image/png', buffer: frame2 },
    ])
    await setControl(page, 'gifseq-delay', '5')
    await page.getByTestId('gifseq-process').click()
    await expect(page.getByTestId('gifseq-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgFramesToGif!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'GIFSEQ-1001' } } })
    await setControl(page, 'gifseq-delay', '100')

    await clearFiles(page, 'gifseq')
    await page.getByTestId('gifseq-file-input').setInputFiles([
      { name: 'cancel1.png', mimeType: 'image/png', buffer: solidPng(512, 512, [255, 0, 0, 255]) },
      { name: 'cancel2.png', mimeType: 'image/png', buffer: solidPng(512, 512, [0, 255, 0, 255]) },
      { name: 'cancel3.png', mimeType: 'image/png', buffer: solidPng(512, 512, [0, 0, 255, 255]) },
      { name: 'cancel4.png', mimeType: 'image/png', buffer: solidPng(512, 512, [255, 255, 0, 255]) },
    ])
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgFramesToGif!.v1
      const startedJob = await api.process({ config: { delayMs: 100, loop: 0, transparent: false, background: '#ffffff' } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, GIFSEQ_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('pixel-grid exports a ruler-aligned grid PNG with bitmap coordinate labels, checkerboard transparency and interactive source x,y/RGBA inspection, validates limits and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/pixel-grid?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, PGRID_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Pixel grid preview')
    await expect(page.locator('.tk-note')).toContainText('ruler-aligned pixel grid PNG')
    await expect(page.locator('.tk-note')).toContainText('Not a plain upscale and not nine-grid slicing.')
    await expect(page.getByTestId('pgrid-scale')).toHaveValue('16')
    await expect(page.getByTestId('pgrid-label-every')).toHaveValue('1')
    await expect(page.getByText('Process an image to show the ruler-aligned grid preview.', { exact: true })).toBeVisible()

    const sourcePng = pngFromPixels(2, 2, [
      [255, 0, 0, 255], [0, 255, 0, 128],
      [255, 0, 255, 0], [0, 0, 255, 255],
    ])
    await setControl(page, 'pgrid-scale', '4')
    await setControl(page, 'pgrid-label-every', '1')
    await page.getByTestId('pgrid-file-input').setInputFiles({ name: 'pixels.png', mimeType: 'image/png', buffer: sourcePng })
    await page.getByTestId('pgrid-process').click()
    await expect(page.getByTestId('pgrid-result')).toContainText('pixels-pixel-grid.png', { timeout: 30_000 })
    await expect(page.getByTestId('pgrid-summary')).toHaveText('4px cell · labels every 1px · 36×36')
    const gridPng = decodeRgbaPng((await downloadBytes(page, 'pgrid-download', /^pixels-pixel-grid\.png$/)).bytes)
    expect(gridPng.width).toBe(36)
    expect(gridPng.height).toBe(36)
    expect(gridPng.bitDepth).toBe(8)
    expect(gridPng.colorType).toBe(6)
    expect(gridPng.chunks).toEqual(['IHDR', 'IDAT', 'IEND'])
    for (let i = 3; i < gridPng.pixels.length; i += 4) expect(gridPng.pixels[i]).toBe(255)
    expect(pngPixelAt(gridPng, 30, 30)).toEqual([255, 0, 0, 255])
    expectPixelNear(pngPixelAt(gridPng, 34, 30), [127, 255, 127, 255], 2)
    expect(pngPixelAt(gridPng, 30, 34)).toEqual([255, 255, 255, 255])
    expect(pngPixelAt(gridPng, 34, 34)).toEqual([0, 0, 255, 255])
    expect(pngPixelAt(gridPng, 28, 28)).toEqual([59, 91, 219, 255])
    expect(pngPixelAt(gridPng, 29, 3)).toEqual([17, 24, 39, 255])
    expect(pngPixelAt(gridPng, 0, 0)).toEqual([247, 248, 250, 255])

    await expect(page.getByTestId('pgrid-preview')).toBeVisible({ timeout: 15_000 })
    await expect
      .poll(async () => {
        await moveOverPreviewGrid(page, 1, 1, 28, 4, 36, 36)
        return page.getByTestId('pgrid-inspect').innerText()
      }, { timeout: 15_000 })
      .toBe('x=1, y=1 · RGBA(0, 0, 255, 255)')
    await expect
      .poll(async () => {
        await moveOverPreviewGrid(page, 0, 1, 28, 4, 36, 36)
        return page.getByTestId('pgrid-inspect').innerText()
      }, { timeout: 15_000 })
      .toMatch(/^x=0, y=1 · RGBA\(\d+, \d+, \d+, 0\)$/)

    await clearFiles(page, 'pgrid')
    await setControl(page, 'pgrid-scale', '4')
    await setControl(page, 'pgrid-label-every', '2')
    // Three cells put both the minor (x=32) and major (x=36) lines inside the PNG.
    const widerPng = solidPng(3, 2, [255, 0, 0, 255])
    await page.getByTestId('pgrid-file-input').setInputFiles({ name: 'pixels.png', mimeType: 'image/png', buffer: widerPng })
    await page.getByTestId('pgrid-process').click()
    await expect(page.getByTestId('pgrid-summary')).toHaveText('4px cell · labels every 2px · 40×36', { timeout: 30_000 })
    const gridPng2 = decodeRgbaPng((await downloadBytes(page, 'pgrid-download', /^pixels-pixel-grid\.png$/)).bytes)
    expect(pngPixelAt(gridPng2, 32, 30)).toEqual([190, 198, 212, 255])
    expect(pngPixelAt(gridPng2, 36, 30)).toEqual([59, 91, 219, 255])

    expect(await page.evaluate(() => window.memejpgPixelGrid!.v1.configure({ scale: 1, labelEvery: 0 }))).toMatchObject({
      ok: true,
      value: {
        config: { scale: 4, labelEvery: 2 },
        warnings: [
          { field: 'scale', reason: 'expected-integer-4-64' },
          { field: 'labelEvery', reason: 'expected-integer-1-16' },
        ],
      },
    })
    expect(await page.evaluate(() => window.memejpgPixelGrid!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'PGRID-1001' } })
    await setControl(page, 'pgrid-scale', '1')
    await page.getByTestId('pgrid-process').click()
    await expect(page.getByTestId('pgrid-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgPixelGrid!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PGRID-1001' } } })

    await clearFiles(page, 'pgrid')
    await setControl(page, 'pgrid-scale', '16')
    await page.getByTestId('pgrid-file-input').setInputFiles({ name: 'too-big-out.png', mimeType: 'image/png', buffer: solidPng(512, 512, [100, 150, 200, 255]) })
    await page.getByTestId('pgrid-process').click()
    await expect(page.getByTestId('pgrid-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgPixelGrid!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PGRID-1004' } } })

    await clearFiles(page, 'pgrid')
    await page.getByTestId('pgrid-file-input').setInputFiles({ name: 'cancel-pgrid.png', mimeType: 'image/png', buffer: solidPng(480, 480, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgPixelGrid!.v1
      const startedJob = await api.process({ config: { scale: 4, labelEvery: 1 } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, PGRID_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('B34 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'png-palette-quantize', api: QUANT_API, prefix: 'quant', title: 'PNG palette quantization', apiPrefix: 'QUANT', zh: 'PNG 调色板量化', entry: /PngPaletteQuantizeView/ },
      { slug: 'frames-to-gif', api: GIFSEQ_API, prefix: 'gifseq', title: 'Image sequence to GIF', apiPrefix: 'GIFSEQ', zh: '序列图合成 GIF', entry: /FramesToGifView/ },
      { slug: 'pixel-grid', api: PGRID_API, prefix: 'pgrid', title: 'Pixel grid preview', apiPrefix: 'PGRID', zh: '像素网格预览', entry: /PixelGridView/ },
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
      await expect(page.getByTestId(`${route.prefix}-api-example`)).toContainText(`${route.prefix}-file-input`)
      await page.keyboard.press('Escape')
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
        expect(note, `${route.slug} ${locale} note line`).not.toMatch(/quant\.|gifseq\.|pixelGrid\./)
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
