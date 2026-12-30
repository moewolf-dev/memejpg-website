import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const EDGE_API = 'memejpgEdgeDetect'
const SHADOW_API = 'memejpgAlphaShadow'
const SSIM_API = 'memejpgSsim'
const SSIM_C1 = 6.5025
const SSIM_C2 = 58.5225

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

async function setColor(page: Page, testId: string, value: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = next
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}

async function downloadBytes(page: Page, testId: string, namePattern?: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  if (namePattern) expect(download.suggestedFilename()).toMatch(namePattern)
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(path) }
}

// 9×7 vertical step: left columns x<4 are alpha=0 with bright hidden RGB (must be
// treated as gray 0), right columns are opaque white. With the fixed binomial
// Gaussian and Sobel/NMS this yields two tied NMS columns (x=3 and x=4) across the
// 7 interior rows y=1..5 and no border edges: exactly 10 opaque edge pixels.
function edgeStepFixture(): Buffer {
  const width = 9
  const height = 7
  const pixels: number[][] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      pixels.push(x < 4 ? [250, 10, 200, 0] : [255, 255, 255, 255])
    }
  }
  return pngFromPixels(width, height, pixels)
}

function edgeStepExpected(): number[][] {
  const width = 9
  const height = 7
  const out: number[][] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const on = (x === 3 || x === 4) && y >= 1 && y <= 5
      out.push(on ? [255, 255, 255, 255] : [0, 0, 0, 255])
    }
  }
  return out
}

// 3×2 source with one opaque pixel, hidden RGB in alpha=0 pixels, and a
// semi-transparent pixel [100,150,200,153]. alpha 153 = 3/5 × 255 and every RGB
// channel is a multiple of 5, so all alpha-premultiplied channel values are exact
// integers across browser engines.
// Shadow config: color #ff0000, opacity 50, offsetX 1, offsetY -1, blurRadius 0.
// Canvas expands to 4×3 (top padding 1 for the negative Y offset).
const SHADOW_FIXTURE_PIXELS = [
  [10, 20, 30, 255], [200, 100, 50, 0], [0, 0, 0, 0],
  [0, 0, 0, 0], [100, 150, 200, 153], [255, 255, 255, 0],
]
const SHADOW_EXPECTED = [
  // row 0: only shifted red shadow (opaque source alpha 255 × 50% -> 128)
  [0, 0, 0, 0], [255, 0, 0, 128], [0, 0, 0, 0], [0, 0, 0, 0],
  // row 1: original row 0; semi-transparent source at x1,y1 casts red shadow (153×50%=77)
  [10, 20, 30, 255], [0, 0, 0, 0], [255, 0, 0, 77], [0, 0, 0, 0],
  // row 2: original row 1; alpha=0 hidden RGB cleared
  [0, 0, 0, 0], [100, 150, 200, 153], [0, 0, 0, 0], [0, 0, 0, 0],
]

// 6×5 equal-size SSIM fixtures (smaller than the default 7×7 window, exercising
// reflect-101). Semi-transparent pixels use exact-premultiply RGB/alpha pairs:
// alpha 85/170 with RGB multiples of 3, alpha 153 with RGB multiples of 5.
// Alpha-0 pixels carry different hidden RGB in A and B and must flatten to white bg.
const SSIM_A_PIXELS = [
  [250, 0, 250, 0], [200, 100, 50, 204], [0, 0, 0, 0], [255, 255, 255, 255], [100, 150, 200, 153], [10, 20, 30, 255],
  [12, 24, 36, 170], [200, 100, 50, 204], [255, 255, 255, 255], [1, 2, 3, 0], [100, 150, 200, 153], [10, 20, 30, 255],
  [0, 0, 0, 255], [10, 20, 30, 255], [120, 60, 30, 85], [200, 100, 50, 204], [12, 24, 36, 170], [9, 8, 7, 0],
  [255, 255, 255, 255], [12, 24, 36, 170], [100, 150, 200, 153], [120, 60, 30, 85], [10, 20, 30, 255], [200, 100, 50, 204],
  [120, 60, 30, 85], [0, 0, 0, 0], [10, 20, 30, 255], [255, 255, 255, 255], [12, 24, 36, 170], [100, 150, 200, 153],
]
const SSIM_B_PIXELS = [
  [0, 250, 0, 0], [200, 100, 50, 204], [250, 0, 250, 0], [250, 250, 250, 255], [100, 150, 200, 153], [10, 20, 30, 255],
  [12, 24, 36, 170], [200, 100, 50, 204], [0, 0, 0, 0], [255, 255, 255, 255], [100, 150, 200, 153], [40, 20, 10, 255],
  [0, 0, 0, 255], [10, 20, 30, 255], [126, 63, 33, 85], [200, 100, 50, 204], [12, 24, 36, 170], [0, 0, 0, 0],
  [255, 255, 255, 255], [12, 24, 36, 170], [100, 150, 200, 153], [120, 60, 30, 85], [60, 60, 60, 255], [200, 100, 50, 204],
  [120, 60, 30, 85], [0, 0, 0, 0], [10, 20, 30, 255], [250, 250, 250, 255], [12, 24, 36, 170], [100, 150, 200, 153],
]

