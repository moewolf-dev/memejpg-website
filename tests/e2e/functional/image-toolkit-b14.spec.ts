import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'

import { unzipSync } from 'fflate'
import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

async function downloadBytes(page: Page, testId: string, namePattern?: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  if (namePattern) expect(download.suggestedFilename()).toMatch(namePattern)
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

async function canvasPngPixels(page: Page, width: number, height: number, pixels: number[][]): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, pixels }: { width: number; height: number; pixels: number[][] }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      const image = ctx.createImageData(width, height)
      pixels.forEach((pixel, index) => image.data.set(pixel, index * 4))
      ctx.putImageData(image, 0, 0)
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height, pixels },
  )
  return Buffer.from(base64, 'base64')
}

async function canvasPng(page: Page, width: number, height: number, color: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, color }: { width: number; height: number; color: string }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = color
      ctx.fillRect(0, 0, width, height)
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height, color },
  )
  return Buffer.from(base64, 'base64')
}

async function setControl(page: Page, testId: string, value: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = next
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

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

async function clickImagePoint(page: Page, x: number, y: number, width = 240, height = 240): Promise<void> {
  const image = page.getByTestId('scale-source')
  await image.scrollIntoViewIfNeeded()
  const box = await image.boundingBox()
  expect(box).not.toBeNull()
  const rect = box!
  // Click the centre of the natural pixel so CSS/DPR sub-pixel rounding cannot shift the mapped coordinate.
  const px = rect.x + ((x + 0.5) / width) * rect.width
  const py = rect.y + ((y + 0.5) / height) * rect.height
  const hit = await page.evaluate(
    ({ px, py }) => document.elementFromPoint(px, py)?.getAttribute('data-testid') ?? null,
    { px, py },
  )
  expect(hit).toBe('scale-source')
  await page.mouse.click(px, py)
}

test.describe('B14 image toolkit', () => {
  test('sprite-pack builds a deterministic PNG atlas plus strict B13-compatible JSON frame table in a ZIP', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/sprite-pack?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgSpritePack')
    await expect(page.locator('.toolkit-head h1')).toContainText('Sprite Sheet Packer & JSON Atlas')
    await expect(page.locator('.toolkit-head p')).toContainText(/Pack local images into a PNG sprite sheet and JSON frame atlas in a ZIP/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not sprite splitting or collage/i)
    expect(await page.evaluate(() => window.memejpgSpritePack!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'sprite-pack',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 20, maxFileBytes: 67_108_864 },
        output: { formats: ['application/zip', 'image/png', 'application/json'], maxPixels: 16_777_216, maxEdge: 8192 },
        maxWidthRange: [4, 8192],
        paddingRange: [0, 16],
        maxOutputPixels: 16_777_216,
        deterministicDuplicateNames: true,
        safeOutputPaths: ['atlas.png', 'atlas.json'],
        roundTripWith: 'sprite-split',
      },
    })
    expect(await page.evaluate(() => window.memejpgSpritePack!.v1.configure({ maxWidth: 2, padding: 99 }))).toMatchObject({
      ok: true,
      value: { config: { maxWidth: 4, padding: 16 }, warnings: [expect.objectContaining({ field: 'maxWidth' }), expect.objectContaining({ field: 'padding' })] },
    })

    const first = await canvasPngPixels(page, 2, 2, [
      [255, 0, 0, 255], [0, 0, 0, 0],
      [0, 255, 0, 128], [0, 0, 255, 255],
    ])
    const second = await canvasPngPixels(page, 1, 2, [[0, 0, 255, 255], [0, 0, 0, 0]])
    const third = await canvasPngPixels(page, 2, 1, [[255, 255, 0, 255], [255, 0, 255, 255]])
    await page.getByTestId('pack-file-input').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: first },
      { name: 'a.jpg', mimeType: 'image/png', buffer: second },
      { name: 'b.png', mimeType: 'image/png', buffer: third },
    ])
    await setControl(page, 'pack-max-width', '4')
    await setControl(page, 'pack-padding', '1')
    await page.getByTestId('pack-process').click()
    await expect(page.getByTestId('pack-result')).toContainText('a-sprite-pack.zip')
    await expect(page.getByTestId('pack-summary')).toContainText('3 PNG + JSON · 4×4')
    const zip = await downloadBytes(page, 'pack-download', /^a-sprite-pack\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual(['atlas.json', 'atlas.png'])
    const atlasJsonText = Buffer.from(entries['atlas.json']).toString('utf8')
    const atlasJson = JSON.parse(atlasJsonText) as { frames: Array<Record<string, unknown>> }
    expect(Object.keys(atlasJson)).toEqual(['frames'])
    expect(atlasJson.frames).toEqual([
      { name: 'a', x: 0, y: 0, w: 2, h: 2 },
      { name: 'a-2', x: 3, y: 0, w: 1, h: 2 },
      { name: 'b', x: 0, y: 3, w: 2, h: 1 },
    ])
    expect(atlasJson.frames.every((frame) => Object.keys(frame).sort().join(',') === 'h,name,w,x,y')).toBe(true)
    const atlas = pngPixels(Buffer.from(entries['atlas.png']))
    expect([atlas.width, atlas.height]).toEqual([4, 4])
    expect(pixelAt(atlas, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixelAt(atlas, 1, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(atlas, 0, 1)).toEqual([0, 255, 0, 128])
    expect(pixelAt(atlas, 1, 1)).toEqual([0, 0, 255, 255])
    expect(pixelAt(atlas, 3, 0)).toEqual([0, 0, 255, 255])
    expect(pixelAt(atlas, 3, 1)).toEqual([0, 0, 0, 0])
    expect(pixelAt(atlas, 0, 3)).toEqual([255, 255, 0, 255])
    expect(pixelAt(atlas, 1, 3)).toEqual([255, 0, 255, 255])
    expect(pixelAt(atlas, 2, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(atlas, 2, 3)).toEqual([0, 0, 0, 0])
    expect(pixelAt(atlas, 0, 2)).toEqual([0, 0, 0, 0])
    expect(Buffer.from(entries['atlas.png']).includes(Buffer.from('tEXt'))).toBe(false)
  })

  test('exposure-detect marks highlight/shadow regions, ignores alpha=0, preserves normal pixels and exports PNG plus stats JSON', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/exposure-detect?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgExposureDetect')
    await expect(page.locator('.toolkit-head h1')).toContainText('Over/Under Exposure Detector')
    await expect(page.locator('.toolkit-head p')).toContainText(/Mark highlight and shadow regions with explainable Rec.709 luma thresholds/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not histogram or threshold/i)
    expect(await page.evaluate(() => window.memejpgExposureDetect!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'exposure-detect',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png', 'application/json'], maxPixels: 16_777_216, maxEdge: 8192 },
        thresholdRange: [0, 255],
        luma: 'rec709',
        alphaSemantics: 'alpha=0 ignored; alpha>0 visible',
        markers: { highlight: '#ff0000', shadow: '#0000ff' },
        exportsReport: 'exposure-report.json',
      },
    })
    expect(await page.evaluate(() => window.memejpgExposureDetect!.v1.configure({ low: 200, high: 100 }))).toMatchObject({
      ok: true,
      value: { config: { low: 5, high: 250 }, warnings: [expect.objectContaining({ field: 'thresholds' })] },
    })
    expect(await page.evaluate(() => window.memejpgExposureDetect!.v1.configure({ low: -4, high: 999 }))).toMatchObject({
      ok: true,
      value: { config: { low: 0, high: 255 }, warnings: [expect.objectContaining({ field: 'low' }), expect.objectContaining({ field: 'high' })] },
    })

    const sourcePixels: number[][] = [
      [0, 0, 0, 255], [255, 255, 255, 255], [100, 200, 150, 255],
      [0, 0, 0, 0], [255, 255, 255, 128], [0, 0, 0, 128],
    ]
    const source = await canvasPngPixels(page, 3, 2, sourcePixels)
    await page.getByTestId('exposure-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: source })
    await setControl(page, 'exposure-low', '5')
    await setControl(page, 'exposure-high', '250')
    await page.getByTestId('exposure-process').click()
    await expect(page.getByTestId('exposure-result')).toContainText('photo-exposure.png')
    await expect(page.getByTestId('exposure-summary')).toContainText('2 H · 2 S · 1 N · 1 T')
    await expect(page.getByTestId('exposure-preview')).toBeVisible()
    const markedBytes = (await downloadBytes(page, 'exposure-download', /^photo-exposure\.png$/)).bytes
    expect(markedBytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    const marked = pngPixels(markedBytes)
    expect([marked.width, marked.height]).toEqual([3, 2])
    expect(pixelAt(marked, 0, 0)).toEqual([0, 0, 255, 255])
    expect(pixelAt(marked, 1, 0)).toEqual([255, 0, 0, 255])
    expect(pixelAt(marked, 2, 0)).toEqual([100, 200, 150, 255])
    expect(pixelAt(marked, 0, 1)).toEqual([0, 0, 0, 0])
    expect(pixelAt(marked, 1, 1)).toEqual([255, 0, 0, 255])
    expect(pixelAt(marked, 2, 1)).toEqual([0, 0, 255, 255])
    expect(markedBytes.includes(Buffer.from('tEXt'))).toBe(false)

    const report = JSON.parse((await downloadBytes(page, 'exposure-download-report', /^exposure-report\.json$/)).bytes.toString('utf8')) as Record<string, unknown>
    expect(report).toEqual({
      tool: 'exposure-detect',
      version: '1.0',
      file: 'photo-exposure.png',
      low: 5,
      high: 250,
      luma: 'rec709',
      alphaSemantics: 'alpha=0 ignored; alpha>0 visible',
      markers: { highlight: '#ff0000', shadow: '#0000ff' },
      summary: {
        width: 3,
        height: 2,
        totalPixels: 6,
        evaluatedPixels: 5,
        transparentPixels: 1,
        partialPixels: 2,
        highlightPixels: 2,
        shadowPixels: 2,
        normalPixels: 1,
        highlightRatio: 0.4,
        shadowRatio: 0.4,
      },
    })

    // Inclusive boundary: luma 10 is shadow at low=10 and normal at low=9.
    await page.getByTestId('exposure-clear-files').click()
    const gray = await canvasPngPixels(page, 1, 1, [[10, 10, 10, 255]])
    await page.getByTestId('exposure-file-input').setInputFiles({ name: 'gray.png', mimeType: 'image/png', buffer: gray })
    await page.evaluate(() => window.memejpgExposureDetect!.v1.configure({ low: 10, high: 250 }))
    const lowStart = await page.evaluate(() => window.memejpgExposureDetect!.v1.process())
    expect(lowStart.ok).toBe(true)
    if (!lowStart.ok) return
    const lowJob = await waitForJob(page, 'memejpgExposureDetect', lowStart.value.jobId)
    expect(lowJob?.results?.[0]).toMatchObject({ shadowPixels: 1, highlightPixels: 0, normalPixels: 0 })
    await page.evaluate(() => window.memejpgExposureDetect!.v1.configure({ low: 9, high: 250 }))
    const normalStart = await page.evaluate(() => window.memejpgExposureDetect!.v1.process())
    expect(normalStart.ok).toBe(true)
    if (!normalStart.ok) return
    const normalJob = await waitForJob(page, 'memejpgExposureDetect', normalStart.value.jobId)
    expect(normalJob?.results?.[0]).toMatchObject({ shadowPixels: 0, highlightPixels: 0, normalPixels: 1 })
  })

  test('scale-measure calibrates from a reference line, rejects zero-length/invalid calibration and stays invariant under CSS scaling', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/scale-measure?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgScaleMeasure')
    await expect(page.locator('.toolkit-head h1')).toContainText('Calibrated Scale Measure')
    await expect(page.locator('.toolkit-head p')).toContainText(/Measure line segments from a known reference line and unit/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/no perspective correction/i)
    expect(await page.evaluate(() => window.memejpgScaleMeasure!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'scale-measure',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['application/json'], maxPixels: 16_777_216, maxEdge: 8192 },
        maxSegments: 20,
        unitPattern: '^[A-Za-z]{1,8}$',
        rejectsZeroLength: true,
        deviceIndependent: true,
        assumption: 'Planar image measurement only; no perspective or non-planar correction.',
        exportsReport: 'scale-report.json',
      },
    })
    expect(await page.evaluate(() => window.memejpgScaleMeasure!.v1.configure({ unitLength: 0, unit: 'toolongunit' }))).toMatchObject({
      ok: true,
      value: { config: { unitLength: 0, unit: '' }, warnings: [expect.objectContaining({ field: 'unitLength' }), expect.objectContaining({ field: 'unit' })] },
    })

    const sheet = await canvasPng(page, 240, 240, '#ffffff')
    await page.getByTestId('scale-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: sheet })
    const source = page.getByTestId('scale-source')
    await expect(source).toBeVisible()
    await source.scrollIntoViewIfNeeded()
    await setControl(page, 'scale-unit-length', '120')
    await setControl(page, 'scale-unit', 'mm')
    await clickImagePoint(page, 30, 30)
    await clickImagePoint(page, 150, 30)
    await clickImagePoint(page, 30, 150)
    await clickImagePoint(page, 110, 210)
    await page.getByTestId('scale-process').click()
    await expect(page.getByTestId('scale-result')).toContainText('photo-scale.json')
    await expect(page.getByTestId('scale-summary')).toContainText('line-1: 100 mm')
    const firstReport = JSON.parse((await downloadBytes(page, 'scale-download', /^photo-scale\.json$/)).bytes.toString('utf8')) as Record<string, unknown>
    expect(firstReport).toEqual({
      file: 'photo.png',
      tool: 'scale-measure',
      version: '1.0',
      width: 240,
      height: 240,
      unit: 'mm',
      unitLength: 120,
      reference: { x1: 30, y1: 30, x2: 150, y2: 30, pixelLength: 120 },
      unitsPerPixel: 1,
      measurementCount: 1,
      measurements: [{ name: 'line-1', x1: 30, y1: 150, x2: 110, y2: 210, pixelLength: 100, length: 100 }],
      assumptions: 'Planar image measurement only; no perspective or non-planar correction.',
      deviceIndependent: true,
    })

    // Render the same 240px image at a larger CSS size; the same natural pixel coordinates still map exactly.
    // A display scale above 1x keeps each intended natural-pixel centre stable even if the browser rounds click coordinates.
    await page.evaluate(() => {
      const img = document.querySelector('[data-testid="scale-source"]') as HTMLImageElement
      img.style.width = '320px'
      img.style.height = '320px'
    })
    const scaledBox = await page.getByTestId('scale-source').boundingBox()
    expect(scaledBox).not.toBeNull()
    expect(scaledBox!.width).toBeGreaterThan(300)
    expect(scaledBox!.height).toBeGreaterThan(300)
    await clickImagePoint(page, 30, 150)
    await clickImagePoint(page, 110, 210)
    const secondStart = await page.evaluate(() => window.memejpgScaleMeasure!.v1.process())
    expect(secondStart.ok).toBe(true)
    if (!secondStart.ok) return
    await waitForJob(page, 'memejpgScaleMeasure', secondStart.value.jobId)
    const secondReport = JSON.parse((await downloadBytes(page, 'scale-download', /^photo-scale\.json$/)).bytes.toString('utf8')) as {
      measurements: Array<Record<string, unknown>>
      unitsPerPixel: number
    }
    expect(secondReport.unitsPerPixel).toBe(1)
    expect(secondReport.measurements).toEqual([
      { name: 'line-1', x1: 30, y1: 150, x2: 110, y2: 210, pixelLength: 100, length: 100 },
      { name: 'line-2', x1: 30, y1: 150, x2: 110, y2: 210, pixelLength: 100, length: 100 },
    ])

    // Zero-length reference is rejected with SCALE-1011.
    await page.evaluate(() => window.memejpgScaleMeasure!.v1.configure({
      reference: { x1: 10, y1: 10, x2: 10, y2: 10 },
      unitLength: 120,
      unit: 'mm',
      segments: [{ name: 'ok', x1: 0, y1: 0, x2: 100, y2: 0 }],
    }))
    const zeroStart = await page.evaluate(() => window.memejpgScaleMeasure!.v1.process())
    expect(zeroStart.ok).toBe(true)
    if (!zeroStart.ok) return
    await waitForJob(page, 'memejpgScaleMeasure', zeroStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgScaleMeasure!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SCALE-1011' } } })
    await expect(page.getByTestId('scale-error')).toBeVisible()

    // Invalid unitLength=0 and out-of-bounds segments are rejected with stable codes.
    await page.evaluate(() => window.memejpgScaleMeasure!.v1.configure({
      reference: { x1: 0, y1: 0, x2: 120, y2: 0 },
      unitLength: 0,
      unit: 'mm',
      segments: [{ name: 'ok', x1: 0, y1: 0, x2: 100, y2: 0 }],
    }))
    const badUnitStart = await page.evaluate(() => window.memejpgScaleMeasure!.v1.process())
    expect(badUnitStart.ok).toBe(true)
    if (!badUnitStart.ok) return
    await waitForJob(page, 'memejpgScaleMeasure', badUnitStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgScaleMeasure!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SCALE-1011' } } })

    await page.evaluate(() => window.memejpgScaleMeasure!.v1.configure({
      reference: { x1: 0, y1: 0, x2: 120, y2: 0 },
      unitLength: 120,
      unit: 'mm',
      segments: [{ name: 'oob', x1: 0, y1: 0, x2: 240, y2: 241 }],
    }))
    const oobStart = await page.evaluate(() => window.memejpgScaleMeasure!.v1.process())
    expect(oobStart.ok).toBe(true)
    if (!oobStart.ok) return
    await waitForJob(page, 'memejpgScaleMeasure', oobStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgScaleMeasure!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SCALE-1009' } } })
    expect((await readJob(page, 'memejpgScaleMeasure', oobStart.value.jobId))?.failures?.[0]).toMatchObject({ code: 'SCALE-1009' })
  })

  test('B14 tools reject oversized files and honour cancellation', async ({ page }) => {
    test.setTimeout(210_000)
    const oversized = Buffer.alloc(64 * 1024 * 1024 + 1, 0)
    const oversizedPng = join(tmpdir(), `b14-oversized-${process.pid}.png`)
    writeFileSync(oversizedPng, oversized)
    try {
      await page.goto('/tools/sprite-pack?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgSpritePack')
      await page.getByTestId('pack-file-input').setInputFiles(oversizedPng)
      const bigPack = await page.evaluate(() => window.memejpgSpritePack!.v1.process())
      expect(bigPack.ok).toBe(true)
      if (!bigPack.ok) return
      await waitForJob(page, 'memejpgSpritePack', bigPack.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgSpritePack!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PACK-1004' } } })
      await page.getByTestId('pack-clear-files').click()
      const large = await canvasPng(page, 1000, 1000, '#ff0000')
      await page.getByTestId('pack-file-input').setInputFiles([
        { name: 'a.png', mimeType: 'image/png', buffer: large },
        { name: 'b.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#0000ff') },
      ])
      const cancelPack = await page.evaluate(async () => {
        const api = window.memejpgSpritePack!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelPack).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelPack.started.ok) return
      await waitForJob(page, 'memejpgSpritePack', cancelPack.started.value.jobId, 'cancelled')

      await page.goto('/tools/exposure-detect?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgExposureDetect')
      await page.getByTestId('exposure-file-input').setInputFiles(oversizedPng)
      const bigExposure = await page.evaluate(() => window.memejpgExposureDetect!.v1.process())
      expect(bigExposure.ok).toBe(true)
      if (!bigExposure.ok) return
      await waitForJob(page, 'memejpgExposureDetect', bigExposure.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgExposureDetect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'EXPOSE-1004' } } })
      await page.getByTestId('exposure-clear-files').click()
      await page.getByTestId('exposure-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: large })
      const cancelExposure = await page.evaluate(async () => {
        const api = window.memejpgExposureDetect!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelExposure).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelExposure.started.ok) return
      await waitForJob(page, 'memejpgExposureDetect', cancelExposure.started.value.jobId, 'cancelled')

      await page.goto('/tools/scale-measure?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgScaleMeasure')
      await page.evaluate(() => window.memejpgScaleMeasure!.v1.configure({
        reference: { x1: 0, y1: 0, x2: 100, y2: 0 },
        unitLength: 100,
        unit: 'mm',
        segments: [{ name: 'ok', x1: 0, y1: 0, x2: 100, y2: 0 }],
      }))
      await page.getByTestId('scale-file-input').setInputFiles(oversizedPng)
      const bigScale = await page.evaluate(() => window.memejpgScaleMeasure!.v1.process())
      expect(bigScale.ok).toBe(true)
      if (!bigScale.ok) return
      await waitForJob(page, 'memejpgScaleMeasure', bigScale.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgScaleMeasure!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SCALE-1004' } } })
      await page.getByTestId('scale-clear-files').click()
      await page.evaluate(() => window.memejpgScaleMeasure!.v1.configure({
        reference: { x1: 0, y1: 0, x2: 100, y2: 0 },
        unitLength: 100,
        unit: 'mm',
        segments: [{ name: 'ok', x1: 0, y1: 0, x2: 100, y2: 0 }],
      }))
      await page.getByTestId('scale-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: large })
      const cancelScale = await page.evaluate(async () => {
        const api = window.memejpgScaleMeasure!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelScale).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelScale.started.ok) return
      await waitForJob(page, 'memejpgScaleMeasure', cancelScale.started.value.jobId, 'cancelled')
    } finally {
      unlinkSync(oversizedPng)
    }
  })

  test('B14 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['sprite-pack', 'Sprite Sheet Packer & JSON Atlas', 'memejpgSpritePack', 'pack', 'PACK'],
      ['exposure-detect', 'Over/Under Exposure Detector', 'memejpgExposureDetect', 'exposure', 'EXPOSE'],
      ['scale-measure', 'Calibrated Scale Measure', 'memejpgScaleMeasure', 'scale', 'SCALE'],
    ] as const
    for (const [slug, title, namespace, prefix, codePrefix] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, namespace)
      await expect(page.locator('.toolkit-head h1')).toContainText(title)
      expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe(`https://memejpg.com/tools/${slug}?lang=en`)
      expect(await page.title()).toContain(title)
      const jsonLd = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}'))
      expect(jsonLd).toMatchObject({ '@type': 'SoftwareApplication', url: `https://memejpg.com/tools/${slug}` })
      expect(
        await page.evaluate((name) => {
          const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown; cancel(x: unknown): unknown; getConfig(): unknown; schema(): unknown } }>)[name].v1
          return { configure: api.configure('bad'), job: api.getJob({}), cancel: api.cancel({ jobId: 'nope' }), config: api.getConfig(), schema: api.schema() }
        }, namespace),
      ).toMatchObject({
        configure: { ok: false, error: { code: `${codePrefix}-1001` } },
        job: { ok: false, error: { code: `${codePrefix}-1001` } },
        cancel: { ok: false, error: { code: `${codePrefix}-1001` } },
        config: { ok: true },
        schema: { ok: true, value: { version: '1.0' } },
      })
      expect(await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace)).toMatchObject({
        ok: false,
        error: { code: `${codePrefix}-1006` },
      })
      await page.getByTestId(`${prefix}-automation-open`).click()
      await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const title of ['Sprite Sheet Packer & JSON Atlas', 'Over/Under Exposure Detector', 'Calibrated Scale Measure']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['sprite-pack', 'exposure-detect', 'scale-measure']) {
      await expect(page.getByTestId(`docs-guide-${slug}`)).toBeVisible()
    }
    const response = await page.request.get('/sitemap.xml')
    expect(response.status()).toBe(200)
    const sitemap = await response.text()
    for (const [slug] of routes) {
      expect(sitemap).toContain(`<loc>https://memejpg.com/tools/${slug}</loc>`)
      for (const locale of ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']) {
        expect(sitemap).toContain(`hreflang="${locale}" href="https://memejpg.com/tools/${slug}?lang=${locale}"`)
      }
    }
  })

  test('B14 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['sprite-pack', 'memejpgSpritePack'],
      ['exposure-detect', 'memejpgExposureDetect'],
      ['scale-measure', 'memejpgScaleMeasure'],
    ] as const
    for (const locale of locales) {
      for (const [slug, namespace] of routes) {
        await page.goto(`/tools/${slug}?lang=${locale}`, { waitUntil: 'domcontentloaded' })
        await waitForApi(page, namespace)
        await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
        await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
        await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
        expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
      }
    }
    await page.goto('/tools/sprite-pack?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('精灵表打包与 JSON 帧表')
    await page.goto('/tools/exposure-detect?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('过曝/欠曝区域检测')
    await page.goto('/tools/scale-measure?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('标尺校准后测量图像距离')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })

  test('/docs lazy copy failure shows readable fallback in eight languages, keeps tool guides accessible and recovers on retry', async ({ browser, baseURL, viewport }) => {
    test.setTimeout(120_000)
    type DocsMode = 'abort' | 'error' | 'invalid' | 'pass'
    const thirdParty = [
      /fonts\.googleapis\.com/,
      /fonts\.gstatic\.com/,
      /googletagmanager\.com/,
      /google-analytics\.com/,
      /googleadservices\.com/,
    ]
    const locales = [
      ['en', 'Guide details could not be loaded'],
      ['ja', 'ガイドの詳細を読み込めませんでした'],
      ['es', 'No se pudieron cargar los detalles de la guía'],
      ['nl', 'De gidsdetails konden niet worden geladen'],
      ['ko', '안내 세부 내용을 불러오지 못했습니다'],
      ['fr', 'Les détails du guide n’ont pas pu être chargés'],
      ['de', 'Die Anleitungsdetails konnten nicht geladen werden'],
      ['zh', '指南详情暂时无法加载'],
    ] as const

    const openIsolatedPage = async (viewportOverride?: { width: number; height: number }) => {
      const chosenViewport = viewportOverride ?? viewport
      const context = await browser.newContext({
        ...(baseURL ? { baseURL } : {}),
        ...(chosenViewport ? { viewport: chosenViewport } : {}),
        serviceWorkers: 'block',
      })
      let mode: DocsMode = 'abort'
      let docsRequests = 0
      let docsAborted = 0
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url())
        if (url.pathname === '/docs-i18n.json') {
          docsRequests += 1
          if (mode === 'abort') {
            docsAborted += 1
            await route.abort()
          } else if (mode === 'error') {
            await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
          } else if (mode === 'invalid') {
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ keys: 'docs.title', values: 'broken' }) })
          } else {
            await route.continue()
          }
          return
        }
        if (thirdParty.some((pattern) => pattern.test(url.href))) {
          await route.abort('blockedbyclient')
          return
        }
        await route.continue()
      })
      const visit = await context.newPage()
      return {
        context,
        page: visit,
        setMode(next: DocsMode) {
          mode = next
        },
        docsRequests: () => docsRequests,
        docsAborted: () => docsAborted,
      }
    }

    for (const [locale, notice] of locales) {
      const session = await openIsolatedPage()
      try {
        const visit = session.page
        await visit.goto(`/docs?lang=${locale}`, { waitUntil: 'domcontentloaded' })
        await expect(visit.getByTestId('docs-fallback')).toContainText(notice)
        await expect(visit.getByTestId('docs-retry')).toBeVisible()
        await expect(visit.getByTestId('docs-guide-sprite-pack')).toBeVisible()
        await expect(visit.getByTestId('docs-guide-document-photo-resizer')).toBeVisible()
        for (const slug of ['edge-detect', 'alpha-shadow', 'ssim', 'perspective-straighten', 'mask-composite', 'phash-group', 'responsive-pack', 'deskew', 'posterize', 'multipage-tiff', 'oil-paint', 'reflection', 'images-to-pdf', 'alpha-feather', 'adaptive-threshold', 'tiff-split', 'motion-blur', 'sketch', 'png-palette-quantize', 'frames-to-gif', 'pixel-grid', 'png-lossless-optimize', 'blur-background', 'gaussian-blur', 'gif-edit', 'vector-trace', 'thumbhash', 'svg-rasterize', 'svg-optimize', 'date-stamp']) {
          await expect(visit.getByTestId(`docs-guide-${slug}`)).toBeVisible()
        }
        await expect(visit.locator('[data-testid^="docs-guide-"][data-guide-type="tool"]')).toHaveCount(90)
        await expect(visit.locator('[data-testid^="docs-guide-"][data-guide-type="rich"]')).toHaveCount(3)
        expect(session.docsRequests(), locale).toBe(1)
        expect(session.docsAborted(), locale).toBe(1)
        const retryText = (await visit.getByTestId('docs-retry').innerText()).trim()
        expect(retryText, locale).not.toBe('')
        expect(retryText, locale).not.toContain('download.retry')
        const text = await visit.locator('[data-testid="docs-page"]').innerText()
        expect(text, `${locale} rendered raw docs keys`).not.toMatch(/\bdocs\.[A-Za-z]/)
      } finally {
        await session.context.close()
      }
    }

    const session = await openIsolatedPage({ width: 375, height: 800 })
    try {
      const page = session.page
      const geometry = () =>
        page.evaluate(() => {
          const target = document.getElementById('document-photo-resizer')
          const header = document.querySelector('header') ?? document.querySelector('.v-app-bar')
          return {
            top: target?.getBoundingClientRect().top ?? -1,
            headerBottom: header?.getBoundingClientRect().bottom ?? 0,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            scrollY: window.scrollY,
          }
        })
      const expectHashTargetVisible = async () => {
        await expect.poll(async () => (await geometry()).scrollY).toBeGreaterThan(0)
        const current = await geometry()
        expect(current.top).toBeGreaterThanOrEqual(current.headerBottom - 1)
        expect(current.overflow).toBeLessThanOrEqual(1)
      }

      await page.goto('/docs?lang=zh#document-photo-resizer', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('docs-fallback')).toContainText('指南详情暂时无法加载')
      await expect(page.getByTestId('docs-retry')).toHaveText('重试')
      await expect(page.getByTestId('docs-open-sprite-pack')).toHaveAttribute('href', '/tools/sprite-pack')
      await expect(page.getByTestId('docs-guide-document-photo-resizer')).toBeVisible()
      expect(session.docsRequests()).toBe(1)
      expect(session.docsAborted()).toBe(1)
      await expectHashTargetVisible()

      const retryWith = async (nextMode: DocsMode) => {
        session.setMode(nextMode)
        const responsePromise = page.waitForResponse((response) => new URL(response.url()).pathname === '/docs-i18n.json')
        await page.getByTestId('docs-retry').click()
        return responsePromise
      }

      const errorResponse = await retryWith('error')
      expect(errorResponse.status()).toBe(500)
      await expect(page.getByTestId('docs-fallback')).toContainText('指南详情暂时无法加载')
      await expect(page.getByTestId('docs-retry')).toHaveText('重试')
      expect(session.docsRequests()).toBe(2)
      expect(await page.locator('[data-testid="docs-page"]').innerText()).not.toMatch(/\bdocs\.[A-Za-z]/)
      await expectHashTargetVisible()

      const invalidResponse = await retryWith('invalid')
      expect(invalidResponse.status()).toBe(200)
      await expect(page.getByTestId('docs-fallback')).toContainText('指南详情暂时无法加载')
      await expect(page.getByTestId('docs-retry')).toBeVisible()
      expect(session.docsRequests()).toBe(3)
      expect(await page.locator('[data-testid="docs-page"]').innerText()).not.toMatch(/\bdocs\.[A-Za-z]/)
      await expectHashTargetVisible()

      const passResponse = await retryWith('pass')
      expect(passResponse.status()).toBe(200)
      await expect(page.getByTestId('docs-fallback')).toHaveCount(0)
      await expect(page.locator('.docs-page h1')).toHaveText('帮助与使用文档')
      await expect(page.getByTestId('docs-search')).toBeVisible()
      await expect(page.getByTestId('docs-guide-batch-image-collage')).toContainText('批量图片拼接器')
      await expect(page.getByTestId('docs-guide-document-photo-resizer')).toBeVisible()
      await expect(page.getByTestId('docs-guide-sprite-pack')).toBeVisible()
      expect(session.docsRequests()).toBe(4)
      expect(session.docsAborted()).toBe(1)
      expect(await page.locator('[data-testid="docs-page"]').innerText()).not.toMatch(/\bdocs\.[A-Za-z]/)
      await expectHashTargetVisible()
    } finally {
      await session.context.close()
    }
  })
})
