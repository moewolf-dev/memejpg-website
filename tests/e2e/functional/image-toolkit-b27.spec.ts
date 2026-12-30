import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const LEVELS_API = 'memejpgLevels'
const DEFRINGE_API = 'memejpgDefringe'
const MATCH_API = 'memejpgTemplateMatch'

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
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr(width, height)),
    pngChunk('IDAT', deflateSync(row, { level })),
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

// Levels config: input 50..200, gamma 2, output 30..240.
// Semi-transparent fixture channels are chosen so input RGB and gamma output RGB
// satisfy v*alpha/255 = integer at alpha 85 (v/3) and alpha 170 (2v/3), making
// Canvas premultiplied-alpha decode/export exact under every browser rounding mode.
// Expected values are derived independently from the documented levels formula.
const LEVELS_FIXTURE_PIXELS = [
  [0, 0, 0, 255],
  [64, 128, 192, 255],
  [90, 150, 60, 85],
  [120, 80, 40, 0],
  [32, 64, 96, 255],
  [255, 255, 255, 255],
  [150, 90, 180, 170],
  [10, 20, 30, 0],
]

function levelsExpected(value: number): number {
  const clamped = Math.max(50, Math.min(200, value))
  const ratio = (clamped - 50) / 150
  return Math.max(0, Math.min(255, Math.round(30 + Math.pow(ratio, 1 / 2) * 210)))
}

// Defringe fixture: opaque neighbors use channels divisible by 60, so every
// radius-1/3 mean is divisible by 15. Semi-transparent alphas 85 (1/3), 204 (4/5),
// 153 (3/5) and 102 (2/5) pair with RGB multiples of 3 or 5, so every input and
// output channel has an integer alpha-premultiplied value and survives Canvas
// premultiply/unpremultiply exactly across engines.
const DEFRINGE_FIXTURE_PIXELS = [
  [180, 60, 0, 255], [255, 255, 255, 85], [9, 8, 7, 0], [0, 0, 0, 0], [0, 0, 0, 0], [25, 40, 15, 102],
  [0, 0, 240, 255], [10, 20, 30, 204], [100, 100, 100, 153], [5, 6, 7, 0], [0, 0, 0, 0], [7, 8, 9, 0],
  [1, 2, 3, 0], [0, 240, 0, 255], [60, 60, 60, 255], [0, 0, 0, 0], [12, 13, 14, 0], [0, 0, 0, 0],
]

function sceneLuma(x: number, y: number): number {
  return (x * x * 37 + y * y * 53 + x * y * 29 + x * 17 + y * 11 + 7) % 256
}

function templateScene(): { image: Buffer; template: Buffer; patch: number[][] } {
  const width = 12
  const height = 10
  const pixels: number[][] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const v = sceneLuma(x, y)
      pixels.push([v, v, v, 255])
    }
  }
  const patch: number[][] = []
  for (let y = 3; y < 8; y += 1) {
    for (let x = 4; x < 9; x += 1) patch.push(pixels[y * width + x])
  }
  return { image: pngFromPixels(width, height, pixels), template: pngFromPixels(5, 5, patch), patch }
}

