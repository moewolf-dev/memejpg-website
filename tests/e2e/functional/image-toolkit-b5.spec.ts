import { readFileSync } from 'node:fs'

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
    .poll(async () => page.evaluate((name) => Boolean((window as unknown as Record<string, { v1?: unknown }>)[name]?.v1), apiName), {
      timeout: 10_000,
    })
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
    .poll(async () => {
      const job = await readJob(page, apiName, jobId)
      return job?.status ?? 'missing'
    }, { timeout: 30_000 })
    .toBe(status)
  return readJob(page, apiName, jobId)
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

async function canvasJpeg(page: Page, width: number, height: number, color: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, color }: { width: number; height: number; color: string }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = color
      ctx.fillRect(0, 0, width, height)
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/jpeg', 0.92))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height, color },
  )
  return Buffer.from(base64, 'base64')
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

async function samplePngPixel(page: Page, png: Buffer, x: number, y: number): Promise<number[]> {
  return page.evaluate(
    async ({ base64, x, y }: { base64: string; x: number; y: number }) => {
      const raw = atob(base64)
      const bytes = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const data = ctx.getImageData(x, y, 1, 1).data
      bitmap.close()
      return Array.from(data)
    },
    { base64: png.toString('base64'), x, y },
  )
}

async function countBrightPngPixels(page: Page, png: Buffer, threshold: number): Promise<number> {
  return page.evaluate(
    async ({ base64, threshold }: { base64: string; threshold: number }) => {
      const raw = atob(base64)
      const bytes = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data
      let count = 0
      for (let index = 0; index < data.length; index += 4) {
        if (data[index + 1] >= threshold && data[index + 2] >= threshold) count += 1
      }
      bitmap.close()
      return count
    },
    { base64: png.toString('base64'), threshold },
  )
}

async function setRange(page: Page, testId: string, value: number): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = String(next)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

// ------------------------------------------------------------------ synthetic JPEG/EXIF builders

function tiffWithThumbnail(thumbnail: Buffer, options: { withIfd1?: boolean; declaredLength?: number } = {}): Buffer {
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const u16 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff)
  const u32 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
  // IFD0 at offset 8: one Orientation entry, then the next-IFD pointer.
  u16(1)
  u16(0x0112); u16(3); u32(1); u16(1); u16(0)
  if (options.withIfd1 === false) {
    u32(0)
    return Buffer.from(bytes)
  }
  u32(26)
  // IFD1 at offset 26: JPEGInterchangeFormat (0x0201) + length (0x0202); data starts at 56.
  u16(2)
  u16(0x0201); u16(4); u32(1); u32(56)
  u16(0x0202); u16(4); u32(1); u32(options.declaredLength ?? thumbnail.length)
  u32(0)
  for (const byte of thumbnail) bytes.push(byte)
  return Buffer.from(bytes)
}

function jpegSegment(marker: number, payload: Buffer): Buffer {
  const length = payload.length + 2
  return Buffer.concat([Buffer.from([0xff, marker, (length >>> 8) & 0xff, length & 0xff]), payload])
}

function outerJpeg(thumbnail: Buffer, options: { withIfd1?: boolean; declaredLength?: number } = {}): Buffer {
  const tiff = tiffWithThumbnail(thumbnail, options)
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x02, 0x00, 0x04, 0x01, 0x01, 0x11, 0x00])
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x06, 0x01, 0x01, 0x00, 0x00, 0x12, 0x34, 0xff, 0xd9])
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff])),
    sof,
    sos,
  ])
}

function plainJpeg(): Buffer {
  const jfif = Buffer.from([0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0])
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x02, 0x00, 0x04, 0x01, 0x01, 0x11, 0x00])
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x06, 0x01, 0x01, 0x00, 0x00, 0x12, 0x34, 0xff, 0xd9])
  return Buffer.concat([Buffer.from([0xff, 0xd8]), jpegSegment(0xe0, jfif), sof, sos])
}

