import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNGOPT_API = 'memejpgPngLosslessOptimize'
const BLURBG_API = 'memejpgBlurBackground'
const GAUSS_API = 'memejpgGaussianBlur'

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
function ihdr(width: number, height: number, colorType = 6): Buffer {
  const out = Buffer.alloc(13)
  out.writeUInt32BE(width, 0)
  out.writeUInt32BE(height, 4)
  out[8] = 8
  out[9] = colorType
  return out
}
function pngFromRaw(width: number, height: number, rgba: Buffer, level = 6, colorType = 6): Buffer {
  const channels = colorType === 6 ? 4 : 3
  const stride = width * channels
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr(width, height, colorType)),
    pngChunk('IDAT', deflateSync(raw, { level })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}
function pngFromPixels(width: number, height: number, pixels: number[][], level = 6): Buffer {
  if (pixels.length !== width * height) throw new Error('pixel count mismatch')
  const rgba = Buffer.alloc(width * height * 4)
  pixels.forEach((pixel, index) => rgba.set(pixel, index * 4))
  return pngFromRaw(width, height, rgba, level)
}
function solidPng(width: number, height: number, rgba: number[], level = 1): Buffer {
  const pixels = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i += 1) pixels.set(rgba, i * 4)
  return pngFromRaw(width, height, pixels, level)
}

