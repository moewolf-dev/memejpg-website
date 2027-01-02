import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const RASTER_API = 'memejpgSvgRasterize'
const OPT_API = 'memejpgSvgOptimize'
const STAMP_API = 'memejpgDateStamp'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

interface DecodedPng {
  width: number
  height: number
  bitDepth: number
  colorType: number
  channels: number
  pixels: number[]
  chunkTypes: string[]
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
  const chunks: Array<{ type: string; data: Buffer }> = []
  let offset = 8
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    expect(bytes.readUInt32BE(offset + 8 + length), `${type} CRC`).toBe(crc32(bytes.subarray(offset + 4, offset + 8 + length)))
    chunks.push({ type, data })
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
  let previous = new Uint8Array(stride)
  for (let y = 0; y < height; y += 1) {
    const row = y * (stride + 1)
    const filter = raw[row]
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
  return { width, height, bitDepth, colorType, channels, pixels, chunkTypes: chunks.map((chunk) => chunk.type) }
}

function rgbaAt(image: DecodedPng, x: number, y: number): number[] {
  const at = (y * image.width + x) * image.channels
  return image.pixels.slice(at, at + image.channels)
}

function jpegSize(bytes: Buffer): { width: number; height: number; markers: number[] } {
  expect(bytes[0]).toBe(0xff)
  expect(bytes[1]).toBe(0xd8)
  const markers: number[] = []
  let offset = 2
  let width = 0
  let height = 0
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break
    const marker = bytes[offset + 1]
    if (marker === 0xd9 || marker === 0xda) break
    const length = bytes.readUInt16BE(offset + 2)
    markers.push(marker)
    const isSof = marker >= 0xc0 && marker <= 0xc3
    if (isSof) {
      height = bytes.readUInt16BE(offset + 5)
      width = bytes.readUInt16BE(offset + 7)
    }
    offset += 2 + length
  }
  return { width, height, markers }
}

function jpegSegment(marker: number, payload: Buffer): Buffer {
  const head = Buffer.alloc(4)
  head[0] = 0xff
  head[1] = marker
  head.writeUInt16BE(payload.length + 2, 2)
  return Buffer.concat([head, payload])
}

function buildExifTiff(options: { date?: string | null; orientation?: number } = {}): Buffer {
  const { date = '2026:12:26 10:00:00', orientation = 1 } = options
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const u16le = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff)
  const u32le = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
  const asciiZ = (value: string) => {
    for (const char of value) bytes.push(char.charCodeAt(0))
    bytes.push(0)
  }
  const setU32 = (at: number, value: number) => {
    bytes[at] = value & 0xff
    bytes[at + 1] = (value >>> 8) & 0xff
    bytes[at + 2] = (value >>> 16) & 0xff
    bytes[at + 3] = (value >>> 24) & 0xff
  }
  const pad = () => {
    if (bytes.length % 2) bytes.push(0)
  }
  const hasDate = date !== null
  u16le(1 + (hasDate ? 1 : 0))
  u16le(0x0112)
  u16le(3)
  u32le(1)
  u16le(orientation)
  u16le(0)
  let exifPatch = -1
  if (hasDate) {
    u16le(0x8769)
    u16le(4)
    u32le(1)
    exifPatch = bytes.length
    u32le(0)
  }
  u32le(0)
  pad()
  if (hasDate) {
    setU32(exifPatch, bytes.length)
    u16le(1)
    u16le(0x9003)
    u16le(2)
    u32le(20)
    const datePatch = bytes.length
    u32le(0)
    u32le(0)
    pad()
    setU32(datePatch, bytes.length)
    asciiZ(date as string)
    pad()
  }
  return Buffer.from(bytes)
}

function injectExif(jpeg: Buffer, tiff: Buffer): Buffer {
  return Buffer.concat([jpeg.subarray(0, 2), jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff])), jpeg.subarray(2)])
}

