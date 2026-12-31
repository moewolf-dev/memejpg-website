import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const PDF_API = 'memejpgImagesToPdf'
const FEATHER_API = 'memejpgAlphaFeather'
const ADAPTIVE_API = 'memejpgAdaptiveThreshold'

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

interface ParsedPdf {
  text: string
  objectCount: number
  pages: Array<{
    objectNumber: number
    mediaBox: [number, number, number, number]
    content: string
    matrix: [number, number, number, number, number, number]
    imageWidth: number
    imageHeight: number
    jpeg: Buffer
  }>
}

function parsePdf(bytes: Buffer): ParsedPdf {
  const text = bytes.toString('latin1')
  expect(text.startsWith('%PDF-1.4\n')).toBe(true)
  const startxref = /startxref\n(\d+)\n%%EOF\n$/.exec(text)
  expect(startxref).not.toBeNull()
  const xrefOffset = Number(startxref![1])
  const xrefText = text.slice(xrefOffset)
  const lines = xrefText.split('\n')
  expect(lines[0]).toBe('xref')
  const header = lines[1].split(' ')
  expect(header[0]).toBe('0')
  const objectCount = Number(header[1]) - 1
  expect(lines[2]).toBe('0000000000 65535 f ')
  const offsets = new Array<number>(objectCount + 1).fill(0)
  for (let i = 1; i <= objectCount; i += 1) {
    offsets[i] = Number(lines[2 + i].slice(0, 10))
    expect(text.slice(offsets[i], offsets[i] + `${i} 0 obj`.length)).toBe(`${i} 0 obj`)
  }
  expect(xrefText).toContain(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>`)
  expect(xrefText).not.toContain('/Info')
  const objects = new Map<number, { dict: string; stream: Buffer | null; streamText: string | null }>()
  for (let i = 1; i <= objectCount; i += 1) {
    const end = i < objectCount ? offsets[i + 1] : xrefOffset
    const chunk = bytes.subarray(offsets[i], end)
    const chunkText = chunk.toString('latin1')
    const streamAt = chunkText.indexOf('stream\n')
    if (streamAt < 0) {
      objects.set(i, { dict: chunkText, stream: null, streamText: null })
      continue
    }
    const dict = chunkText.slice(0, streamAt)
    const lengthMatch = /\/Length (\d+)/.exec(dict)
    expect(lengthMatch).not.toBeNull()
    const length = Number(lengthMatch![1])
    const stream = chunk.subarray(streamAt + 7, streamAt + 7 + length)
    const isImage = dict.includes('/Subtype /Image')
    objects.set(i, { dict, stream, streamText: isImage ? null : stream.toString('latin1') })
  }
  const pagesObj = objects.get(2)!.dict
  const kids = /\/Kids \[([^\]]+)\]/.exec(pagesObj)![1].trim()
  expect(kids).toMatch(/^(?:[1-9]\d* 0 R\s*)+$/)
  const kidNumbers = Array.from(kids.matchAll(/(\d+) 0 R/g), (match) => Number(match[1]))
  expect(pagesObj).toContain('/Count ' + kidNumbers.length)
  const pages = kidNumbers.map((objectNumber) => {
    const pageDict = objects.get(objectNumber)!.dict
    const media = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pageDict)
    expect(media).not.toBeNull()
    const contentRef = Number(/\/Contents (\d+) 0 R/.exec(pageDict)![1])
    const imageRef = Number(/\/Im0 (\d+) 0 R/.exec(pageDict)![1])
    const content = objects.get(contentRef)!.streamText!
    const matrixMatch = /q\n([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm\n\/Im0 Do\nQ\n/.exec(content)
    expect(matrixMatch).not.toBeNull()
    const image = objects.get(imageRef)!
    const imageWidth = Number(/\/Width (\d+)/.exec(image.dict)![1])
    const imageHeight = Number(/\/Height (\d+)/.exec(image.dict)![1])
    expect(image.dict).toContain('/Filter /DCTDecode')
    expect(image.dict).toContain('/ColorSpace /DeviceRGB')
    return {
      objectNumber,
      mediaBox: [0, 0, Number(media![1]), Number(media![2])] as [number, number, number, number],
      content,
      matrix: matrixMatch!.slice(1).map(Number) as [number, number, number, number, number, number],
      imageWidth,
      imageHeight,
      jpeg: image.stream!,
    }
  })
  return { text, objectCount, pages }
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

async function decodeJpegInfo(page: Page, bytes: Buffer): Promise<{ width: number; height: number; pixels: Array<{ x: number; y: number; rgba: number[] }> }> {
  return page.evaluate(
    async ({ b64, points }: { b64: string; points: Array<{ x: number; y: number }> }) => {
      const binary = atob(b64)
      const data = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i += 1) data[i] = binary.charCodeAt(i)
      const bitmap = await createImageBitmap(new Blob([data], { type: 'image/jpeg' }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const context = canvas.getContext('2d')!
      context.drawImage(bitmap, 0, 0)
      const output = points.map(({ x, y }) => ({ x, y, rgba: Array.from(context.getImageData(x, y, 1, 1).data) }))
      const result = { width: bitmap.width, height: bitmap.height, pixels: output }
      bitmap.close()
      return result
    },
    { b64: bytes.toString('base64'), points: [{ x: 0, y: 0 }, { x: 64, y: 0 }, { x: 0, y: 1 }] },
  )
}

function alphaFeatherWeights(radius: number): number[] {
  const sigma = radius / 2
  const raw: number[] = []
  let sum = 0
  for (let k = -radius; k <= radius; k += 1) {
    const w = Math.exp(-(k * k) / (2 * sigma * sigma))
    raw.push(w)
    sum += w
  }
  return raw.map((w) => w / sum)
}

test.describe('B32 image toolkit', () => {
  test('images-to-pdf builds real A4/Letter portrait/landscape PDF with xref, order, margins, effective DPI, white transparency and no metadata/scripts', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/images-to-pdf?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, PDF_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Images to PDF')
    await expect(page.locator('.tk-note')).toContainText('effective DPI')
    await expect(page.locator('.tk-note')).toContainText('scripts, links or actions')
    await expect(page.getByTestId('pdf-page-size')).toHaveValue('a4')
    await expect(page.getByTestId('pdf-orientation')).toHaveValue('portrait')
    await expect(page.getByTestId('pdf-margin')).toHaveValue('10')
    await expect(page.getByTestId('pdf-quality')).toHaveValue('0.9')

    const firstPng = solidPng(800, 600, [0, 0, 255, 255], 1, Array.from({ length: 32 * 32 }, (_, i) => [i % 32, Math.floor(i / 32), [255, 0, 255, 0]]))
    const secondPng = solidPng(600, 900, [0, 255, 0, 255], 1)
    await page.getByTestId('pdf-file-input').setInputFiles([
      { name: 'first-secret.png', mimeType: 'image/png', buffer: firstPng },
      { name: 'second-secret.png', mimeType: 'image/png', buffer: secondPng },
    ])
    await expect(page.getByTestId('pdf-order').locator(':scope > div')).toHaveText(['1. first-secret.png', '2. second-secret.png'])
    await page.getByTestId('pdf-process').click()
    await expect(page.getByTestId('pdf-result')).toContainText('images-print.pdf', { timeout: 30_000 })
    await expect(page.getByTestId('pdf-summary')).toHaveText('2 pages · A4 portrait · 10 mm')
    const reportText = await page.getByTestId('pdf-report').innerText()
    expect(reportText).toContain('1. 800×600 px')
    expect(reportText).toContain('2. 600×900 px')
    expect(reportText).toContain('DPI')
    const pdf = await downloadBytes(page, 'pdf-download', /^images-print\.pdf$/)
    const parsed = parsePdf(pdf.bytes)
    expect(parsed.pages).toHaveLength(2)
    expect(parsed.pages.map((p) => [p.imageWidth, p.imageHeight])).toEqual([[800, 600], [600, 900]])
    for (const pdfPage of parsed.pages) {
      expect(pdfPage.mediaBox[2]).toBeCloseTo(595.2756, 2)
      expect(pdfPage.mediaBox[3]).toBeCloseTo(841.8898, 2)
    }
    // A4 portrait, 10mm margin, aspect-fit centered and effective DPI = 72/scale.
    const marginPt = (10 * 72) / 25.4
    const contentW = 595.2756 - marginPt * 2
    const contentH = 841.8898 - marginPt * 2
    const scale1 = Math.min(contentW / 800, contentH / 600)
    expect(parsed.pages[0].matrix[0]).toBeCloseTo(800 * scale1, 2)
    expect(parsed.pages[0].matrix[1]).toBeCloseTo(600 * scale1, 2)
    expect(parsed.pages[0].matrix[2]).toBeCloseTo(marginPt + (contentW - 800 * scale1) / 2, 2)
    expect(parsed.pages[0].matrix[3]).toBeCloseTo(marginPt + (contentH - 600 * scale1) / 2, 2)
    expect(reportText).toContain(`${Math.round((72 / scale1) * 100) / 100} DPI`)
    // Embedded JPEG is re-encoded; transparent pixel becomes white, opaque pixels survive as blue/green.
    const page1Jpeg = await decodeJpegInfo(page, parsed.pages[0].jpeg)
    expect([page1Jpeg.width, page1Jpeg.height]).toEqual([800, 600])
    const white = page1Jpeg.pixels.find((p) => p.x === 0 && p.y === 0)!.rgba
    expect(white[0]).toBeGreaterThan(245)
    expect(white[1]).toBeGreaterThan(245)
    expect(white[2]).toBeGreaterThan(245)
    const blue = page1Jpeg.pixels.find((p) => p.x === 64 && p.y === 0)!.rgba
    expect(blue[2]).toBeGreaterThan(220)
    expect(blue[0]).toBeLessThan(25)
    const page2Jpeg = await decodeJpegInfo(page, parsed.pages[1].jpeg)
    expect([page2Jpeg.width, page2Jpeg.height]).toEqual([600, 900])
    const green = page2Jpeg.pixels.find((p) => p.x === 0 && p.y === 0)!.rgba
    expect(green[1]).toBeGreaterThan(220)
    expect(green[0]).toBeLessThan(25)
    expect(green[2]).toBeLessThan(25)
    // No original filenames, metadata, scripts, links or actions inside PDF bytes.
    const rawText = pdf.bytes.toString('latin1')
    for (const forbidden of ['first-secret.png', 'second-secret.png', 'Exif', '/JavaScript', '/URI', '/Launch', '/OpenAction', '/AA', '/Info']) {
      expect(rawText, `PDF must not contain ${forbidden}`).not.toContain(forbidden)
    }

    // API config validation keeps prior values with warnings.
    expect(await page.evaluate(() => window.memejpgImagesToPdf!.v1.configure({ pageSize: 'gif', orientation: 'sideways', marginMm: -1, quality: 2 }))).toMatchObject({
      ok: true,
      value: {
        config: { pageSize: 'a4', orientation: 'portrait', marginMm: 10, quality: 0.9 },
        warnings: [
          { field: 'pageSize', reason: 'expected-a4-or-letter' },
          { field: 'orientation', reason: 'expected-portrait-or-landscape' },
          { field: 'marginMm', reason: 'expected-integer-0-50' },
          { field: 'quality', reason: 'expected-number-0.5-1' },
        ],
      },
    })

    // Letter landscape with 20mm margins and quality 0.8, updated through the visible controls.
    await page.getByTestId('pdf-page-size').selectOption('letter')
    await page.getByTestId('pdf-orientation').selectOption('landscape')
    await page.getByTestId('pdf-margin').fill('20')
    await page.getByTestId('pdf-quality').fill('0.8')
    await page.getByTestId('pdf-process').click()
    await expect(page.getByTestId('pdf-summary')).toHaveText('2 pages · LETTER landscape · 20 mm', { timeout: 30_000 })
    const landscapePdf = parsePdf((await downloadBytes(page, 'pdf-download', /^images-print\.pdf$/)).bytes)
    for (const pdfPage of landscapePdf.pages) {
      expect(pdfPage.mediaBox).toEqual([0, 0, 792, 612])
    }
    const letterMargin = (20 * 72) / 25.4
    const letterContentW = 792 - letterMargin * 2
    const letterContentH = 612 - letterMargin * 2
    const letterScale = Math.min(letterContentW / 800, letterContentH / 600)
    expect(landscapePdf.pages[0].matrix[0]).toBeCloseTo(800 * letterScale, 2)
    expect(landscapePdf.pages[0].matrix[1]).toBeCloseTo(600 * letterScale, 2)

    // Invalid config at process time fails PDF-1001.
    await page.getByTestId('pdf-quality').fill('2')
    await page.getByTestId('pdf-process').click()
    await expect(page.getByTestId('pdf-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgImagesToPdf!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PDF-1001' } } })
    await page.getByTestId('pdf-quality').fill('0.8')

    // Cancellation during multi-page PDF processing.
    await page.getByTestId('pdf-clear-files').click()
    await page.getByTestId('pdf-file-input').setInputFiles([
      { name: 'cancel-pdf-a.png', mimeType: 'image/png', buffer: solidPng(512, 512, [40, 80, 120, 255]) },
      { name: 'cancel-pdf-b.png', mimeType: 'image/png', buffer: solidPng(512, 512, [120, 80, 40, 255]) },
    ])
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgImagesToPdf!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, PDF_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('alpha-feather smooths only alpha, preserves visible RGB, propagates nearest visible color without hidden-RGB leaks or black edges and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/alpha-feather?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, FEATHER_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Alpha edge feather')
    await expect(page.locator('.tk-note')).toContainText('hidden RGB at alpha=0 never leaks')
    await expect(page.locator('.tk-note')).toContainText('not an ordinary blur')
    await expect(page.getByTestId('feather-radius')).toHaveValue('4')

    const width = 5
    const height = 5
    const pixels = Buffer.alloc(width * height * 4)
    for (let i = 0; i < width * height; i += 1) {
      pixels[i * 4] = 0
      pixels[i * 4 + 1] = 255
      pixels[i * 4 + 2] = 0
      pixels[i * 4 + 3] = 0
    }
    const centerAt = (2 * width + 2) * 4
    pixels[centerAt] = 255
    pixels[centerAt + 1] = 0
    pixels[centerAt + 2] = 255
    pixels[centerAt + 3] = 255
    await page.getByTestId('feather-radius').fill('1')
    await page.getByTestId('feather-file-input').setInputFiles({
      name: 'contour.png',
      mimeType: 'image/png',
      buffer: pngFromRaw(width, height, pixels, 9),
    })
    await page.getByTestId('feather-process').click()
    await expect(page.getByTestId('feather-result')).toContainText('contour-feathered.png', { timeout: 30_000 })
    await expect(page.getByTestId('feather-summary')).toHaveText('1px radius · 5×5')
    const out = await downloadBytes(page, 'feather-download', /^contour-feathered\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([5, 5])
    const w = alphaFeatherWeights(1)
    const center = pixelAt(image, 2, 2)
    const adjacent = pixelAt(image, 2, 1)
    const corner = pixelAt(image, 1, 1)
    expect(center[3]).toBe(Math.round(255 * w[1] * w[1]))
    expect(adjacent[3]).toBe(Math.round(255 * w[1] * w[0]))
    expect(corner[3]).toBe(Math.round(255 * w[0] * w[0]))
    // Saturated magenta is stable under Canvas premultiplication even at alpha 3; hidden green must not leak.
    for (const px of [center, adjacent, corner]) expect(px.slice(0, 3)).toEqual([255, 0, 255])
    expect(pixelAt(image, 0, 0)).toEqual([0, 0, 0, 0])

    // API report and invalid config warnings.
    const started = await page.evaluate(async () => {
      const api = window.memejpgAlphaFeather!.v1
      const job = await api.process({ config: { radius: 1 } })
      return job
    })
    expect(started.ok).toBe(true)
    if (!started.ok || !started.value) return
    const job = await waitForJob(page, FEATHER_API, started.value.jobId)
    expect((job?.results?.[0] as { feather?: Record<string, unknown> } | undefined)?.feather).toMatchObject({
      radius: 1,
      sourceVisiblePixels: 1,
      newlyVisiblePixels: 8,
      clearedTransparentPixels: 0,
      alphaChangedPixels: 9,
    })
    expect(await page.evaluate(() => window.memejpgAlphaFeather!.v1.configure({ radius: 0 }))).toMatchObject({
      ok: true,
      value: { config: { radius: 1 }, warnings: [{ field: 'radius', reason: 'expected-integer-1-16' }] },
    })
    await page.getByTestId('feather-radius').fill('17')
    await page.getByTestId('feather-process').click()
    await expect(page.getByTestId('feather-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgAlphaFeather!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'FEATHER-1001' } } })
    await page.getByTestId('feather-radius').fill('1')

    // Cancellation.
    await page.getByTestId('feather-clear-files').click()
    await page.getByTestId('feather-file-input').setInputFiles({ name: 'cancel-feather.png', mimeType: 'image/png', buffer: solidPng(512, 512, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgAlphaFeather!.v1
      const startedJob = await api.process({ config: { radius: 8 } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, FEATHER_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('adaptive-threshold validates odd block/offset, handles uneven illumination differently from global Otsu, treats transparency as white and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/adaptive-threshold?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, ADAPTIVE_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Adaptive threshold for scans')
    await expect(page.locator('.tk-note')).toContainText('odd integer')
    await expect(page.locator('.tk-note')).toContainText('differs from global Otsu')
    await expect(page.getByTestId('adaptive-block')).toHaveValue('11')
    await expect(page.getByTestId('adaptive-offset')).toHaveValue('2')

    const width = 16
    const height = 6
    const pixels = Buffer.alloc(width * height * 4)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const value = x === 10 && y >= 1 && y <= 4 ? 25 : 70 + x * 10
        const at = (y * width + x) * 4
        pixels[at] = value
        pixels[at + 1] = value
        pixels[at + 2] = value
        pixels[at + 3] = 255
      }
    }
    await page.getByTestId('adaptive-block').fill('5')
    await page.getByTestId('adaptive-offset').fill('2')
    await page.getByTestId('adaptive-file-input').setInputFiles({
      name: 'scan.png',
      mimeType: 'image/png',
      buffer: pngFromRaw(width, height, pixels, 6),
    })
    await page.getByTestId('adaptive-process').click()
    await expect(page.getByTestId('adaptive-result')).toContainText('scan-adaptive-threshold.png', { timeout: 30_000 })
    await expect(page.getByTestId('adaptive-summary')).toHaveText('5px block · offset 2 · 16×6')
    await expect(page.getByTestId('adaptive-otsu')).toContainText('Otsu')
    await expect(page.getByTestId('adaptive-otsu')).toContainText('differs')
    const out = await downloadBytes(page, 'adaptive-download', /^scan-adaptive-threshold\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([16, 6])
    expect(pixelAt(image, 10, 2)).toEqual([0, 0, 0, 255])
    expect(pixelAt(image, 2, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(image, 14, 0)).toEqual([255, 255, 255, 255])
    for (let i = 3; i < image.data.length; i += 4) expect(image.data[i]).toBe(255)

    const started = await page.evaluate(async () => window.memejpgAdaptiveThreshold!.v1.process({ config: { blockSize: 5, offset: 2 } }))
    expect(started.ok).toBe(true)
    if (!started.ok || !started.value) return
    const job = await waitForJob(page, ADAPTIVE_API, started.value.jobId)
    const report = (job?.results?.[0] as { adaptive?: Record<string, unknown> } | undefined)?.adaptive
    expect(report).toMatchObject({ blockSize: 5, offset: 2, differentFromOtsu: true })
    expect(Number(report?.otsuThreshold)).toBeGreaterThanOrEqual(0)
    expect(Number(report?.otsuBlackPixels)).toBeGreaterThan(0)
    expect(Number(report?.differenceFromOtsuPixels)).toBeGreaterThan(0)
    expect(Number(report?.blackPixels)).toBeGreaterThan(0)
    expect(Number(report?.whitePixels)).toBeGreaterThan(0)

    // Odd blockSize / offset validation warnings + process error.
    expect(await page.evaluate(() => window.memejpgAdaptiveThreshold!.v1.configure({ blockSize: 4, offset: 21 }))).toMatchObject({
      ok: true,
      value: {
        config: { blockSize: 5, offset: 2 },
        warnings: [
          { field: 'blockSize', reason: 'expected-odd-integer-3-31' },
          { field: 'offset', reason: 'expected-integer--20-20' },
        ],
      },
    })
    await page.getByTestId('adaptive-block').fill('4')
    await page.getByTestId('adaptive-process').click()
    await expect(page.getByTestId('adaptive-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgAdaptiveThreshold!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'ADAPTIVE-1001' } } })
    await page.getByTestId('adaptive-block').fill('5')

    // Transparent image: hidden magenta must become opaque white background.
    await page.getByTestId('adaptive-clear-files').click()
    await page.getByTestId('adaptive-file-input').setInputFiles({
      name: 'transparent.png',
      mimeType: 'image/png',
      buffer: solidPng(2, 2, [255, 0, 255, 0], 9),
    })
    await page.getByTestId('adaptive-process').click()
    await expect(page.getByTestId('adaptive-result')).toContainText('transparent-adaptive-threshold.png', { timeout: 30_000 })
    const transparentOut = pngPixels((await downloadBytes(page, 'adaptive-download', /^transparent-adaptive-threshold\.png$/)).bytes)
    expect(pixelAt(transparentOut, 0, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(transparentOut, 1, 1)).toEqual([255, 255, 255, 255])

    // Cancellation.
    await page.getByTestId('adaptive-clear-files').click()
    await page.getByTestId('adaptive-file-input').setInputFiles({ name: 'cancel-adaptive.png', mimeType: 'image/png', buffer: solidPng(512, 512, [100, 150, 200, 255], 1) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgAdaptiveThreshold!.v1
      const startedJob = await api.process({ config: { blockSize: 31, offset: 2 } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, ADAPTIVE_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('B32 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'images-to-pdf', api: PDF_API, prefix: 'pdf', title: 'Images to PDF', apiPrefix: 'PDF', zh: '多张图片合并为 PDF', entry: /ImagesToPdfView/ },
      { slug: 'alpha-feather', api: FEATHER_API, prefix: 'feather', title: 'Alpha edge feather', apiPrefix: 'FEATHER', zh: '透明边缘羽化', entry: /AlphaFeatherView/ },
      { slug: 'adaptive-threshold', api: ADAPTIVE_API, prefix: 'adaptive', title: 'Adaptive threshold for scans', apiPrefix: 'ADAPTIVE', zh: '扫描件局部自适应二值化', entry: /AdaptiveThresholdView/ },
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
      if (route.slug === 'images-to-pdf') {
        await expect(page.getByTestId('pdf-api-example')).toContainText('pdf-file-input')
        await expect(page.getByTestId('pdf-api-example')).toContainText('./page1.png')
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
        await expect(page.locator('.tk-note')).not.toContainText(/pdf\.|feather\.|adaptive\./)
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