function reflect101(index: number, size: number): number {
  if (size === 1) return 0
  const period = 2 * (size - 1)
  let m = index % period
  if (m < 0) m += period
  return m < size ? m : period - m
}

function referenceSsim(pixelsA: number[][], pixelsB: number[][], width: number, height: number, windowSize: number, background: string) {
  const bg = [parseInt(background.slice(1, 3), 16), parseInt(background.slice(3, 5), 16), parseInt(background.slice(5, 7), 16)]
  const flatten = (pixels: number[][]) => {
    return pixels.map(([r, g, b, a]) => {
      const [cr, cg, cb] = [r, g, b].map((c, index) => {
        if (a === 0) return bg[index]
        if (a === 255) return c
        return Math.round((c * a + bg[index] * (255 - a)) / 255)
      })
      return Math.max(0, Math.min(255, Math.round(0.2126 * cr + 0.7152 * cg + 0.0722 * cb)))
    })
  }
  const la = flatten(pixelsA)
  const lb = flatten(pixelsB)
  const radius = (windowSize - 1) / 2
  const N = windowSize * windowSize
  const map: number[] = []
  let sum = 0
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sa = 0
      let sb = 0
      let saa = 0
      let sbb = 0
      let sab = 0
      for (let ky = 0; ky < windowSize; ky += 1) {
        for (let kx = 0; kx < windowSize; kx += 1) {
          const xx = reflect101(x + kx - radius, width)
          const yy = reflect101(y + ky - radius, height)
          const va = la[yy * width + xx]
          const vb = lb[yy * width + xx]
          sa += va
          sb += vb
          saa += va * va
          sbb += vb * vb
          sab += va * vb
        }
      }
      const ua = sa / N
      const ub = sb / N
      const vya = Math.max(0, saa / N - ua * ua)
      const vyb = Math.max(0, sbb / N - ub * ub)
      const cov = sab / N - ua * ub
      const value = Math.max(-1, Math.min(1, ((2 * ua * ub + SSIM_C1) * (2 * cov + SSIM_C2)) / ((ua * ua + ub * ub + SSIM_C1) * (vya + vyb + SSIM_C2))))
      map.push(value)
      sum += value
      if (value < min) min = value
      if (value > max) max = value
    }
  }
  return { map, mssim: sum / (width * height), min, max }
}