test.describe('B27 image toolkit', () => {
  test('levels renders a real input histogram, applies explicit input/output/gamma mapping, validates ranges and limits', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/levels?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, LEVELS_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Levels & Histogram')
    await expect(page.locator('.tk-note')).toContainText('Rec.709')
    await expect(page.locator('.tk-note')).toContainText('alpha kept')
    await expect(page.locator('.tk-note')).toContainText('alpha=0 clears hidden RGB')
    await expect(page.getByTestId('levels-histogram-empty')).toBeVisible()
    await expect(page.getByTestId('levels-input-min')).toHaveValue('0')
    await expect(page.getByTestId('levels-input-max')).toHaveValue('255')
    await expect(page.getByTestId('levels-gamma')).toHaveValue('1')
    await expect(page.getByTestId('levels-output-min')).toHaveValue('0')
    await expect(page.getByTestId('levels-output-max')).toHaveValue('255')

    const fixture = pngFromPixels(4, 2, LEVELS_FIXTURE_PIXELS)
    await page.getByTestId('levels-file-input').setInputFiles({ name: 'levels-fixture.png', mimeType: 'image/png', buffer: fixture })
    await expect(page.getByTestId('levels-histogram')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('levels-histogram')).toHaveAttribute('data-included', '6')
    await expect(page.getByTestId('levels-histogram')).toHaveAttribute('data-sampled', 'false')
    for (const channel of ['r', 'g', 'b', 'luma']) {
      const points = await page.getByTestId(`levels-histogram-${channel}`).getAttribute('points')
      expect(points, `${channel} histogram points`).toBeTruthy()
      expect(points!.length).toBeGreaterThan(100)
    }
    // Non-transparent fixture red histogram has values at 0, 90, 150 and 255 (all unique bins, max count 1).
    const redPoints = (await page.getByTestId('levels-histogram-r').getAttribute('points')) ?? ''
    const redBins = new Set(redPoints.split(' '))
    for (const bin of ['0,0.00', '90,0.00', '150,0.00', '255,0.00']) {
      expect(redBins.has(bin), `red histogram bin ${bin}`).toBe(true)
    }
    expect(redBins.has('200,0.00')).toBe(false)

    await page.getByTestId('levels-input-min').fill('50')
    await page.getByTestId('levels-input-max').fill('200')
    await page.getByTestId('levels-gamma').fill('2')
    await page.getByTestId('levels-output-min').fill('30')
    await page.getByTestId('levels-output-max').fill('240')
    await page.getByTestId('levels-process').click()
    await expect(page.getByTestId('levels-result')).toContainText('levels-fixture-levels.png', { timeout: 30_000 })
    await expect(page.getByTestId('levels-result')).toContainText('4 × 2')
    await expect(page.getByTestId('levels-summary')).toHaveText('4×2 · in 50–200 · gamma 2 · out 30–240 · 6 px changed')
    await expect(page.getByTestId('levels-preview')).toBeVisible()

    const out = await downloadBytes(page, 'levels-download', /^levels-fixture-levels\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(out.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([4, 2])
    for (let index = 0; index < LEVELS_FIXTURE_PIXELS.length; index += 1) {
      const input = LEVELS_FIXTURE_PIXELS[index]
      const x = index % 4
      const y = Math.floor(index / 4)
      if (input[3] === 0) {
        expect(pixelAt(image, x, y), `transparent ${index}`).toEqual([0, 0, 0, 0])
      } else {
        const expected = [levelsExpected(input[0]), levelsExpected(input[1]), levelsExpected(input[2]), input[3]]
        expect(pixelAt(image, x, y), `pixel ${index}`).toEqual(expected)
      }
    }
    // Independent gamma examples: 90 -> round(30+210*sqrt(40/150)) = 138;
    // 150 -> round(30+210*sqrt(100/150)) = 201; 60 -> round(30+210*sqrt(10/150)) = 84.
    expect(pixelAt(image, 2, 0)).toEqual([138, 201, 84, 85])
    expect(pixelAt(image, 2, 1)).toEqual([201, 138, 225, 170])
    expect(pixelAt(image, 0, 0)).toEqual([30, 30, 30, 255])
    expect(pixelAt(image, 1, 1)).toEqual([240, 240, 240, 255])

    // API configure reports warnings and keeps the previous valid values.
    const configured = await page.evaluate(() =>
      (window as unknown as { memejpgLevels: { v1: { configure(input: unknown): { ok: boolean; value?: { config: Record<string, unknown>; warnings: Array<{ field: string; reason: string }> } } } } }).memejpgLevels.v1.configure({
        inputMin: 200,
        inputMax: 100,
        gamma: 0,
        outputMin: 20,
        outputMax: 10,
      }),
    )
    expect(configured).toMatchObject({
      ok: true,
      value: {
        config: { inputMin: 50, inputMax: 200, gamma: 2, outputMin: 30, outputMax: 240 },
        warnings: [
          { field: 'gamma', reason: 'expected-0.1-10' },
          { field: 'inputRange', reason: 'expected-inputMin-lt-inputMax' },
          { field: 'outputRange', reason: 'expected-outputMin-lte-outputMax' },
        ],
      },
    })

    // Illegal UI range fails explicitly with LEVELS-1001.
    await page.getByTestId('levels-input-min').fill('200')
    await page.getByTestId('levels-input-max').fill('100')
    await page.getByTestId('levels-process').click()
    await expect(page.getByTestId('levels-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgLevels!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'LEVELS-1001' } },
    })

    // Restore valid range and upload an oversized edge image -> LEVELS-1004.
    await page.getByTestId('levels-clear-files').click()
    await page.getByTestId('levels-input-min').fill('0')
    await page.getByTestId('levels-input-max').fill('255')
    await expect(page.getByTestId('levels-histogram-empty')).toBeVisible()
    await page.getByTestId('levels-file-input').setInputFiles({ name: 'too-wide.png', mimeType: 'image/png', buffer: solidPng(4097, 1, [100, 150, 200, 255], 1) })
    await page.getByTestId('levels-process').click()
    await expect(page.getByTestId('levels-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgLevels!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'LEVELS-1004' } } })

    // Cancellation is honoured.
    await page.getByTestId('levels-clear-files').click()
    await page.getByTestId('levels-file-input').setInputFiles({ name: 'cancel-levels.png', mimeType: 'image/png', buffer: solidPng(200, 200, [60, 120, 180, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgLevels!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, LEVELS_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('defringe corrects semi-transparent RGB from trusted opaque neighbors, keeps alpha/opaque/geometry, compares before/after and exports PNG', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/defringe?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, DEFRINGE_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Defringe Transparent Edges')
    await expect(page.locator('.tk-note')).toContainText('alpha=255')
    await expect(page.locator('.tk-note')).toContainText('no opaque neighbor stays unchanged')
    await expect(page.getByTestId('defringe-radius')).toHaveValue('1')

    const fixture = pngFromPixels(6, 3, DEFRINGE_FIXTURE_PIXELS)
    await page.getByTestId('defringe-file-input').setInputFiles({ name: 'defringe-fixture.png', mimeType: 'image/png', buffer: fixture })
    await expect(page.getByTestId('defringe-source-preview')).toBeVisible()
    await expect(page.getByTestId('defringe-source-card')).toContainText('Before')
    await expect(page.getByTestId('defringe-preview')).toHaveCount(0)
    await page.getByTestId('defringe-process').click()
    await expect(page.getByTestId('defringe-result')).toContainText('defringe-fixture-defringed.png', { timeout: 30_000 })
    await expect(page.getByTestId('defringe-result')).toContainText('6 × 3')
    await expect(page.getByTestId('defringe-summary')).toHaveText('6×3 · radius 1 · resolved 3 · unchanged 1 · modified 3')
    await expect(page.getByTestId('defringe-preview')).toBeVisible()
    await expect(page.getByTestId('defringe-source-preview')).toBeVisible()
    await expect(page.getByTestId('defringe-result-card')).toContainText('After')

    const out = await downloadBytes(page, 'defringe-download', /^defringe-fixture-defringed\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([6, 3])
    // Independent expectations:
    // (1,0) alpha85: mean of opaque (180,60,0) and (0,0,240) = (90,30,120).
    // (1,1) alpha204: mean of all four opaque = (60,90,75).
    // (2,1) alpha153: mean of opaque (0,240,0) and (60,60,60) = (30,150,30).
    // (5,0) alpha102: isolated, keeps its original (25,40,15) unchanged.
    const expected = [
      [180, 60, 0, 255], [90, 30, 120, 85], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [25, 40, 15, 102],
      [0, 0, 240, 255], [60, 90, 75, 204], [30, 150, 30, 153], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0],
      [0, 0, 0, 0], [0, 240, 0, 255], [60, 60, 60, 255], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0],
    ]
    for (let index = 0; index < expected.length; index += 1) {
      expect(pixelAt(image, index % 6, Math.floor(index / 6)), `pixel ${index}`).toEqual(expected[index])
      // Alpha is preserved for every non-cleared pixel and remains 0 for transparent pixels.
      expect(image.data[index * 4 + 3], `alpha ${index}`).toBe(DEFRINGE_FIXTURE_PIXELS[index][3])
    }

    // Radius 3 reaches the isolated semi-transparent pixel (only opaque (60,60,60)
    // is in range) and expands the other windows to the all-four-opaque mean (60,90,75).
    await page.getByTestId('defringe-radius').fill('3')
    await page.getByTestId('defringe-process').click()
    await expect(page.getByTestId('defringe-summary')).toHaveText('6×3 · radius 3 · resolved 4 · unchanged 0 · modified 4', { timeout: 30_000 })
    const radius3 = pngPixels((await downloadBytes(page, 'defringe-download', /^defringe-fixture-defringed\.png$/)).bytes)
    expect(pixelAt(radius3, 1, 0)).toEqual([60, 90, 75, 85])
    expect(pixelAt(radius3, 1, 1)).toEqual([60, 90, 75, 204])
    expect(pixelAt(radius3, 2, 1)).toEqual([60, 90, 75, 153])
    expect(pixelAt(radius3, 5, 0)).toEqual([60, 60, 60, 102])

    // API patch warnings and strict UI rejection of an invalid radius.
    expect(
      await page.evaluate(() =>
        (window as unknown as { memejpgDefringe: { v1: { configure(input: unknown): unknown } } }).memejpgDefringe.v1.configure({ radius: 0 }),
      ),
    ).toMatchObject({
      ok: true,
      value: { config: { radius: 3 }, warnings: [{ field: 'radius', reason: 'expected-integer-1-8' }] },
    })
    await page.getByTestId('defringe-radius').fill('9')
    await page.getByTestId('defringe-process').click()
    await expect(page.getByTestId('defringe-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgDefringe!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'DEFRINGE-1001' } },
    })

    // Oversized edge input fails with DEFRINGE-1004.
    await page.getByTestId('defringe-clear-files').click()
    await page.getByTestId('defringe-radius').fill('1')
    await page.getByTestId('defringe-file-input').setInputFiles({ name: 'too-wide.png', mimeType: 'image/png', buffer: solidPng(4097, 1, [100, 150, 200, 255], 1) })
    await page.getByTestId('defringe-process').click()
    await expect(page.getByTestId('defringe-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgDefringe!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DEFRINGE-1004' } } })

    await page.getByTestId('defringe-clear-files').click()
    await page.getByTestId('defringe-file-input').setInputFiles({ name: 'cancel-defringe.png', mimeType: 'image/png', buffer: solidPng(200, 200, [60, 120, 180, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgDefringe!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, DEFRINGE_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('template-match finds the exact NCC window, exports marked PNG + JSON, handles zero-variance/bounds and rejects oversized work early', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/template-match?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, MATCH_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Template Match')
    await expect(page.locator('.tk-note')).toContainText('Not AI recognition')
    await expect(page.locator('.tk-note')).toContainText('top-to-bottom')
    await expect(page.getByTestId('match-threshold')).toHaveValue('0.8')

    const { image, template, patch } = templateScene()
    await page.getByTestId('match-file-input').setInputFiles([
      { name: 'scene.png', mimeType: 'image/png', buffer: image },
      { name: 'patch.png', mimeType: 'image/png', buffer: template },
    ])
    await expect(page.getByTestId('match-file-count')).toContainText('2')
    await page.getByTestId('match-process').click()
    await expect(page.getByTestId('match-result')).toContainText('scene-template-match.png', { timeout: 30_000 })
    await expect(page.getByTestId('match-result')).toContainText('12 × 10')
    await expect(page.getByTestId('match-summary')).toHaveText('4,3 · 5×5 · NCC 1 · threshold 0.8')
    await expect(page.getByTestId('match-preview')).toBeVisible()

    const reportDownload = await downloadBytes(page, 'match-download-json', /^scene-template-match\.json$/)
    const report = JSON.parse(reportDownload.bytes.toString('utf8'))
    expect(report).toMatchObject({
      tool: 'template-match',
      version: '1.0',
      method: 'same-scale-grayscale-ncc',
      image: { name: 'scene.png', width: 12, height: 10 },
      template: { name: 'patch.png', width: 5, height: 5 },
      config: { threshold: 0.8 },
      luma: 'round(Rec.709 R,G,B)',
      windowsTotal: 48,
      evaluatedWindows: 48,
      matched: true,
      reason: 'matched',
      box: { x: 4, y: 3, width: 5, height: 5 },
      marker: { color: '#ff0000', thickness: 2 },
      limits: { maxEdge: 4096, maxImagePixels: 4_000_000, maxTemplatePixels: 1_000_000, maxWindows: 1_000_000, maxOperations: 100_000_000 },
    })
    expect(report.best).toMatchObject({ x: 4, y: 3, width: 5, height: 5, validPairs: 25 })
    expect(report.best.score).toBeCloseTo(1, 10)
    expect(report.validWindows + report.degenerateWindows).toBe(48)
    expect(report.validWindows).toBeGreaterThan(0)
    expect(report.alphaRule).toContain('template alpha=0 pixels excluded')
    expect(report.zeroVarianceRule).toContain('no rankable window')
    expect(report.tieBreakRule).toContain('exact score ties')
    expect(report.notice).toContain('not object detection')

    const marked = await downloadBytes(page, 'match-download', /^scene-template-match\.png$/)
    expect(marked.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(marked.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    const imageOut = pngPixels(marked.bytes)
    expect([imageOut.width, imageOut.height]).toEqual([12, 10])
    for (const [x, y] of [[4, 3], [8, 3], [4, 7], [8, 7], [5, 4], [7, 6]]) {
      expect(pixelAt(imageOut, x, y), `marker ${x},${y}`).toEqual([255, 0, 0, 255])
    }
    // The single non-border inner pixel (6,5) and pixels outside the box are unchanged.
    expect(pixelAt(imageOut, 6, 5)).toEqual(patch[2 * 5 + 2])
    const original = pngPixels(image)
    expect(pixelAt(imageOut, 0, 0)).toEqual(pixelAt(original, 0, 0))
    expect(pixelAt(imageOut, 3, 3)).toEqual(pixelAt(original, 3, 3))

    // Clear, constant image with a varying template -> no valid window, no box, unchanged pixels, JSON reason.
    await page.getByTestId('match-clear-files').click()
    const varyingTemplatePixels: number[][] = []
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        const v = (x * 40 + y * 55) % 256
        varyingTemplatePixels.push([v, v, v, 255])
      }
    }
    await page.getByTestId('match-file-input').setInputFiles([
      { name: 'blank.png', mimeType: 'image/png', buffer: solidPng(6, 6, [100, 100, 100, 255]) },
      { name: 'varying.png', mimeType: 'image/png', buffer: pngFromPixels(5, 5, varyingTemplatePixels) },
    ])
    await page.getByTestId('match-process').click()
    await expect(page.getByTestId('match-result')).toContainText('blank-template-match.png', { timeout: 30_000 })
    await expect(page.getByTestId('match-summary')).toHaveText('No valid NCC window · threshold 0.8')
    const noValidReport = JSON.parse((await downloadBytes(page, 'match-download-json', /^blank-template-match\.json$/)).bytes.toString('utf8'))
    expect(noValidReport).toMatchObject({
      matched: false,
      reason: 'no-valid-window',
      best: null,
      box: null,
      windowsTotal: 4,
      evaluatedWindows: 4,
      validWindows: 0,
      degenerateWindows: 4,
    })
    const noValidPng = pngPixels((await downloadBytes(page, 'match-download', /^blank-template-match\.png$/)).bytes)
    expect(pixelAt(noValidPng, 0, 0)).toEqual([100, 100, 100, 255])

    // Template bigger than image is rejected with MATCH-1009.
    await page.getByTestId('match-clear-files').click()
    await page.getByTestId('match-file-input').setInputFiles([
      { name: 'small.png', mimeType: 'image/png', buffer: solidPng(4, 4, [100, 100, 100, 255]) },
      { name: 'big-template.png', mimeType: 'image/png', buffer: solidPng(5, 5, [100, 100, 100, 255]) },
    ])
    await page.getByTestId('match-process').click()
    await expect(page.getByTestId('match-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgTemplateMatch!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'MATCH-1009' } },
    })

    // Worst-case operations over 100M are rejected before scanning with MATCH-1004.
    await page.getByTestId('match-clear-files').click()
    await page.getByTestId('match-file-input').setInputFiles([
      { name: 'work-image.png', mimeType: 'image/png', buffer: solidPng(256, 256, [100, 100, 100, 255]) },
      { name: 'work-template.png', mimeType: 'image/png', buffer: solidPng(64, 64, [100, 100, 100, 255]) },
    ])
    await page.getByTestId('match-process').click()
    await expect(page.getByTestId('match-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgTemplateMatch!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'MATCH-1004' } },
    })

    // Missing second file is rejected with MATCH-1006.
    await page.getByTestId('match-clear-files').click()
    await page.getByTestId('match-file-input').setInputFiles({ name: 'only-image.png', mimeType: 'image/png', buffer: solidPng(8, 8, [100, 100, 100, 255]) })
    await expect(page.getByTestId('match-process')).toBeDisabled()
    expect(
      await page.evaluate(async () => await window.memejpgTemplateMatch!.v1.process()),
    ).toMatchObject({ ok: false, error: { code: 'MATCH-1006' } })

    // Cancellation is honoured during async decoding / block scanning.
    await page.getByTestId('match-file-input').setInputFiles({ name: 'cancel-template.png', mimeType: 'image/png', buffer: solidPng(4, 4, [10, 20, 30, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgTemplateMatch!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, MATCH_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('B27 routes expose versioned API, isolated view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'levels', api: LEVELS_API, prefix: 'levels', title: 'Levels & Histogram', apiPrefix: 'LEVELS', zh: '色阶直方图与截断', entry: /LevelsView/ },
      { slug: 'defringe', api: DEFRINGE_API, prefix: 'defringe', title: 'Defringe Transparent Edges', apiPrefix: 'DEFRINGE', zh: '透明边缘去色溢', entry: /DefringeView/ },
      { slug: 'template-match', api: MATCH_API, prefix: 'match', title: 'Template Match', apiPrefix: 'MATCH', zh: '图片模板匹配', entry: /TemplateMatchView/ },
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