function hasJpegMetadata(bytes: Buffer): boolean {
  if (bytes.includes(Buffer.from('Exif\0\0', 'binary'))) return true
  if (bytes.includes(Buffer.from('http://ns.adobe.com/xap/1.0/'))) return true
  if (bytes.includes(Buffer.from('Photoshop 3.0'))) return true
  let offset = 2
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break
    const marker = bytes[offset + 1]
    if (marker === 0xd9 || marker === 0xda) break
    const length = bytes.readUInt16BE(offset + 2)
    if (marker === 0xe1 || marker === 0xed || marker === 0xfe || marker === 0xe2) return true
    offset += 2 + length
  }
  return false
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

async function canvasJpeg(page: Page, width: number, height: number): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#336699'
      ctx.fillRect(0, 0, width, height)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(8, 8, Math.floor(width * 0.25), Math.floor(height * 0.2))
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/jpeg', 0.94))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height },
  )
  return Buffer.from(base64, 'base64')
}

async function decodeJpegOnPage(page: Page, bytes: Buffer): Promise<{ width: number; height: number; darkBottomRight: number; darkTopLeft: number }> {
  return page.evaluate(async (base64) => {
    const binary = atob(base64)
    const data = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) data[index] = binary.charCodeAt(index)
    const bitmap = await createImageBitmap(new Blob([data], { type: 'image/jpeg' }))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let darkBottomRight = 0
    let darkTopLeft = 0
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const at = (y * canvas.width + x) * 4
        const dark = image[at] < 50 && image[at + 1] < 50 && image[at + 2] < 50
        if (!dark) continue
        if (x >= canvas.width / 2 && y >= canvas.height / 2) darkBottomRight += 1
        if (x < canvas.width / 2 && y < canvas.height / 2) darkTopLeft += 1
      }
    }
    return { width: canvas.width, height: canvas.height, darkBottomRight, darkTopLeft }
  }, bytes.toString('base64'))
}

function verboseSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- generated by a tool -->
<svg xmlns="http://www.w3.org/2000/svg" width="100.000" height="60.000" viewBox="0 0 100 60">
  <title>Sample card</title>
  <desc>metadata is dropped</desc>
  <metadata><rdf>ignored</rdf></metadata>
  <g fill="#000000" fill-rule="nonzero" fill-opacity="1.000" stroke="none" opacity="1.0">
    <g>
      <rect x="0" y="0" width="100" height="60" fill="black" stroke="none"/>
      <rect x="0" y="0" width="0" height="10" fill="#ff0000"/>
      <path fill="#ff0000" d="m 10,10 l 30,0 l 0,20 l -30,0 z"/>
    </g>
    <circle cx="60.12345" cy="30.98765" r="12.50000" fill="#0000ff" fill-opacity="1"/>
    <g opacity="0.5000">
      <rect x="80" y="10" width="10" height="10" fill="#00ff00"/>
    </g>
  </g>