test.describe('B28 image toolkit', () => {
  test('edge-detect produces an exact opaque Canny edge map, validates thresholds/limits and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/edge-detect?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, EDGE_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Canny Edge Detector')
    await expect(page.locator('.tk-note')).toContainText('Canny-style edge map')
    await expect(page.locator('.tk-note')).toContainText('Not emboss or sharpen')
    await expect(page.locator('.tk-note')).toContainText('Transparent pixels count as black')
    await expect(page.getByTestId('edge-low-threshold')).toHaveValue('30')
    await expect(page.getByTestId('edge-high-threshold')).toHaveValue('90')

    await page.getByTestId('edge-file-input').setInputFiles({ name: 'step.png', mimeType: 'image/png', buffer: edgeStepFixture() })
    await page.getByTestId('edge-process').click()
    await expect(page.getByTestId('edge-result')).toContainText('step-edges.png', { timeout: 30_000 })
    await expect(page.getByTestId('edge-result')).toContainText('9 × 7')
    await expect(page.getByTestId('edge-summary')).toHaveText('9×7 · low 30 · high 90 · 10 edge pixels')
    await expect(page.getByTestId('edge-preview')).toBeVisible()

    const out = await downloadBytes(page, 'edge-download', /^step-edges\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(out.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([9, 7])
    const expected = edgeStepExpected()
    for (let index = 0; index < expected.length; index += 1) {
      expect(pixelAt(image, index % 9, Math.floor(index / 9)), `edge pixel ${index}`).toEqual(expected[index])
    }
    const configured = await page.evaluate(() =>
      (window as unknown as { memejpgEdgeDetect: { v1: { configure(input: unknown): unknown } } }).memejpgEdgeDetect.v1.configure({
        lowThreshold: 300,
        highThreshold: -1,
      }),
    )
    expect(configured).toMatchObject({
      ok: true,
      value: {
        config: { lowThreshold: 30, highThreshold: 90 },
        warnings: [
          { field: 'lowThreshold', reason: 'expected-integer-0-255' },
          { field: 'highThreshold', reason: 'expected-integer-0-255' },
        ],
      },
    })
    expect(
      await page.evaluate(() =>
        (window as unknown as { memejpgEdgeDetect: { v1: { configure(input: unknown): unknown } } }).memejpgEdgeDetect.v1.configure({
          lowThreshold: 100,
          highThreshold: 50,
        }),
      ),
    ).toMatchObject({ ok: true, value: { config: { lowThreshold: 30, highThreshold: 90 }, warnings: [{ field: 'thresholdRange', reason: 'expected-low-lte-high' }] } })

    await page.getByTestId('edge-low-threshold').fill('100')
    await page.getByTestId('edge-high-threshold').fill('50')
    await page.getByTestId('edge-process').click()
    await expect(page.getByTestId('edge-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgEdgeDetect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'EDGE-1001' } } })

    await page.getByTestId('edge-low-threshold').fill('200')
    await page.getByTestId('edge-high-threshold').fill('200')
    await page.getByTestId('edge-process').click()
    await expect(page.getByTestId('edge-summary')).toHaveText('9×7 · low 200 · high 200 · 0 edge pixels', { timeout: 30_000 })
    const empty = pngPixels((await downloadBytes(page, 'edge-download', /^step-edges\.png$/)).bytes)
    expect(empty.data.every((v, i) => (i % 4 === 3 ? v === 255 : v === 0))).toBe(true)

    await page.getByTestId('edge-clear-files').click()
    await page.getByTestId('edge-file-input').setInputFiles({ name: 'too-wide.png', mimeType: 'image/png', buffer: solidPng(4097, 1, [100, 150, 200, 255]) })
    await page.getByTestId('edge-process').click()
    await expect(page.getByTestId('edge-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgEdgeDetect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'EDGE-1004' } } })

    await page.getByTestId('edge-clear-files').click()
    await page.getByTestId('edge-file-input').setInputFiles({ name: 'cancel-edge.png', mimeType: 'image/png', buffer: solidPng(512, 512, [60, 120, 180, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgEdgeDetect!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, EDGE_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('alpha-shadow expands the canvas, ignores hidden RGB, preserves exact semi-transparent pixels, blurs and validates limits', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/alpha-shadow?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, SHADOW_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Transparent Shadow')
    await expect(page.locator('.tk-note')).toContainText('real alpha')
    await expect(page.locator('.tk-note')).toContainText('never expose hidden RGB')
    await expect(page.getByTestId('shadow-color')).toHaveValue('#000000')
    await expect(page.getByTestId('shadow-opacity')).toHaveValue('40')
    await expect(page.getByTestId('shadow-offset-x')).toHaveValue('8')
    await expect(page.getByTestId('shadow-offset-y')).toHaveValue('8')
    await expect(page.getByTestId('shadow-blur')).toHaveValue('4')

    await setColor(page, 'shadow-color', '#ff0000')
    await page.getByTestId('shadow-opacity').fill('50')
    await page.getByTestId('shadow-offset-x').fill('1')
    await page.getByTestId('shadow-offset-y').fill('-1')
    await page.getByTestId('shadow-blur').fill('0')
    await page.getByTestId('shadow-file-input').setInputFiles({
      name: 'shadow-src.png',
      mimeType: 'image/png',
      buffer: pngFromPixels(3, 2, SHADOW_FIXTURE_PIXELS),
    })
    await page.getByTestId('shadow-process').click()
    await expect(page.getByTestId('shadow-result')).toContainText('shadow-src-shadow.png', { timeout: 30_000 })
    await expect(page.getByTestId('shadow-result')).toContainText('4 × 3')
    await expect(page.getByTestId('shadow-summary')).toHaveText('4×3 · offset 1,-1 · blur 0 · opacity 50%')
    await expect(page.getByTestId('shadow-preview')).toBeVisible()

    const out = await downloadBytes(page, 'shadow-download', /^shadow-src-shadow\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(out.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([4, 3])
    for (let index = 0; index < SHADOW_EXPECTED.length; index += 1) {
      expect(pixelAt(image, index % 4, Math.floor(index / 4)), `shadow pixel ${index}`).toEqual(SHADOW_EXPECTED[index])
    }
    // Hidden RGB in alpha=0 input cells is cleared.
    expect(pixelAt(image, 1, 1)).toEqual([0, 0, 0, 0])
    expect(pixelAt(image, 2, 2)).toEqual([0, 0, 0, 0])

    // Blur radius 1 on a 1×1 opaque source: separable [1,2,1]^2/16 on #00ff00, opacity 100.
    await page.getByTestId('shadow-clear-files').click()
    await setColor(page, 'shadow-color', '#00ff00')
    await page.getByTestId('shadow-opacity').fill('100')
    await page.getByTestId('shadow-offset-x').fill('0')
    await page.getByTestId('shadow-offset-y').fill('0')
    await page.getByTestId('shadow-blur').fill('1')
    await page.getByTestId('shadow-file-input').setInputFiles({
      name: 'dot.png',
      mimeType: 'image/png',
      buffer: solidPng(1, 1, [10, 20, 30, 255]),
    })
    await page.getByTestId('shadow-process').click()
    await expect(page.getByTestId('shadow-result')).toContainText('dot-shadow.png', { timeout: 30_000 })
    await expect(page.getByTestId('shadow-result')).toContainText('3 × 3')
    await expect(page.getByTestId('shadow-summary')).toHaveText('3×3 · offset 0,0 · blur 1 · opacity 100%')
    const blurred = pngPixels((await downloadBytes(page, 'shadow-download', /^dot-shadow\.png$/)).bytes)
    expect(pixelAt(blurred, 1, 1)).toEqual([10, 20, 30, 255])
    expect(pixelAt(blurred, 0, 0)).toEqual([0, 255, 0, 16])
    expect(pixelAt(blurred, 2, 0)).toEqual([0, 255, 0, 16])
    expect(pixelAt(blurred, 0, 2)).toEqual([0, 255, 0, 16])
    expect(pixelAt(blurred, 2, 2)).toEqual([0, 255, 0, 16])
    expect(pixelAt(blurred, 1, 0)).toEqual([0, 255, 0, 32])
    expect(pixelAt(blurred, 0, 1)).toEqual([0, 255, 0, 32])
    expect(pixelAt(blurred, 2, 1)).toEqual([0, 255, 0, 32])
    expect(pixelAt(blurred, 1, 2)).toEqual([0, 255, 0, 32])

    // API patch warnings keep previous values; UI invalid opacity fails SHADOW-1001.
    expect(
      await page.evaluate(() =>
        (window as unknown as { memejpgAlphaShadow: { v1: { configure(input: unknown): unknown } } }).memejpgAlphaShadow.v1.configure({
          color: 'red',
          opacity: 101,
          offsetX: 1.5,
          offsetY: 2000,
          blurRadius: 11,
        }),
      ),
    ).toMatchObject({
      ok: true,
      value: {
        config: { color: '#00ff00', opacity: 100, offsetX: 0, offsetY: 0, blurRadius: 1 },
        warnings: [
          { field: 'color', reason: 'expected-hex-color' },
          { field: 'opacity', reason: 'expected-0-100' },
          { field: 'offsetX', reason: 'expected-integer-minus1024-to-1024' },
          { field: 'offsetY', reason: 'expected-integer-minus1024-to-1024' },
          { field: 'blurRadius', reason: 'expected-integer-0-10' },
        ],
      },
    })
    await page.getByTestId('shadow-opacity').fill('101')
    await page.getByTestId('shadow-process').click()
    await expect(page.getByTestId('shadow-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgAlphaShadow!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'SHADOW-1001' } },
    })

    // A 4096×1 opaque source with a +1 px offset expands to 4097 px output -> SHADOW-1004.
    await page.getByTestId('shadow-clear-files').click()
    await page.getByTestId('shadow-opacity').fill('100')
    await page.getByTestId('shadow-blur').fill('0')
    await page.getByTestId('shadow-offset-x').fill('1')
    await page.getByTestId('shadow-offset-y').fill('0')
    await page.getByTestId('shadow-file-input').setInputFiles({
      name: 'too-wide-shadow.png',
      mimeType: 'image/png',
      buffer: solidPng(4096, 1, [100, 150, 200, 255]),
    })
    await page.getByTestId('shadow-process').click()
    await expect(page.getByTestId('shadow-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgAlphaShadow!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'SHADOW-1004' } },
    })

    await page.getByTestId('shadow-clear-files').click()
    await page.getByTestId('shadow-file-input').setInputFiles({
      name: 'cancel-shadow.png',
      mimeType: 'image/png',
      buffer: solidPng(512, 512, [60, 120, 180, 255]),
    })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgAlphaShadow!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, SHADOW_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('ssim returns a true local map/mean, verifiable JSON and PNG, supports windows/background, rejects mismatch and limits and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/ssim?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, SSIM_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('SSIM Similarity')
    await expect(page.locator('.tk-note')).toContainText('reflect-101')
    await expect(page.locator('.tk-note')).toContainText('not a pixel-difference map')
    await expect(page.locator('.tk-note')).toContainText('visual-quality guarantee')
    await expect(page.getByTestId('ssim-window-size')).toHaveValue('7')
    await expect(page.getByTestId('ssim-background')).toHaveValue('#ffffff')

    const fileA = pngFromPixels(6, 5, SSIM_A_PIXELS)
    const fileB = pngFromPixels(6, 5, SSIM_B_PIXELS)
    await page.getByTestId('ssim-file-input').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: fileA },
      { name: 'b.png', mimeType: 'image/png', buffer: fileB },
    ])
    await expect(page.getByTestId('ssim-file-count')).toContainText('2')
    await page.getByTestId('ssim-process').click()
    await expect(page.getByTestId('ssim-result')).toContainText('a-ssim.png', { timeout: 30_000 })
    await expect(page.getByTestId('ssim-result')).toContainText('6 × 5')
    const expected7 = referenceSsim(SSIM_A_PIXELS, SSIM_B_PIXELS, 6, 5, 7, '#ffffff')
    await expect(page.getByTestId('ssim-summary')).toHaveText(
      `6×5 · window 7 · mSSIM ${expected7.mssim.toFixed(6)} · range ${expected7.min.toFixed(6)}..${expected7.max.toFixed(6)}`,
    )
    await expect(page.getByTestId('ssim-preview')).toBeVisible()

    const png = await downloadBytes(page, 'ssim-download', /^a-ssim\.png$/)
    expect(png.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(png.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(png.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const image = pngPixels(png.bytes)
    expect([image.width, image.height]).toEqual([6, 5])
    for (let index = 0; index < expected7.map.length; index += 1) {
      const gray = Math.max(0, Math.min(255, Math.round((expected7.map[index] + 1) * 127.5)))
      expect(pixelAt(image, index % 6, Math.floor(index / 6)), `ssim gray ${index}`).toEqual([gray, gray, gray, 255])
    }

    const jsonDownload = await downloadBytes(page, 'ssim-download-json', /^a-ssim\.json$/)
    const report = JSON.parse(jsonDownload.bytes.toString('utf8'))
    expect(report).toMatchObject({
      tool: 'ssim',
      version: '1.0',
      imageA: { name: 'a.png', width: 6, height: 5 },
      imageB: { name: 'b.png', width: 6, height: 5 },
      config: { windowSize: 7, background: '#ffffff' },
      luma: 'round(Rec.709 R,G,B) after alpha compositing over background',
      boundary: 'reflect-101 mirrored index padding, including images smaller than the window',
      window: 'uniform windowSize x windowSize, same-size output map',
      constants: { L: 255, K1: 0.01, K2: 0.03, C1: 6.5025, C2: 58.5225 },
      mapGray: 'clamp(round((ssim+1)*127.5),0,255) opaque RGBA',
      ssimMap: { width: 6, height: 5 },
    })
    expect(report.alphaRule).toContain('alpha=0 uses background and never reads hidden RGB')
    expect(report.notice).toContain('not a pixel-difference map')
    expect(report.mssim).toBeCloseTo(expected7.mssim, 12)
    expect(report.min).toBeCloseTo(expected7.min, 12)
    expect(report.max).toBeCloseTo(expected7.max, 12)
    expect(report.ssimMap.data).toHaveLength(30)
    for (let i = 0; i < 30; i += 1) expect(report.ssimMap.data[i]).toBeCloseTo(expected7.map[i], 12)

    // Window 3 over black background: hidden RGB stays ignored and alpha flattens to black.
    await page.getByTestId('ssim-window-size').fill('3')
    await setColor(page, 'ssim-background', '#000000')
    await page.getByTestId('ssim-process').click()
    const expected3 = referenceSsim(SSIM_A_PIXELS, SSIM_B_PIXELS, 6, 5, 3, '#000000')
    await expect(page.getByTestId('ssim-summary')).toHaveText(
      `6×5 · window 3 · mSSIM ${expected3.mssim.toFixed(6)} · range ${expected3.min.toFixed(6)}..${expected3.max.toFixed(6)}`,
      { timeout: 30_000 },
    )
    const report3 = JSON.parse((await downloadBytes(page, 'ssim-download-json', /^a-ssim\.json$/)).bytes.toString('utf8'))
    expect(report3).toMatchObject({ config: { windowSize: 3, background: '#000000' } })
    expect(report3.mssim).toBeCloseTo(expected3.mssim, 12)
    for (let i = 0; i < 30; i += 1) expect(report3.ssimMap.data[i]).toBeCloseTo(expected3.map[i], 12)
    const image3 = pngPixels((await downloadBytes(page, 'ssim-download', /^a-ssim\.png$/)).bytes)
    for (let index = 0; index < expected3.map.length; index += 1) {
      const gray = Math.max(0, Math.min(255, Math.round((expected3.map[index] + 1) * 127.5)))
      expect(pixelAt(image3, index % 6, Math.floor(index / 6)), `ssim3 gray ${index}`).toEqual([gray, gray, gray, 255])
    }

    // Identical images -> exactly 1 regardless of the complex hidden/alpha fixture.
    await page.getByTestId('ssim-clear-files').click()
    await page.getByTestId('ssim-window-size').fill('7')
    await setColor(page, 'ssim-background', '#ffffff')
    await page.getByTestId('ssim-file-input').setInputFiles([
      { name: 'same-a.png', mimeType: 'image/png', buffer: fileA },
      { name: 'same-b.png', mimeType: 'image/png', buffer: fileA },
    ])
    await page.getByTestId('ssim-process').click()
    await expect(page.getByTestId('ssim-summary')).toHaveText('6×5 · window 7 · mSSIM 1.000000 · range 1.000000..1.000000', { timeout: 30_000 })
    const sameReport = JSON.parse((await downloadBytes(page, 'ssim-download-json', /^same-a-ssim\.json$/)).bytes.toString('utf8'))
    expect(sameReport.mssim).toBeCloseTo(1, 12)
    expect(sameReport.min).toBeCloseTo(1, 12)
    expect(sameReport.max).toBeCloseTo(1, 12)

    // API configure warnings keep previous values.
    expect(
      await page.evaluate(() =>
        (window as unknown as { memejpgSsim: { v1: { configure(input: unknown): unknown } } }).memejpgSsim.v1.configure({
          windowSize: 4,
          background: 'bad',
        }),
      ),
    ).toMatchObject({
      ok: true,
      value: {
        config: { windowSize: 7, background: '#ffffff' },
        warnings: [
          { field: 'windowSize', reason: 'expected-odd-integer-3-15' },
          { field: 'background', reason: 'expected-hex-color' },
        ],
      },
    })

    // Size mismatch -> SSIM-1005.
    await page.getByTestId('ssim-clear-files').click()
    await page.getByTestId('ssim-file-input').setInputFiles([
      { name: 'small-a.png', mimeType: 'image/png', buffer: fileA },
      { name: 'small-b.png', mimeType: 'image/png', buffer: solidPng(4, 5, [255, 255, 255, 255]) },
    ])
    await page.getByTestId('ssim-process').click()
    await expect(page.getByTestId('ssim-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgSsim!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'SSIM-1005' } },
    })

    // Invalid window via UI -> SSIM-1001.
    await page.getByTestId('ssim-clear-files').click()
    await page.getByTestId('ssim-window-size').fill('4')
    await page.getByTestId('ssim-file-input').setInputFiles([
      { name: 'ok-a.png', mimeType: 'image/png', buffer: fileA },
      { name: 'ok-b.png', mimeType: 'image/png', buffer: fileB },
    ])
    await page.getByTestId('ssim-process').click()
    await expect(page.getByTestId('ssim-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgSsim!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'SSIM-1001' } },
    })

    // Over 1,000,000 pixels -> SSIM-1004.
    await page.getByTestId('ssim-clear-files').click()
    await page.getByTestId('ssim-window-size').fill('3')
    const tooBig = solidPng(1001, 1000, [120, 130, 140, 255])
    await page.getByTestId('ssim-file-input').setInputFiles([
      { name: 'big-a.png', mimeType: 'image/png', buffer: tooBig },
      { name: 'big-b.png', mimeType: 'image/png', buffer: tooBig },
    ])
    await page.getByTestId('ssim-process').click()
    await expect(page.getByTestId('ssim-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgSsim!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'SSIM-1004' } },
    })

    // Missing second file: UI disabled and API returns SSIM-1006.
    await page.getByTestId('ssim-clear-files').click()
    await page.getByTestId('ssim-file-input').setInputFiles({ name: 'only-a.png', mimeType: 'image/png', buffer: fileA })
    await expect(page.getByTestId('ssim-process')).toBeDisabled()
    expect(await page.evaluate(async () => await window.memejpgSsim!.v1.process())).toMatchObject({ ok: false, error: { code: 'SSIM-1006' } })

    // Cancellation is honoured during decoding / map work.
    await page.getByTestId('ssim-file-input').setInputFiles({ name: 'only-b.png', mimeType: 'image/png', buffer: fileB })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgSsim!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, SSIM_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('B28 routes expose versioned API, isolated view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'edge-detect', api: EDGE_API, prefix: 'edge', title: 'Canny Edge Detector', apiPrefix: 'EDGE', zh: 'Canny 边缘检测', entry: /EdgeDetectView/ },
      { slug: 'alpha-shadow', api: SHADOW_API, prefix: 'shadow', title: 'Transparent Shadow', apiPrefix: 'SHADOW', zh: '透明图投影', entry: /AlphaShadowView/ },
      { slug: 'ssim', api: SSIM_API, prefix: 'ssim', title: 'SSIM Similarity', apiPrefix: 'SSIM', zh: 'SSIM 图像相似度', entry: /SsimView/ },
    ]
    for (const route of routes) {
      const requested: string[] = []
      const onRequest = (request: import('@playwright/test').Request) => requested.push(request.url())
      page.on('request', onRequest)
      await page.goto(`/tools/${route.slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, route.api)
      page.off('request', onRequest)
      const loadedResources = await page.evaluate(() =>
        performance.getEntriesByType('resource').map((entry) => entry.name),
      )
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
      if (route.slug === 'ssim') {
        await expect(page.getByTestId('ssim-api-example')).toContainText('ssim-file-input')
        await expect(page.getByTestId('ssim-api-example')).toContainText('image-a.png')
        await expect(page.getByTestId('ssim-api-example')).toContainText('image-b.png')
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