test.describe('B5 image toolkit', () => {
  test('extract thumbnail returns original IFD1 JPEG bytes, explicit empty reports, truncation and invalid-input errors', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/extract-thumbnail?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgExtractThumbnail')
    await expect(page.locator('.toolkit-head h1')).toContainText('Extract EXIF Thumbnail')
    await expect(page.locator('.tk-note')).toContainText(/never generates a substitute/i)
    expect(await page.evaluate(() => window.memejpgExtractThumbnail!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'extract-thumbnail',
        readOnly: true,
        input: { formats: ['JPEG'], maxFiles: 1, maxFileBytes: 33_554_432, maxThumbnailBytes: 1_048_576 },
        output: { formats: ['image/jpeg', 'application/json'] },
      },
    })

    // Real JPEG thumbnail generated by the browser, embedded byte-for-byte in EXIF IFD1.
    const thumbnail = await canvasJpeg(page, 8, 6, '#ff0000')
    await page.getByTestId('thumb-file-input').setInputFiles({
      name: 'embedded.jpg',
      mimeType: 'image/jpeg',
      buffer: outerJpeg(thumbnail),
    })
    await expect(page.getByTestId('thumb-file-count')).toContainText('1')
    await page.getByTestId('thumb-process').click()
    await expect(page.getByTestId('thumb-result')).toContainText('embedded-thumbnail.jpg · 8 × 6')
    const preview = page.getByTestId('thumb-preview')
    await expect(preview).toBeVisible()
    await expect.poll(async () => preview.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0))).toBe(8)
    const extracted = await downloadBytes(page, 'thumb-download', /^embedded-thumbnail\.jpg$/)
    expect(extracted.bytes.equals(thumbnail)).toBe(true)

    // A JPEG without EXIF never gets a fabricated thumbnail: it writes an explicit JSON report.
    await page.getByTestId('thumb-file-input').setInputFiles({ name: 'plain.jpg', mimeType: 'image/jpeg', buffer: plainJpeg() })
    await page.getByTestId('thumb-process').click()
    await expect(page.getByTestId('thumb-empty')).toBeVisible()
    await expect(page.getByTestId('thumb-reason')).toHaveText('no-exif')
    await expect(page.getByTestId('thumb-preview')).toHaveCount(0)
    const noThumb = await downloadBytes(page, 'thumb-download', /^plain-thumbnail-report\.json$/)
    expect(JSON.parse(noThumb.bytes.toString('utf8'))).toMatchObject({
      tool: 'extract-thumbnail',
      inputFormat: 'jpeg',
      found: false,
      reason: 'no-exif',
      warnings: ['no-exif'],
    })

    // EXIF exists but IFD1 is absent.
    await page.getByTestId('thumb-file-input').setInputFiles({
      name: 'no-ifd1.jpg',
      mimeType: 'image/jpeg',
      buffer: outerJpeg(thumbnail, { withIfd1: false }),
    })
    await page.getByTestId('thumb-process').click()
    await expect(page.getByTestId('thumb-reason')).toHaveText('no-thumbnail')

    // Declared thumbnail length exceeds available bytes: honest truncation report with offsets.
    await page.getByTestId('thumb-file-input').setInputFiles({
      name: 'cut.jpg',
      mimeType: 'image/jpeg',
      buffer: outerJpeg(thumbnail, { declaredLength: thumbnail.length + 12 }),
    })
    await page.getByTestId('thumb-process').click()
    await expect(page.getByTestId('thumb-reason')).toHaveText('truncated-thumbnail')
    const cutReport = await downloadBytes(page, 'thumb-download', /^cut-thumbnail-report\.json$/)
    expect(JSON.parse(cutReport.bytes.toString('utf8'))).toMatchObject({
      found: false,
      reason: 'truncated-thumbnail',
      declaredLength: thumbnail.length + 12,
      availableLength: thumbnail.length,
      offset: 56,
    })

    // Corrupt JPEG container: explicit failure with THUMB-1003 through the page API.
    await page.getByTestId('thumb-file-input').setInputFiles({
      name: 'broken.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x50, 0x45, 0x78]),
    })
    const started = await page.evaluate(() => window.memejpgExtractThumbnail!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await waitForJob(page, 'memejpgExtractThumbnail', started.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgExtractThumbnail!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'THUMB-1003' } },
    })
    await expect(page.getByTestId('thumb-error')).toBeVisible()
  })

  test('histogram viewer computes exact RGB/luma statistics, clipping warnings and JSON export', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/histogram-view?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgHistogramView')
    await expect(page.locator('.toolkit-head h1')).toContainText('Histogram & Exposure Viewer')
    await expect(page.locator('.tk-note')).toContainText(/Rec\.709/)
    expect(await page.evaluate(() => window.memejpgHistogramView!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'histogram-view',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1 },
        output: { formats: ['application/json'] },
        channels: ['red', 'green', 'blue', 'luminance'],
        maxSamples: 1_000_000,
        clipThresholds: { high: 250, low: 5 },
      },
    })

    // Synthetic 2x2 image: R, G, B, white.
    const synthetic = await canvasPngPixels(page, 2, 2, [
      [255, 0, 0, 255],
      [0, 255, 0, 255],
      [0, 0, 255, 255],
      [255, 255, 255, 255],
    ])
    await page.getByTestId('hist-file-input').setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: synthetic })
    await expect(page.getByTestId('hist-file-count')).toContainText('1')
    await expect(page.getByTestId('hist-source')).toBeVisible()
    await page.getByTestId('hist-process').click()
    await expect(page.getByTestId('hist-result')).toContainText('synthetic-histogram.json · 2 × 2')
    await expect(page.getByTestId('hist-stats')).toContainText('Mean luminance 127.25')
    await expect(page.getByTestId('hist-stats')).toContainText('Clipped highlights 100.0%')
    await expect(page.getByTestId('hist-overexposed')).toBeVisible()
    await expect(page.getByTestId('hist-underexposed')).toHaveCount(0)
    for (const channel of ['red', 'green', 'blue', 'luminance']) {
      const chart = page.getByTestId(`hist-chart-${channel}`)
      await expect(chart).toBeVisible()
      await expect(chart.locator('polyline')).toHaveAttribute('points', /\d+,\d+/)
    }
    const report = JSON.parse((await downloadBytes(page, 'hist-download', /^synthetic-histogram\.json$/)).bytes.toString('utf8'))
    expect(report).toMatchObject({
      tool: 'histogram-view',
      width: 2,
      height: 2,
      totalPixels: 4,
      includedPixels: 4,
      sampled: false,
      meanLuma: 127.25,
      clippedHighlights: 4,
      clippedShadows: 0,
    })
    expect(report.histograms.red).toHaveLength(256)
    expect(report.histograms.red[255]).toBe(2) // red + white
    expect(report.histograms.red[0]).toBe(2) // green + blue
    expect(report.histograms.green[255]).toBe(2)
    expect(report.histograms.green[0]).toBe(2)
    expect(report.histograms.blue[255]).toBe(2)
    expect(report.histograms.blue[0]).toBe(2)
    expect(report.histograms.luminance[54]).toBe(1) // red
    expect(report.histograms.luminance[182]).toBe(1) // green
    expect(report.histograms.luminance[18]).toBe(1) // blue
    expect(report.histograms.luminance[255]).toBe(1) // white

    // Transparent pixels are skipped; an opaque black pixel triggers the shadow warning.
    const dim = await canvasPngPixels(page, 2, 1, [
      [255, 0, 0, 0],
      [0, 0, 0, 255],
    ])
    await page.getByTestId('hist-file-input').setInputFiles({ name: 'dim.png', mimeType: 'image/png', buffer: dim })
    await page.getByTestId('hist-process').click()
    await expect(page.getByTestId('hist-result')).toContainText('dim-histogram.json · 2 × 1')
    await expect(page.getByTestId('hist-stats')).toContainText('Mean luminance 0')
    await expect(page.getByTestId('hist-stats')).toContainText('Clipped shadows 100.0%')
    await expect(page.getByTestId('hist-underexposed')).toBeVisible()
    await expect(page.getByTestId('hist-overexposed')).toHaveCount(0)
    const dimReport = JSON.parse((await downloadBytes(page, 'hist-download', /^dim-histogram\.json$/)).bytes.toString('utf8'))
    expect(dimReport).toMatchObject({
      width: 2,
      height: 1,
      totalPixels: 2,
      includedPixels: 1,
      meanLuma: 0,
      clippedHighlights: 0,
      clippedShadows: 1,
    })
    expect(dimReport.histograms.red[0]).toBe(1)
    expect(dimReport.histograms.red.reduce((sum: number, count: number) => sum + count, 0)).toBe(1)
  })

  test('batch watermark applies text/image stamps with opacity, rotation and tiling and exports sanitized PNG/ZIP', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/tools/watermark?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgWatermark')
    await expect(page.locator('.toolkit-head h1')).toContainText('Batch Watermark')
    await expect(page.locator('.tk-note')).toContainText(/PNG/)
    expect(await page.evaluate(() => window.memejpgWatermark!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'watermark',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 20 },
        output: { formats: ['image/png', 'application/zip'] },
        positions: ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'],
        maxTextLength: 200,
        maxWatermarkImageBytes: 16_777_216,
      },
    })

    // Hostile config is clamped with warnings instead of being trusted.
    const clamped = await page.evaluate(() =>
      window.memejpgWatermark!.v1.configure({
        type: 'video',
        text: 'A'.repeat(260),
        fontSize: 999,
        color: 'not-a-color',
        opacity: -20,
        rotation: 999,
        position: 'diagonal',
        tile: 'yes',
        scale: 1,
      }),
    )
    expect(clamped).toMatchObject({
      ok: true,
      value: {
        config: {
          type: 'text',
          fontSize: 200,
          color: '#ffffff',
          opacity: 0,
          rotation: 180,
          position: 'bottom-right',
          tile: false,
          scale: 5,
        },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'type' }),
          expect.objectContaining({ field: 'text' }),
          expect.objectContaining({ field: 'fontSize' }),
          expect.objectContaining({ field: 'color' }),
          expect.objectContaining({ field: 'opacity' }),
          expect.objectContaining({ field: 'rotation' }),
          expect.objectContaining({ field: 'position' }),
          expect.objectContaining({ field: 'tile' }),
          expect.objectContaining({ field: 'scale' }),
        ]),
      },
    })
    expect(await page.evaluate(() => window.memejpgWatermark!.v1.getConfig())).toMatchObject({
      ok: true,
      value: { text: 'A'.repeat(200), fontSize: 200, opacity: 0, rotation: 180, scale: 5 },
    })

    await page.goto('/tools/watermark?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgWatermark')
    const red = await canvasPng(page, 64, 48, '#ff0000')
    const blue = await canvasPng(page, 40, 30, '#0000ff')
    const whiteLogo = await canvasPng(page, 8, 8, '#ffffff')
    await page.getByTestId('watermark-file-input').setInputFiles([
      { name: 'first.png', mimeType: 'image/png', buffer: red },
      { name: 'second.png', mimeType: 'image/png', buffer: blue },
    ])
    await expect(page.getByTestId('watermark-file-count')).toContainText('2')

    // Image watermark at 50% opacity, centred: blend is visible in the actual PNG export.
    await page.getByTestId('watermark-type-image').click()
    await page.getByTestId('watermark-logo-input').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: whiteLogo })
    await expect(page.getByTestId('watermark-logo-name')).toContainText('logo.png')
    await setRange(page, 'watermark-scale', 25)
    await setRange(page, 'watermark-opacity', 50)
    await setRange(page, 'watermark-rotation', 0)
    await page.getByTestId('watermark-position').selectOption('center')
    await page.getByTestId('watermark-process').click()
    await expect(page.getByTestId('watermark-result-0')).toContainText('first-watermarked.png')
    await expect(page.getByTestId('watermark-result-1')).toContainText('second-watermarked.png')
    const blended = await downloadBytes(page, 'watermark-download-0', /^first-watermarked\.png$/)
    expect(blended.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(await samplePngPixel(page, blended.bytes, 1, 1)).toEqual([255, 0, 0, 255])
    const blend = await samplePngPixel(page, blended.bytes, 32, 24)
    expect(blend[0]).toBe(255)
    expect(blend[1]).toBeGreaterThanOrEqual(120)
    expect(blend[1]).toBeLessThanOrEqual(136)
    expect(blend[2]).toBeGreaterThanOrEqual(120)
    expect(blend[2]).toBeLessThanOrEqual(136)
    expect(blend[3]).toBe(255)
    expect(blended.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(blended.bytes.includes(Buffer.from('eXIf'))).toBe(false)

    const zip = await downloadBytes(page, 'watermark-download-zip', /^memejpg-watermark-\d{8}\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual(['first-watermarked.png', 'second-watermarked.png'])

    // Rotation changes which pixels are covered (same centre, 100% opacity).
    const processApi = async (patch: Record<string, unknown>) => {
      await page.evaluate((config) => window.memejpgWatermark!.v1.configure(config), patch)
      const started = await page.evaluate(() => window.memejpgWatermark!.v1.process())
      expect(started.ok).toBe(true)
      if (!started.ok) return null
      return waitForJob(page, 'memejpgWatermark', started.value.jobId)
    }
    await processApi({ type: 'image', scale: 25, opacity: 100, rotation: 0, position: 'center', tile: false })
    const upright = await downloadBytes(page, 'watermark-download-0', /^first-watermarked\.png$/)
    expect(await samplePngPixel(page, upright.bytes, 32, 24)).toEqual([255, 255, 255, 255])
    expect(await samplePngPixel(page, upright.bytes, 39, 31)).toEqual([255, 255, 255, 255])

    const rotatedJob = await processApi({ type: 'image', scale: 25, opacity: 100, rotation: 45, position: 'center', tile: false })
    expect(rotatedJob?.results?.[0]).toMatchObject({ placements: 1, rotation: 45 })
    const rotated = await downloadBytes(page, 'watermark-download-0', /^first-watermarked\.png$/)
    expect(await samplePngPixel(page, rotated.bytes, 32, 24)).toEqual([255, 255, 255, 255])
    expect(await samplePngPixel(page, rotated.bytes, 39, 31)).toEqual([255, 0, 0, 255])

    // Tiling repeats the stamp across the canvas and reports the real placement count.
    const tiledJob = await processApi({ type: 'image', scale: 25, opacity: 100, rotation: 0, position: 'center', tile: true })
    expect(tiledJob?.results?.[0]).toMatchObject({ placements: 6, tile: true })
    const tiled = await downloadBytes(page, 'watermark-download-0', /^first-watermarked\.png$/)
    expect(await samplePngPixel(page, tiled.bytes, 32, 8)).toEqual([255, 255, 255, 255])
    expect(await samplePngPixel(page, tiled.bytes, 20, 20)).toEqual([255, 0, 0, 255])

    // Image watermark without a logo fails explicitly with WATERMARK-1008.
    await page.goto('/tools/watermark?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgWatermark')
    await page.getByTestId('watermark-file-input').setInputFiles({ name: 'solo.png', mimeType: 'image/png', buffer: red })
    await page.evaluate(() => window.memejpgWatermark!.v1.configure({ type: 'image' }))
    const noLogo = await page.evaluate(() => window.memejpgWatermark!.v1.process())
    expect(noLogo.ok).toBe(true)
    if (!noLogo.ok) return
    await waitForJob(page, 'memejpgWatermark', noLogo.value.jobId, 'failed')
    await expect(page.getByTestId('watermark-error')).toBeVisible()
    expect(await page.evaluate(() => window.memejpgWatermark!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'WATERMARK-1008' } },
    })

    // Text watermark through the visible UI controls.
    await page.goto('/tools/watermark?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgWatermark')
    await page.getByTestId('watermark-file-input').setInputFiles({ name: 'solo.png', mimeType: 'image/png', buffer: red })
    await page.getByTestId('watermark-text').fill('W')
    await setRange(page, 'watermark-font-size', 120)
    await setRange(page, 'watermark-opacity', 100)
    await setRange(page, 'watermark-rotation', 0)
    await page.getByTestId('watermark-position').selectOption('center')
    await page.getByTestId('watermark-process').click()
    await expect(page.getByTestId('watermark-result-0')).toContainText('solo-watermarked.png')
    await expect(page.getByTestId('watermark-preview')).toBeVisible()
    const textOut = await downloadBytes(page, 'watermark-download-0', /^solo-watermarked\.png$/)
    expect(await countBrightPngPixels(page, textOut.bytes, 200)).toBeGreaterThan(20)
    expect(await samplePngPixel(page, textOut.bytes, 0, 0)).toEqual([255, 0, 0, 255])

    // Whitespace-only text is rejected with WATERMARK-1008.
    await page.evaluate(() => window.memejpgWatermark!.v1.configure({ text: '   ' }))
    const emptyText = await page.evaluate(() => window.memejpgWatermark!.v1.process())
    expect(emptyText.ok).toBe(true)
    if (!emptyText.ok) return
    await waitForJob(page, 'memejpgWatermark', emptyText.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgWatermark!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'WATERMARK-1008' } },
    })
  })

  test('histogram preview creates on accept and revokes on replace, reject, clear and unmount', async ({ page }) => {
    test.setTimeout(120_000)
    await page.addInitScript(() => {
      const audit = { created: [] as string[], revoked: [] as string[] }
      const create = URL.createObjectURL.bind(URL)
      const revoke = URL.revokeObjectURL.bind(URL)
      URL.createObjectURL = (blob: Blob) => {
        const url = create(blob)
        audit.created.push(url)
        return url
      }
      URL.revokeObjectURL = (url: string) => {
        audit.revoked.push(url)
        revoke(url)
      }
      ;(window as unknown as { __urlAudit: typeof audit }).__urlAudit = audit
    })
    const audit = () =>
      page.evaluate(() => (window as unknown as { __urlAudit: { created: string[]; revoked: string[] } }).__urlAudit)
    await page.goto('/tools/histogram-view?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgHistogramView')
    const input = page.getByTestId('hist-file-input')
    const source = page.getByTestId('hist-source')
    const first = await canvasPng(page, 4, 4, '#ff0000')
    const second = await canvasPng(page, 4, 4, '#0000ff')

    await input.setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: first })
    await expect(source).toBeVisible()
    const firstUrl = await source.getAttribute('src')
    expect(firstUrl).toMatch(/^blob:/)
    expect(await audit()).toMatchObject({ created: [firstUrl], revoked: [] })

    await input.setInputFiles({ name: 'second.png', mimeType: 'image/png', buffer: second })
    await expect(source).toBeVisible()
    await expect.poll(async () => source.getAttribute('src')).not.toBe(firstUrl)
    const secondUrl = await source.getAttribute('src')
    expect((await audit()).revoked).toContain(firstUrl)

    await input.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') })
    await expect(source).toHaveCount(0)
    await expect(page.getByTestId('hist-file-count')).toHaveCount(0)
    await expect(page.locator('.tk-error')).toBeVisible()
    let current = await audit()
    expect(current.created).toHaveLength(2)
    expect(current.revoked).toContain(secondUrl)

    await input.setInputFiles({ name: 'third.png', mimeType: 'image/png', buffer: first })
    await expect(source).toBeVisible()
    const thirdUrl = await source.getAttribute('src')
    expect(thirdUrl).not.toBe(firstUrl)
    expect(thirdUrl).not.toBe(secondUrl)
    await page.getByTestId('hist-clear-files').click()
    await expect(source).toHaveCount(0)
    await expect.poll(async () => (await audit()).revoked).toContain(thirdUrl)

    await input.setInputFiles({ name: 'fourth.png', mimeType: 'image/png', buffer: second })
    await expect(source).toBeVisible()
    const fourthUrl = await source.getAttribute('src')
    await page.locator('header.v-app-bar a[href="/"]').first().click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect.poll(async () => (await audit()).revoked).toContain(fourthUrl)
    current = await audit()
    expect(current.created).toEqual([firstUrl, secondUrl, thirdUrl, fourthUrl])
    expect(current.revoked).toEqual(expect.arrayContaining([firstUrl, secondUrl, thirdUrl, fourthUrl]))
  })

  test('B5 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['extract-thumbnail', 'Extract EXIF Thumbnail', 'memejpgExtractThumbnail', 'thumb', 'THUMB'],
      ['histogram-view', 'Histogram & Exposure Viewer', 'memejpgHistogramView', 'hist', 'HIST'],
      ['watermark', 'Batch Watermark', 'memejpgWatermark', 'watermark', 'WATERMARK'],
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
          const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown } }>)[name].v1
          return { configure: api.configure('bad'), job: api.getJob({}) }
        }, namespace),
      ).toMatchObject({
        configure: { ok: false, error: { code: `${codePrefix}-1001` } },
        job: { ok: false, error: { code: `${codePrefix}-1001` } },
      })
      expect(
        await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace),
      ).toMatchObject({ ok: false, error: { code: `${codePrefix}-1006` } })
      await page.getByTestId(`${prefix}-automation-open`).click()
      await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const title of ['Extract EXIF Thumbnail', 'Histogram & Exposure Viewer', 'Batch Watermark']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['extract-thumbnail', 'histogram-view', 'watermark']) {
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

  test('B5 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['extract-thumbnail', 'memejpgExtractThumbnail'],
      ['histogram-view', 'memejpgHistogramView'],
      ['watermark', 'memejpgWatermark'],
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
    await page.goto('/tools/extract-thumbnail?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('提取 EXIF 缩略图')
    await expect(page.locator('.tk-note')).toContainText('绝不从全图生成替代缩略图')
    await page.goto('/tools/histogram-view?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('直方图与曝光检查')
    await expect(page.locator('.tk-note')).toContainText('Rec.709')
    await page.goto('/tools/watermark?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('批量加水印')
    await expect(page.locator('.tk-note')).toContainText('扁平 PNG')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