</svg>`
}

test.describe('B37 image toolkit', () => {
  test('svg-rasterize renders strict static SVG subset to real transparent PNG pixels, handles background/scale and rejects unsafe SVG', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/svg-rasterize?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, RASTER_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('SVG to PNG')
    await expect(page.locator('.tk-note')).toContainText('Strict static SVG subset to transparent PNG')
    await expect(page.locator('.tk-note')).toContainText('rejects scripts, events, links, CSS, images, animation, DTD and transforms')
    await expect(page.getByTestId('svgraster-width')).toHaveValue('512')
    await expect(page.getByTestId('svgraster-scale')).toHaveValue('1')
    await expect(page.getByTestId('svgraster-background')).toHaveValue('transparent')

    const sample = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 2"><title>ignored</title><!-- c --><rect x="0" y="0" width="2" height="2" fill="#ff0000"/><rect x="1" y="0" width="1" height="1" fill="#0000ff" fill-opacity="0.5"/></svg>',
    )
    await setControl(page, 'svgraster-width', '2')
    await setControl(page, 'svgraster-scale', '2')
    await page.getByTestId('svgraster-file-input').setInputFiles({ name: 'sample.svg', mimeType: 'image/svg+xml', buffer: sample })
    await page.getByTestId('svgraster-process').click()
    await expect(page.getByTestId('svgraster-result')).toContainText('sample-raster.png', { timeout: 30_000 })
    await expect(page.getByTestId('svgraster-summary')).toHaveText('4×2 px · 2 shapes')
    await expect(page.getByTestId('svgraster-details')).toContainText('transparent 4 · partial 0 · opaque 4')

    const png = decodePng((await downloadBytes(page, 'svgraster-download', /^sample-raster\.png$/)).bytes)
    expect([png.width, png.height, png.bitDepth, png.colorType]).toEqual([4, 2, 8, 6])
    expect(png.chunkTypes).not.toContain('tEXt')
    expect(png.chunkTypes).not.toContain('eXIf')
    expect(rgbaAt(png, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(png, 1, 0)).toEqual([128, 0, 128, 255])
    expect(rgbaAt(png, 2, 0)).toEqual([0, 0, 0, 0])
    expect(rgbaAt(png, 1, 1)).toEqual([255, 0, 0, 255])

    await clearFiles(page, 'svgraster')
    const apiChecks = await page.evaluate(async () => {
      const api = window.memejpgSvgRasterize!.v1
      const bad = api.configure({ width: 0, scale: 9, background: 'url(http://x)' })
      return {
        caps: api.capabilities(),
        bad,
        configured: api.configure({ width: 4, scale: 1, background: '#ffffff' }),
        invalidObject: api.configure('bad'),
        noFile: await api.process(),
      }
    })
    expect(apiChecks.caps).toMatchObject({ ok: true, value: { tool: 'svg-rasterize', input: { formats: ['SVG'] }, output: { formats: ['image/png'] } } })
    expect(apiChecks.bad).toMatchObject({
      ok: true,
      value: {
        warnings: [
          { field: 'width', reason: 'expected-integer-1-4096' },
          { field: 'scale', reason: 'expected-number-0.1-8' },
          { field: 'background', reason: 'expected-transparent-or-hex' },
        ],
      },
    })
    expect(apiChecks.configured).toMatchObject({ ok: true, value: { config: { width: 4, scale: 1, background: '#ffffff' }, warnings: [] } })
    expect(apiChecks.invalidObject).toMatchObject({ ok: false, error: { code: 'SVGRASTER-1001' } })
    expect(apiChecks.noFile).toMatchObject({ ok: false, error: { code: 'SVGRASTER-1006' } })

    await page.getByTestId('svgraster-file-input').setInputFiles({ name: 'solid.svg', mimeType: 'image/svg+xml', buffer: sample })
    await page.getByTestId('svgraster-process').click()
    await expect(page.getByTestId('svgraster-result')).toContainText('solid-raster.png', { timeout: 30_000 })
    const solid = decodePng((await downloadBytes(page, 'svgraster-download', /^solid-raster\.png$/)).bytes)
    expect([solid.width, solid.height]).toEqual([4, 2])
    expect(rgbaAt(solid, 2, 0)).toEqual([255, 255, 255, 255])

    const unsafe = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script><rect width="10" height="10" onclick="x"/></svg>')
    await clearFiles(page, 'svgraster')
    await page.getByTestId('svgraster-file-input').setInputFiles({ name: 'unsafe.svg', mimeType: 'image/svg+xml', buffer: unsafe })
    await page.getByTestId('svgraster-process').click()
    await expect(page.getByTestId('svgraster-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgSvgRasterize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SVGRASTER-1003' } } })

    await clearFiles(page, 'svgraster')
    const points = Array.from({ length: 1500 }, (_, index) => `${index % 512} ${(index * 7) % 512}`).join(' L')
    const heavy = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#ff0000" d="M0 0 L${points} Z"/></svg>`)
    await page.getByTestId('svgraster-file-input').setInputFiles({ name: 'cancel-raster.svg', mimeType: 'image/svg+xml', buffer: heavy })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgSvgRasterize!.v1
      await api.configure({ width: 1024, scale: 1, background: 'transparent' })
      const startedJob = await api.process()
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, RASTER_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('svg-optimize structurally cleans SVG, verifies idempotence/render equivalence and rejects unsafe input', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/svg-optimize?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, OPT_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('SVG Optimizer')
    await expect(page.locator('.tk-note')).toContainText('Strict static SVG structural optimizer')
    await expect(page.locator('.tk-note')).toContainText('idempotence plus rasterized pixel equivalence')
    await expect(page.getByTestId('svgopt-precision')).toHaveValue('3')

    await setControl(page, 'svgopt-precision', '2')
    await page.getByTestId('svgopt-file-input').setInputFiles({ name: 'card.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(verboseSvg()) })
    await page.getByTestId('svgopt-process').click()
    await expect(page.getByTestId('svgopt-result')).toContainText('card-optimized.svg', { timeout: 30_000 })
    await expect(page.getByTestId('svgopt-summary')).toContainText('saved')
    await expect(page.getByTestId('svgopt-details')).toContainText('idempotent true')
    await expect(page.getByTestId('svgopt-details')).toContainText('equivalent true')

    const optimized = (await downloadBytes(page, 'svgopt-download', /^card-optimized\.svg$/)).bytes
    const text = optimized.toString('utf8')
    expect(text.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(text).not.toMatch(/<title|<desc|<metadata|<!--|<\?xml/)
    expect(text).not.toMatch(/<g>/)
    expect(text).toContain('<g opacity="0.5">')
    expect(text).not.toContain('width="0"')
    expect(text).not.toMatch(/>\s+</)
    expect(text).toContain('cx="60.12"')
    expect(text).toContain('d="M10 10 L40 10 L40 30 L10 30 Z"')

    await clearFiles(page, 'svgopt')
    await page.getByTestId('svgopt-file-input').setInputFiles({ name: 'card-optimized.svg', mimeType: 'image/svg+xml', buffer: optimized })
    await page.getByTestId('svgopt-process').click()
    await expect(page.getByTestId('svgopt-result')).toContainText('card-optimized-optimized.svg', { timeout: 30_000 })
    const second = (await downloadBytes(page, 'svgopt-download', /^card-optimized-optimized\.svg$/)).bytes
    expect(second.equals(optimized)).toBe(true)

    await clearFiles(page, 'svgopt')
    const apiChecks = await page.evaluate(async () => {
      const api = window.memejpgSvgOptimize!.v1
      const bad = api.configure({ precision: 9 })
      return {
        caps: api.capabilities(),
        bad,
        invalidObject: api.configure('bad'),
        noFile: await api.process(),
      }
    })
    expect(apiChecks.caps).toMatchObject({ ok: true, value: { tool: 'svg-optimize', input: { formats: ['SVG'] }, output: { formats: ['image/svg+xml'] } } })
    expect(apiChecks.bad).toMatchObject({ ok: true, value: { warnings: [{ field: 'precision', reason: 'expected-integer-0-4' }] } })
    expect(apiChecks.invalidObject).toMatchObject({ ok: false, error: { code: 'SVGOPT-1001' } })
    expect(apiChecks.noFile).toMatchObject({ ok: false, error: { code: 'SVGOPT-1006' } })

    await page.getByTestId('svgopt-file-input').setInputFiles({
      name: 'unsafe.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4" style="fill:red"/></svg>'),
    })
    await page.getByTestId('svgopt-process').click()
    await expect(page.getByTestId('svgopt-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgSvgOptimize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SVGOPT-1003' } } })

    await clearFiles(page, 'svgopt')
    await page.getByTestId('svgopt-file-input').setInputFiles({ name: 'cancel-opt.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(verboseSvg()) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgSvgOptimize!.v1
      const startedJob = await api.process()
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, OPT_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('date-stamp stamps real EXIF DateTimeOriginal with orientation, manual fallback confirmation, metadata strip, unique batch names and ZIP', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/date-stamp?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, STAMP_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Date Stamp')
    await expect(page.locator('.tk-note')).toContainText('real EXIF DateTimeOriginal')
    await expect(page.locator('.tk-note')).toContainText('Not a generic watermark or rename')
    await expect(page.getByTestId('datestamp-position')).toHaveValue('bottom-right')
    await expect(page.getByTestId('datestamp-fontsize')).toHaveValue('24')
    await expect(page.getByTestId('datestamp-confirm')).not.toBeChecked()

    const sourceJpeg = await canvasJpeg(page, 160, 100)
    const dated = injectExif(sourceJpeg, buildExifTiff({ date: '2026:12:26 10:00:00', orientation: 6 }))
    await page.getByTestId('datestamp-file-input').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: dated })
    await page.getByTestId('datestamp-process').click()
    await expect(page.getByTestId('datestamp-result')).toContainText('photo-datestamp.jpg', { timeout: 30_000 })
    await expect(page.getByTestId('datestamp-summary')).toContainText('2026-12-26')
    await expect(page.getByTestId('datestamp-summary')).toContainText('exif')
    await expect(page.getByTestId('datestamp-summary')).toContainText('100×160')
    await expect(page.getByTestId('datestamp-details')).toContainText('orientation 6')

    const stamped = (await downloadBytes(page, 'datestamp-download', /^photo-datestamp\.jpg$/)).bytes
    expect(hasJpegMetadata(stamped)).toBe(false)
    expect(stamped.includes(Buffer.from('Exif\0\0', 'binary'))).toBe(false)
    expect(jpegSize(stamped)).toMatchObject({ width: 100, height: 160 })
    const decoded = await decodeJpegOnPage(page, stamped)
    expect(decoded).toMatchObject({ width: 100, height: 160 })
    expect(decoded.darkBottomRight).toBeGreaterThan(20)

    const apiChecks = await page.evaluate(async () => {
      const api = window.memejpgDateStamp!.v1
      const bad = api.configure({ position: 'center', fontSize: 4, color: 'white', opacity: 0, quality: 20, manualDate: '2026-02-30', confirmManualDate: 'yes' })
      return {
        caps: api.capabilities(),
        bad,
        invalidObject: api.configure('bad'),
      }
    })
    expect(apiChecks.caps).toMatchObject({ ok: true, value: { tool: 'date-stamp', input: { formats: ['JPEG'] }, output: { formats: ['image/jpeg', 'application/zip'] } } })
    expect(apiChecks.bad).toMatchObject({
      ok: true,
      value: {
        warnings: [
          { field: 'position', reason: 'expected-known-position' },
          { field: 'fontSize', reason: 'expected-integer-8-128' },
          { field: 'color', reason: 'expected-hex-color' },
          { field: 'opacity', reason: 'expected-integer-10-100' },
          { field: 'quality', reason: 'expected-integer-50-100' },
          { field: 'manualDate', reason: 'expected-date-YYYY-MM-DD' },
          { field: 'confirmManualDate', reason: 'expected-boolean' },
        ],
      },
    })
    expect(apiChecks.invalidObject).toMatchObject({ ok: false, error: { code: 'DATESTAMP-1001' } })

    const noDate = await canvasJpeg(page, 160, 100)
    await clearFiles(page, 'datestamp')
    await page.getByTestId('datestamp-file-input').setInputFiles({ name: 'nodate.jpg', mimeType: 'image/jpeg', buffer: noDate })
    await page.getByTestId('datestamp-process').click()
    await expect(page.getByTestId('datestamp-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgDateStamp!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DATESTAMP-1008' } } })

    await setControl(page, 'datestamp-manualdate', '2025-01-03')
    await page.getByTestId('datestamp-confirm').check()
    await page.getByTestId('datestamp-process').click()
    await expect(page.getByTestId('datestamp-result')).toContainText('nodate-datestamp.jpg', { timeout: 30_000 })
    await expect(page.getByTestId('datestamp-summary')).toContainText('2025-01-03')
    await expect(page.getByTestId('datestamp-summary')).toContainText('manual-confirmed')
    const manualOut = (await downloadBytes(page, 'datestamp-download', /^nodate-datestamp\.jpg$/)).bytes
    expect(hasJpegMetadata(manualOut)).toBe(false)
    const manualDecoded = await decodeJpegOnPage(page, manualOut)
    expect(manualDecoded.darkBottomRight).toBeGreaterThan(20)

    await clearFiles(page, 'datestamp')
    const datedA = injectExif(await canvasJpeg(page, 160, 100), buildExifTiff({ date: '2026:12:26 10:00:00' }))
    const datedB = injectExif(await canvasJpeg(page, 160, 100), buildExifTiff({ date: '2025:01:03 08:09:10' }))
    await page.getByTestId('datestamp-file-input').setInputFiles({ name: 'same.jpg', mimeType: 'image/jpeg', buffer: datedA })
    await page.getByTestId('datestamp-file-input').setInputFiles({ name: 'same.jpg', mimeType: 'image/jpeg', buffer: datedB })
    await page.evaluate(async () => {
      await window.memejpgDateStamp!.v1.configure({ manualDate: '', confirmManualDate: false, position: 'bottom-right', fontSize: 24, color: '#ffffff', opacity: 85, quality: 92 })
    })
    const batchStarted = await page.evaluate(() => window.memejpgDateStamp!.v1.process())
    expect(batchStarted.ok).toBe(true)
    if (!batchStarted.ok || !batchStarted.value) throw new Error('date-stamp batch did not start')
    const batchJob = await waitForJob(page, STAMP_API, batchStarted.value.jobId)
    const batchResults = batchJob?.results ?? []
    expect(batchResults.map((result) => result.name)).toEqual(['same-datestamp.jpg', 'same-datestamp (1).jpg'])
    expect(batchResults.map((result) => (result.dateStamp as Record<string, unknown>).shownDate)).toEqual(['2026-12-26', '2025-01-03'])
    const zip = (await downloadBytes(page, 'datestamp-download-zip', /^memejpg-date-stamp-\d{8}\.zip$/)).bytes
    expect(zip.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004')
    expect(zip.includes(Buffer.from('same-datestamp.jpg'))).toBe(true)
    expect(zip.includes(Buffer.from('same-datestamp (1).jpg'))).toBe(true)

    await clearFiles(page, 'datestamp')
    await page.getByTestId('datestamp-file-input').setInputFiles({ name: 'cancel-stamp.jpg', mimeType: 'image/jpeg', buffer: dated })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgDateStamp!.v1
      const startedJob = await api.process()
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, STAMP_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('B37 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'svg-rasterize', api: RASTER_API, prefix: 'svgraster', title: 'SVG to PNG', apiPrefix: 'SVGRASTER', zh: 'SVG 转 PNG', entry: /SvgRasterizeView/, note: /sgra\./ },
      { slug: 'svg-optimize', api: OPT_API, prefix: 'svgopt', title: 'SVG Optimizer', apiPrefix: 'SVGOPT', zh: 'SVG 优化', entry: /SvgOptimizeView/, note: /sopt\./ },
      { slug: 'date-stamp', api: STAMP_API, prefix: 'datestamp', title: 'Date Stamp', apiPrefix: 'DATESTAMP', zh: '日期戳', entry: /DateStampView/, note: /dstamp\./ },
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
        expect(note, `${route.slug} ${locale} note line`).not.toMatch(route.note)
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