interface DecodedPng {
  width: number
  height: number
  bitDepth: number
  colorType: number
  channels: number
  pixels: number[]
  filters: number[]
  chunks: Array<{ type: string; data: Buffer; raw: Buffer }>
}
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}
function decodePng(bytes: Buffer): DecodedPng {
  expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
  const chunks: Array<{ type: string; data: Buffer; raw: Buffer }> = []
  let offset = 8
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    const raw = bytes.subarray(offset, offset + 12 + length)
    expect(bytes.readUInt32BE(offset + 8 + length), `${type} CRC`).toBe(crc32(bytes.subarray(offset + 4, offset + 8 + length)))
    chunks.push({ type, data, raw })
    offset += 12 + length
  }
  const header = chunks.find((chunk) => chunk.type === 'IHDR')!.data
  const width = header.readUInt32BE(0)
  const height = header.readUInt32BE(4)
  const bitDepth = header[8]
  const colorType = header[9]
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 1
  const stride = width * channels
  const idat = Buffer.concat(chunks.filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.data))
  const raw = inflateSync(idat)
  const pixels = new Array<number>(width * height * channels).fill(0)
  const filters: number[] = []
  let previous = new Uint8Array(stride)
  for (let y = 0; y < height; y += 1) {
    const row = y * (stride + 1)
    const filter = raw[row]
    filters.push(filter)
    const current = new Uint8Array(stride)
    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? current[x - channels] : 0
      const up = previous[x]
      const upLeft = x >= channels ? previous[x - channels] : 0
      const predictor = filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? up : filter === 3 ? (left + up) >> 1 : paeth(left, up, upLeft)
      current[x] = (raw[row + 1 + x] + predictor) & 255
    }
    for (let x = 0; x < stride; x += 1) pixels[y * stride + x] = current[x]
    previous = current
  }
  return { width, height, bitDepth, colorType, channels, pixels, filters, chunks }
}
function rgbaAt(image: DecodedPng, x: number, y: number): number[] {
  const at = (y * image.width + x) * image.channels
  return image.pixels.slice(at, at + image.channels)
}
function buildMetadataPng(width: number, height: number, pixels: number[][], level = 0): { bytes: Buffer; metadata: Array<[string, Buffer]> } {
  const rgba = Buffer.alloc(width * height * 4)
  pixels.forEach((pixel, index) => rgba.set(pixel, index * 4))
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const before: Array<[string, Buffer]> = [
    ['sRGB', Buffer.from([0])],
    ['gAMA', Buffer.from([0, 0, 177, 143])],
    ['tEXt', Buffer.from('Comment\0keep metadata marker', 'latin1')],
    ['eXIf', Buffer.from([0x49, 0x49, 42, 0, 8, 0, 0, 0])],
  ]
  const after: Array<[string, Buffer]> = [['tIME', Buffer.from([7, 232, 1, 2, 3, 4, 5])]]
  const bytes = Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr(width, height, 6)),
    ...before.map(([type, data]) => pngChunk(type, data)),
    pngChunk('IDAT', deflateSync(raw, { level })),
    ...after.map(([type, data]) => pngChunk(type, data)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
  return { bytes, metadata: [...before, ...after] }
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

test.describe('B35 image toolkit', () => {
  test('png-lossless-optimize truly preserves samples and metadata, rejects unsupported/corrupt PNG, reports original when not smaller and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/png-lossless-optimize?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, PNGOPT_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('PNG Lossless Optimizer')
    await expect(page.locator('.tk-note')).toContainText('True lossless optimization for static non-interlaced 8-bit RGB or RGBA PNG only')
    await expect(page.locator('.tk-note')).toContainText('Not Canvas re-encoding and not palette quantization')
    await expect(page.getByTestId('pngopt-privacy')).toContainText('Privacy reminder')
    await expect(page.getByTestId('pngopt-privacy')).toContainText('metadata are preserved on purpose')

    const pixels = [
      [10, 20, 30, 0], [255, 0, 0, 255], [0, 255, 0, 128],
      [1, 2, 3, 4], [200, 100, 50, 255], [7, 8, 9, 0],
    ]
    const source = buildMetadataPng(3, 2, pixels, 0)
    await page.getByTestId('pngopt-file-input').setInputFiles({ name: 'meta.png', mimeType: 'image/png', buffer: source.bytes })
    await page.getByTestId('pngopt-process').click()
    await expect(page.getByTestId('pngopt-result')).toContainText('meta-optimized.png', { timeout: 30_000 })
    await expect(page.getByTestId('pngopt-summary')).toContainText('saved')
    await expect(page.locator('p[data-testid="pngopt-status"]')).toContainText('filters (0)')
    const downloaded = decodePng((await downloadBytes(page, 'pngopt-download', /^meta-optimized\.png$/)).bytes)
    expect(downloaded.width).toBe(3)
    expect(downloaded.height).toBe(2)
    expect(downloaded.bitDepth).toBe(8)
    expect(downloaded.colorType).toBe(6)
    expect(downloaded.chunks.map((chunk) => chunk.type)).toEqual(['IHDR', 'sRGB', 'gAMA', 'tEXt', 'eXIf', 'IDAT', 'tIME', 'IEND'])
    expect(downloaded.filters.every((filter) => filter >= 0 && filter <= 4)).toBe(true)
    expect(downloaded.pixels).toEqual(pixels.flat())
    // Hidden RGB at alpha=0 survived exactly.
    expect(rgbaAt(downloaded, 0, 0)).toEqual([10, 20, 30, 0])
    for (const [type, data] of source.metadata) {
      const found = downloaded.chunks.find((chunk) => chunk.type === type)
      expect(found?.data.equals(data), `${type} preserved byte-for-byte`).toBe(true)
    }
    const apiResult = await page.evaluate(async () => {
      const api = window.memejpgPngLosslessOptimize!.v1
      const started = await api.process()
      return { started, caps: api.capabilities() }
    })
    expect(apiResult.caps).toMatchObject({ ok: true, value: { tool: 'png-lossless-optimize', output: { formats: ['image/png'], pngColorType: [2, 6], bitDepth: 8 } } })
    expect(apiResult.started).toMatchObject({ ok: true })
    if (apiResult.started.ok && apiResult.started.value) {
      const snapshot = await waitForJob(page, PNGOPT_API, apiResult.started.value.jobId)
      expect(snapshot?.results?.[0]).toMatchObject({ name: 'meta-optimized.png', mime: 'image/png', width: 3, height: 2 })
      expect((snapshot?.results?.[0] as { pngOptimize?: Record<string, unknown> } | undefined)?.pngOptimize).toMatchObject({
        width: 3, height: 2, colorType: 6, bitDepth: 8, channels: 4, metadataPreserved: true,
        originalFilters: [0], preservedChunkTypes: ['sRGB', 'gAMA', 'tEXt', 'eXIf', 'tIME'],
      })
    }

    await clearFiles(page, 'pngopt')
    const indexed = Buffer.concat([
      PNG_SIGNATURE,
      pngChunk('IHDR', ihdr(1, 1, 3)),
      pngChunk('PLTE', Buffer.from([0, 0, 0])),
      pngChunk('IDAT', deflateSync(Buffer.from([0, 0]))),
      pngChunk('IEND', Buffer.alloc(0)),
    ])
    await page.getByTestId('pngopt-file-input').setInputFiles({ name: 'indexed.png', mimeType: 'image/png', buffer: indexed })
    await page.getByTestId('pngopt-process').click()
    await expect(page.getByTestId('pngopt-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgPngLosslessOptimize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PNGOPT-1003' } } })

    await clearFiles(page, 'pngopt')
    const corrupt = source.bytes.slice()
    corrupt[corrupt.length - 13] ^= 1
    await page.getByTestId('pngopt-file-input').setInputFiles({ name: 'corrupt.png', mimeType: 'image/png', buffer: corrupt })
    await page.getByTestId('pngopt-process').click()
    await expect(page.getByTestId('pngopt-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgPngLosslessOptimize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PNGOPT-1002' } } })
    expect(await page.evaluate(() => window.memejpgPngLosslessOptimize!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'PNGOPT-1001' } })
    expect(await page.evaluate(() => window.memejpgPngLosslessOptimize!.v1.configure({}))).toMatchObject({ ok: true, value: { config: {}, warnings: [] } })

    await clearFiles(page, 'pngopt')
    await page.getByTestId('pngopt-file-input').setInputFiles({ name: 'cancel-pngopt.png', mimeType: 'image/png', buffer: solidPng(1024, 1024, [90, 120, 150, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgPngLosslessOptimize!.v1
      const startedJob = await api.process({ config: {} })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, PNGOPT_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('blur-background composes sharp contain foreground over cover blurred background with explicit color/alpha, validation and cancellation', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/blur-background?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, BLURBG_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Blurred Background Canvas')
    await expect(page.locator('.tk-note')).toContainText('Sharp complete foreground')
    await expect(page.locator('.tk-note')).toContainText('not a plain solid-color or transparent pad')
    await expect(page.getByTestId('blurbg-width')).toHaveValue('1080')
    await expect(page.getByTestId('blurbg-height')).toHaveValue('1080')
    await expect(page.getByTestId('blurbg-radius')).toHaveValue('16')
    await expect(page.getByTestId('blurbg-background')).toHaveValue('#ffffff')

    const source = pngFromPixels(4, 2, [
      [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 255, 255],
      [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 255, 255],
    ])
    await setControl(page, 'blurbg-width', '4')
    await setControl(page, 'blurbg-height', '8')
    await setControl(page, 'blurbg-radius', '0')
    await setControl(page, 'blurbg-background', '#000000')
    await page.getByTestId('blurbg-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: source })
    await page.getByTestId('blurbg-process').click()
    await expect(page.getByTestId('blurbg-result')).toContainText('wide-blur-background.png', { timeout: 30_000 })
    await expect(page.getByTestId('blurbg-summary')).toHaveText('4×8 · blur 0 px · foreground 4×2')
    const geometry = decodePng((await downloadBytes(page, 'blurbg-download', /^wide-blur-background\.png$/)).bytes)
    expect([geometry.width, geometry.height]).toEqual([4, 8])
    expect(geometry.bitDepth).toBe(8)
    expect(geometry.colorType).toBe(6)
    expect(rgbaAt(geometry, 0, 3)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(geometry, 1, 3)).toEqual([0, 255, 0, 255])
    expect(rgbaAt(geometry, 2, 3)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(geometry, 3, 3)).toEqual([255, 255, 255, 255])
    expect(rgbaAt(geometry, 0, 4)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(geometry, 3, 4)).toEqual([255, 255, 255, 255])
    expect(rgbaAt(geometry, 0, 0)).toEqual([0, 223, 32, 255])
    expect(rgbaAt(geometry, 3, 0)).toEqual([0, 32, 223, 255])
    for (let y = 0; y < 8; y += 1) for (let x = 0; x < 4; x += 1) expect(rgbaAt(geometry, x, y)[3]).toBe(255)

    await clearFiles(page, 'blurbg')
    const alphaSource = pngFromPixels(2, 2, [
      [255, 0, 0, 0], [200, 100, 50, 128],
      [0, 0, 0, 255], [12, 34, 56, 255],
    ])
    await setControl(page, 'blurbg-width', '2')
    await setControl(page, 'blurbg-height', '2')
    await setControl(page, 'blurbg-background', '#112233')
    await page.getByTestId('blurbg-file-input').setInputFiles({ name: 'alpha.png', mimeType: 'image/png', buffer: alphaSource })
    await page.getByTestId('blurbg-process').click()
    await expect(page.getByTestId('blurbg-result')).toContainText('alpha-blur-background.png', { timeout: 30_000 })
    const alpha = decodePng((await downloadBytes(page, 'blurbg-download', /^alpha-blur-background\.png$/)).bytes)
    expect(rgbaAt(alpha, 0, 0)).toEqual([17, 34, 51, 255])
    expect(rgbaAt(alpha, 0, 1)).toEqual([0, 0, 0, 255])
    expect(rgbaAt(alpha, 1, 1)).toEqual([12, 34, 56, 255])

    expect(await page.evaluate(() => window.memejpgBlurBackground!.v1.configure({ width: 0, height: 5000, blurRadius: 65, background: 'white' }))).toMatchObject({
      ok: true,
      value: {
        config: { width: 2, height: 2, blurRadius: 0, background: '#112233' },
        warnings: [
          { field: 'width', reason: 'expected-integer-1-4096' },
          { field: 'height', reason: 'expected-integer-1-4096' },
          { field: 'blurRadius', reason: 'expected-integer-0-64' },
          { field: 'background', reason: 'expected-hex-rrggbb' },
        ],
      },
    })
    expect(await page.evaluate(() => window.memejpgBlurBackground!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'BLURBG-1001' } })
    await setControl(page, 'blurbg-width', '0')
    await page.getByTestId('blurbg-process').click()
    await expect(page.getByTestId('blurbg-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgBlurBackground!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BLURBG-1001' } } })
    await setControl(page, 'blurbg-width', '2000')
    await setControl(page, 'blurbg-height', '2001')
    await page.getByTestId('blurbg-process').click()
    await expect(page.getByTestId('blurbg-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgBlurBackground!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BLURBG-1004' } } })
    await setControl(page, 'blurbg-width', '2')
    await setControl(page, 'blurbg-height', '2')

    await clearFiles(page, 'blurbg')
    await page.getByTestId('blurbg-file-input').setInputFiles({ name: 'cancel-blurbg.png', mimeType: 'image/png', buffer: solidPng(512, 512, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgBlurBackground!.v1
      const startedJob = await api.process({ config: { width: 1024, height: 1024, blurRadius: 16, background: '#ffffff' } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, BLURBG_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('gaussian-blur applies explicit separable sigma/radius/boundary with premultiplied alpha, validation and cancellation', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/gaussian-blur?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, GAUSS_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Gaussian Blur')
    await expect(page.locator('.tk-note')).toContainText('Full-canvas separable Gaussian convolution on premultiplied RGBA')
    await expect(page.locator('.tk-note')).toContainText('Not directional motion blur, sharpening or median denoise')
    await expect(page.getByTestId('gauss-sigma')).toHaveValue('2')
    await expect(page.getByTestId('gauss-radius')).toHaveValue('6')
    await expect(page.getByTestId('gauss-boundary')).toHaveValue('clamp')

    const delta = pngFromPixels(5, 1, [
      [255, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255],
    ])
    await setControl(page, 'gauss-sigma', '1')
    await setControl(page, 'gauss-radius', '2')
    await page.getByTestId('gauss-boundary').selectOption('clamp')
    await page.getByTestId('gauss-file-input').setInputFiles({ name: 'delta.png', mimeType: 'image/png', buffer: delta })
    await page.getByTestId('gauss-process').click()
    await expect(page.getByTestId('gauss-result')).toContainText('delta-gaussian-blur.png', { timeout: 30_000 })
    await expect(page.getByTestId('gauss-summary')).toHaveText('σ 1 · radius 2 px · Clamp (replicate edge) · 5×1')
    const clamp = decodePng((await downloadBytes(page, 'gauss-download', /^delta-gaussian-blur\.png$/)).bytes)
    const weights = (() => {
      const raw: number[] = []
      let sum = 0
      for (let k = -2; k <= 2; k += 1) {
        const value = Math.exp(-(k * k) / 2)
        raw.push(value)
        sum += value
      }
      return raw.map((value) => value / sum)
    })()
    expect(clamp.width).toBe(5)
    expect(clamp.height).toBe(1)
    expect(clamp.bitDepth).toBe(8)
    expect(clamp.colorType).toBe(6)
    expect(rgbaAt(clamp, 0, 0)[0]).toBe(Math.round(255 * Math.min(1, weights[0] + weights[1] + weights[2])))
    expect(rgbaAt(clamp, 1, 0)[0]).toBe(Math.round(255 * Math.min(1, weights[0] + weights[1])))
    expect(rgbaAt(clamp, 2, 0)[0]).toBe(Math.round(255 * weights[0]))
    expect(rgbaAt(clamp, 3, 0)[0]).toBe(0)
    expect(rgbaAt(clamp, 4, 0)[0]).toBe(0)

    await page.getByTestId('gauss-boundary').selectOption('wrap')
    await page.getByTestId('gauss-process').click()
    await expect(page.getByTestId('gauss-result')).toContainText('delta-gaussian-blur.png', { timeout: 30_000 })
    const wrap = decodePng((await downloadBytes(page, 'gauss-download', /^delta-gaussian-blur\.png$/)).bytes)
    expect(rgbaAt(wrap, 0, 0)[0]).toBe(Math.round(255 * weights[2]))
    expect(rgbaAt(wrap, 1, 0)[0]).toBe(Math.round(255 * weights[1]))
    expect(rgbaAt(wrap, 2, 0)[0]).toBe(Math.round(255 * weights[0]))
    expect(rgbaAt(wrap, 3, 0)[0]).toBe(Math.round(255 * weights[0]))
    expect(rgbaAt(wrap, 4, 0)[0]).toBe(Math.round(255 * weights[1]))

    await clearFiles(page, 'gauss')
    const hidden = pngFromPixels(3, 1, [
      [255, 0, 0, 0], [0, 0, 255, 255], [0, 255, 0, 0],
    ])
    await setControl(page, 'gauss-sigma', '1')
    await setControl(page, 'gauss-radius', '1')
    await page.getByTestId('gauss-boundary').selectOption('clamp')
    await page.getByTestId('gauss-file-input').setInputFiles({ name: 'alpha.png', mimeType: 'image/png', buffer: hidden })
    await page.getByTestId('gauss-process').click()
    await expect(page.getByTestId('gauss-result')).toContainText('alpha-gaussian-blur.png', { timeout: 30_000 })
    const blurred = decodePng((await downloadBytes(page, 'gauss-download', /^alpha-gaussian-blur\.png$/)).bytes)
    for (let x = 0; x < 3; x += 1) {
      const pixel = rgbaAt(blurred, x, 0)
      expect(pixel[0], `red no leak x=${x}`).toBe(0)
      expect(pixel[1], `green no leak x=${x}`).toBe(0)
      expect(pixel[2]).toBe(255)
      expect(pixel[3]).toBeGreaterThan(0)
    }
    const transparent = pngFromPixels(2, 1, [[123, 45, 67, 0], [99, 88, 77, 0]])
    await clearFiles(page, 'gauss')
    await page.getByTestId('gauss-file-input').setInputFiles({ name: 'clear.png', mimeType: 'image/png', buffer: transparent })
    await page.getByTestId('gauss-process').click()
    await expect(page.getByTestId('gauss-result')).toContainText('clear-gaussian-blur.png', { timeout: 30_000 })
    const cleared = decodePng((await downloadBytes(page, 'gauss-download', /^clear-gaussian-blur\.png$/)).bytes)
    expect(cleared.pixels).toEqual([0, 0, 0, 0, 0, 0, 0, 0])

    expect(await page.evaluate(() => window.memejpgGaussianBlur!.v1.configure({ sigma: 0, radius: 99, boundary: 'bad' }))).toMatchObject({
      ok: true,
      value: {
        config: { sigma: 1, radius: 1, boundary: 'clamp' },
        warnings: [
          { field: 'sigma', reason: 'expected-number-0.1-16' },
          { field: 'radius', reason: 'expected-integer-1-32' },
          { field: 'boundary', reason: 'expected-clamp-reflect-or-wrap' },
        ],
      },
    })
    expect(await page.evaluate(() => window.memejpgGaussianBlur!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'GAUSS-1001' } })
    await setControl(page, 'gauss-sigma', '0')
    await page.getByTestId('gauss-process').click()
    await expect(page.getByTestId('gauss-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgGaussianBlur!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'GAUSS-1001' } } })
    await setControl(page, 'gauss-sigma', '1')
    await clearFiles(page, 'gauss')
    await page.getByTestId('gauss-file-input').setInputFiles({ name: 'cancel-gauss.png', mimeType: 'image/png', buffer: solidPng(480, 480, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgGaussianBlur!.v1
      const startedJob = await api.process({ config: { sigma: 1, radius: 32, boundary: 'reflect' } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, GAUSS_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('B35 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'png-lossless-optimize', api: PNGOPT_API, prefix: 'pngopt', title: 'PNG Lossless Optimizer', apiPrefix: 'PNGOPT', zh: 'PNG 无损优化', entry: /PngLosslessOptimizeView/ },
      { slug: 'blur-background', api: BLURBG_API, prefix: 'blurbg', title: 'Blurred Background Canvas', apiPrefix: 'BLURBG', zh: '模糊背景填充画布', entry: /BlurBackgroundView/ },
      { slug: 'gaussian-blur', api: GAUSS_API, prefix: 'gauss', title: 'Gaussian Blur', apiPrefix: 'GAUSS', zh: '高斯模糊', entry: /GaussianBlurView/ },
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
        expect(note, `${route.slug} ${locale} note line`).not.toMatch(/pngopt\.|blurbg\.|gauss\./)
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
