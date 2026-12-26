import { readFileSync } from 'node:fs'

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
    .poll(
      async () => {
        const job = await readJob(page, apiName, jobId)
        return job?.status ?? 'missing'
      },
      { timeout: 30_000 },
    )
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

async function sampleImagePixel(page: Page, bytes: Buffer, mime: string, x: number, y: number): Promise<number[]> {
  return page.evaluate(
    async ({ base64, mime, x, y }: { base64: string; mime: string; x: number; y: number }) => {
      const raw = atob(base64)
      const data = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) data[index] = raw.charCodeAt(index)
      const bitmap = await createImageBitmap(new Blob([data], { type: mime }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const pixel = ctx.getImageData(x, y, 1, 1).data
      bitmap.close()
      return Array.from(pixel)
    },
    { base64: bytes.toString('base64'), mime, x, y },
  )
}

async function decodePixels(page: Page, bytes: Buffer, mime = 'image/png'): Promise<{ width: number; height: number; pixels: number[][] }> {
  return page.evaluate(
    async ({ base64, mime }: { base64: string; mime: string }) => {
      const raw = atob(base64)
      const data = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) data[index] = raw.charCodeAt(index)
      const blob = new File([data], 'decode.png', { type: mime })
      let bitmap: ImageBitmap
      try {
        bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      } catch {
        bitmap = await createImageBitmap(blob)
      }
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(bitmap, 0, 0)
      const image = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
      bitmap.close()
      const pixels: number[][] = []
      for (let index = 0; index < image.width * image.height; index += 1) {
        pixels.push(Array.from(image.data.slice(index * 4, index * 4 + 4)))
      }
      return { width: image.width, height: image.height, pixels }
    },
    { base64: bytes.toString('base64'), mime },
  )
}

function blendExpected(source: number[][], background: number[]): number[][] {
  return source.map((pixel) => {
    const alpha = pixel[3]
    if (alpha === 255) return [pixel[0], pixel[1], pixel[2], 255]
    if (alpha === 0) return [background[0], background[1], background[2], 255]
    return [
      Math.round((pixel[0] * alpha + background[0] * (255 - alpha)) / 255),
      Math.round((pixel[1] * alpha + background[1] * (255 - alpha)) / 255),
      Math.round((pixel[2] * alpha + background[2] * (255 - alpha)) / 255),
      255,
    ]
  })
}

async function compareNearest(page: Page, png: Buffer, factor: number, expected: number[][], tolerance = 4): Promise<number> {
  return page.evaluate(
    async ({ base64, factor, expected, tolerance }: { base64: string; factor: number; expected: number[][]; tolerance: number }) => {
      const raw = atob(base64)
      const bytes = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const image = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
      bitmap.close()
      let mismatches = 0
      for (let y = 0; y < image.height; y += 1) {
        for (let x = 0; x < image.width; x += 1) {
          const src = expected[Math.floor(y / factor) * 2 + Math.floor(x / factor)]
          const at = (y * image.width + x) * 4
          for (let c = 0; c < 4; c += 1) {
            const diff = Math.abs(image.data[at + c] - src[c])
            if (c === 3 ? diff !== 0 : diff > tolerance) mismatches += 1
          }
        }
      }
      return mismatches
    },
    { base64: png.toString('base64'), factor, expected, tolerance },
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

function expectPixelClose(actual: number[], expected: number[], tolerance = 4): void {
  expect(actual[3]).toBe(expected[3])
  for (let channel = 0; channel < 3; channel += 1) {
    expect(Math.abs(actual[channel] - expected[channel]), `channel ${channel}: ${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance)
  }
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

test.describe('B8 image toolkit', () => {
  test('magic-byte detector reads only a short header, flags mismatches, reports unknown conservatively and never previews', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/magic-format-detect?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgMagicFormatDetect')
    await expect(page.locator('.toolkit-head h1')).toContainText('Magic-Byte Detector')
    await expect(page.locator('.tk-note')).toContainText(/Header-only/i)
    await expect(page.locator('.tk-note')).toContainText(/integrity or safety/i)
    expect(await page.evaluate(() => window.memejpgMagicFormatDetect!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'magic-format-detect',
        readOnly: true,
        input: { formats: ['any'], maxFiles: 1, maxFileBytes: 67_108_864, headerBytes: 4096 },
        output: { formats: ['application/json'] },
        headerOnly: true,
        executesFiles: false,
        previewsFiles: false,
      },
    })
    expect(await page.evaluate(() => window.memejpgMagicFormatDetect!.v1.configure('bad'))).toMatchObject({
      ok: false,
      error: { code: 'MAGIC-1001' },
    })
    expect(await page.evaluate(() => window.memejpgMagicFormatDetect!.v1.configure({}))).toMatchObject({
      ok: true,
      value: { config: {}, warnings: [] },
    })

    // PNG bytes declared as JPEG: detected PNG, extension matches, MIME mismatch.
    const pngHead = Buffer.concat([PNG_SIGNATURE, Buffer.alloc(24, 0)])
    await page.getByTestId('magic-file-input').setInputFiles({ name: 'mystery.png', mimeType: 'image/jpeg', buffer: pngHead })
    await page.getByTestId('magic-process').click()
    await expect(page.getByTestId('magic-result')).toContainText('mystery-signature.json')
    await expect(page.getByTestId('magic-detected')).toContainText('PNG · image/png')
    await expect(page.getByTestId('magic-detected')).toContainText('png · image/jpeg')
    await expect(page.getByTestId('magic-detected')).toContainText('32 B')
    await expect(page.getByTestId('magic-mismatch')).toBeVisible()
    await expect(page.getByTestId('magic-warnings')).toContainText('mime-mismatch')
    await expect(page.getByTestId('magic-preview')).toHaveCount(0)
    const report = await downloadBytes(page, 'magic-download', /^mystery-signature\.json$/)
    const parsed = JSON.parse(report.bytes.toString('utf8')) as Record<string, unknown>
    expect(parsed).toMatchObject({
      tool: 'magic-format-detect',
      headerOnly: true,
      executed: false,
      previewed: false,
      integrityGuaranteed: false,
      securityGuaranteed: false,
      headerBytesRead: 32,
      headerLimitBytes: 4096,
      detected: { format: 'png', mime: 'image/png', extensions: ['png'] },
      matches: { extension: true, mime: false },
      warnings: ['mime-mismatch'],
    })
    expect(String(parsed.disclaimer)).toMatch(/do not prove/i)

    // Unknown bytes stay unknown; no mismatch is invented.
    await page.getByTestId('magic-clear-files').click()
    await page.getByTestId('magic-file-input').setInputFiles({ name: 'mystery.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]) })
    await page.getByTestId('magic-process').click()
    await expect(page.getByTestId('magic-detected')).toContainText('Unknown')
    await expect(page.getByTestId('magic-warnings')).toContainText('unknown-signature')
    await expect(page.getByTestId('magic-mismatch')).toHaveCount(0)
    const unknownReport = JSON.parse((await downloadBytes(page, 'magic-download', /^mystery-signature\.json$/)).bytes.toString('utf8')) as Record<string, unknown>
    expect(unknownReport).toMatchObject({ detected: null, matches: { extension: null, mime: null }, warnings: ['unknown-signature'] })

    // A two-byte header is reported as too short and unknown, never guessed.
    await page.getByTestId('magic-clear-files').click()
    await page.getByTestId('magic-file-input').setInputFiles({ name: 'tiny.bin', mimeType: '', buffer: Buffer.from([1, 2]) })
    await page.getByTestId('magic-process').click()
    await expect(page.getByTestId('magic-warnings')).toContainText('header-too-short')
    await expect(page.getByTestId('magic-warnings')).toContainText('unknown-signature')
    const tinyReport = JSON.parse((await downloadBytes(page, 'magic-download', /^tiny-signature\.json$/)).bytes.toString('utf8')) as Record<string, unknown>
    expect(tinyReport).toMatchObject({ headerBytesRead: 2, detected: null, warnings: ['header-too-short', 'unknown-signature'] })

    // Extension mismatch is flagged too.
    await page.getByTestId('magic-clear-files').click()
    await page.getByTestId('magic-file-input').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: pngHead })
    await page.getByTestId('magic-process').click()
    await expect(page.getByTestId('magic-warnings')).toContainText('extension-mismatch')
    await expect(page.getByTestId('magic-warnings')).toContainText('mime-mismatch')
  })

  test('flatten composites transparent pixels onto a chosen solid colour and exports truly opaque PNG/JPEG', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/flatten-background?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgFlattenBackground')
    await expect(page.locator('.toolkit-head h1')).toContainText('Flatten Background')
    await expect(page.locator('.tk-note')).toContainText(/PNG\/JPEG/)
    await expect(page.locator('.tk-note')).toContainText(/64 MB/)
    expect(await page.evaluate(() => window.memejpgFlattenBackground!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'flatten-background',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png', 'image/jpeg'], maxPixels: 16_777_216, maxEdge: 8192 },
        formats: ['png', 'jpeg'],
      },
    })
    expect(await page.evaluate(() => window.memejpgFlattenBackground!.v1.configure({ background: '#ABC', format: 'webp' }))).toMatchObject({
      ok: true,
      value: {
        config: { background: '#ffffff', format: 'png' },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'background' }),
          expect.objectContaining({ field: 'format' }),
        ]),
      },
    })
    expect(await page.evaluate(() => window.memejpgFlattenBackground!.v1.configure({ background: '#112233', format: 'jpeg' }))).toMatchObject({
      ok: true,
      value: { config: { background: '#112233', format: 'jpeg' }, warnings: [] },
    })
    await page.evaluate(() => window.memejpgFlattenBackground!.v1.configure({ background: '#ffffff', format: 'png' }))

    const source = await canvasPngPixels(page, 4, 1, [
      [200, 100, 50, 255],
      [10, 20, 30, 0],
      [200, 100, 50, 128],
      [0, 0, 0, 64],
    ])
    await page.getByTestId('flatten-file-input').setInputFiles({ name: 'transparent.png', mimeType: 'image/png', buffer: source })
    await page.getByTestId('flatten-process').click()
    await expect(page.getByTestId('flatten-result')).toContainText('transparent-flattened.png')
    await expect(page.getByTestId('flatten-summary')).toContainText('2 mixed · 1 clear · alpha 255')
    await expect(page.getByTestId('flatten-preview')).toBeVisible()
    const decodedSource = await decodePixels(page, source)
    const whiteExpected = blendExpected(decodedSource.pixels, [255, 255, 255])
    const white = await downloadBytes(page, 'flatten-download', /^transparent-flattened\.png$/)
    expect(white.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(white.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(white.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    for (let index = 0; index < 4; index += 1) {
      expect(await sampleImagePixel(page, white.bytes, 'image/png', index, 0)).toEqual(whiteExpected[index])
    }
    expect(whiteExpected[0]).toEqual([200, 100, 50, 255])
    expect(whiteExpected[1]).toEqual([255, 255, 255, 255])

    // Chosen black background via the versioned API.
    await page.evaluate(() => window.memejpgFlattenBackground!.v1.configure({ background: '#000000', format: 'png' }))
    const blackStart = await page.evaluate(() => window.memejpgFlattenBackground!.v1.process())
    expect(blackStart.ok).toBe(true)
    if (!blackStart.ok) return
    const blackJob = await waitForJob(page, 'memejpgFlattenBackground', blackStart.value.jobId)
    expect(blackJob?.results?.[0]).toMatchObject({
      name: 'transparent-flattened.png',
      background: '#000000',
      format: 'png',
      width: 4,
      height: 1,
      blendedPixels: 2,
      transparentPixels: 1,
      opaquePixels: 1,
      totalPixels: 4,
    })
    const blackExpected = blendExpected(decodedSource.pixels, [0, 0, 0])
    const black = await downloadBytes(page, 'flatten-download', /^transparent-flattened\.png$/)
    for (let index = 0; index < 4; index += 1) {
      expect(await sampleImagePixel(page, black.bytes, 'image/png', index, 0)).toEqual(blackExpected[index])
    }
    expect(blackExpected[1]).toEqual([0, 0, 0, 255])

    // JPEG output is opaque and has the JPEG signature.
    await page.evaluate(() => window.memejpgFlattenBackground!.v1.configure({ background: '#ffffff', format: 'jpeg' }))
    const jpegStart = await page.evaluate(() => window.memejpgFlattenBackground!.v1.process())
    expect(jpegStart.ok).toBe(true)
    if (!jpegStart.ok) return
    const jpegJob = await waitForJob(page, 'memejpgFlattenBackground', jpegStart.value.jobId)
    expect(jpegJob?.results?.[0]).toMatchObject({ name: 'transparent-flattened.jpg', mime: 'image/jpeg', format: 'jpeg' })
    const jpeg = await downloadBytes(page, 'flatten-download', /^transparent-flattened\.jpg$/)
    expect(jpeg.bytes.subarray(0, 3).toString('hex')).toBe('ffd8ff')
    const jpegClear = await sampleImagePixel(page, jpeg.bytes, 'image/jpeg', 1, 0)
    expect(jpegClear[3]).toBe(255)
    expect(jpegClear.slice(0, 3).every((value) => value >= 200)).toBe(true)

    // Cancel leaves the job cancelled with no failures (same-tick cancel avoids roundtrip races).
    await page.getByTestId('flatten-clear-files').click()
    const cancelPng = await canvasPng(page, 2000, 2000, '#654321')
    await page.getByTestId('flatten-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: cancelPng })
    const cancelRun = await page.evaluate(async () => {
      const api = window.memejpgFlattenBackground!.v1
      const started = await api.process()
      if (!started.ok) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelRun.started.ok).toBe(true)
    if (!cancelRun.started.ok) return
    expect(cancelRun.cancelled).toEqual({ ok: true, value: { cancelled: true } })
    const cancelledJob = await waitForJob(page, 'memejpgFlattenBackground', cancelRun.started.value.jobId, 'cancelled')
    expect(cancelledJob?.failures ?? []).toEqual([])

    // Corrupt image fails explicitly with FLATTEN-1002.
    await page.getByTestId('flatten-clear-files').click()
    await page.getByTestId('flatten-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgFlattenBackground!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgFlattenBackground', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgFlattenBackground!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'FLATTEN-1002' } },
    })
    await expect(page.getByTestId('flatten-error')).toBeVisible()
  })

  test('pixel nearest upscales by an explicit integer factor with exact block copies, alpha preserved and output limits', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/pixel-nearest?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgPixelNearest')
    await expect(page.locator('.toolkit-head h1')).toContainText('Pixel Nearest Upscaler')
    await expect(page.locator('.tk-note')).toContainText(/Nearest-neighbor/i)
    await expect(page.locator('.tk-note')).toContainText(/64 MB/)
    expect(await page.evaluate(() => window.memejpgPixelNearest!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'pixel-nearest',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        minFactor: 2,
        maxFactor: 16,
        maxOutputEdge: 8192,
        maxOutputPixels: 16_777_216,
        integerFactor: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgPixelNearest!.v1.configure({ factor: 99 }))).toMatchObject({
      ok: true,
      value: { config: { factor: 16 }, warnings: expect.arrayContaining([expect.objectContaining({ field: 'factor' })]) },
    })
    expect(await page.evaluate(() => window.memejpgPixelNearest!.v1.configure({ factor: 1 }))).toMatchObject({
      ok: true,
      value: { config: { factor: 2 }, warnings: expect.arrayContaining([expect.objectContaining({ field: 'factor' })]) },
    })
    expect(await page.evaluate(() => window.memejpgPixelNearest!.v1.configure({ factor: 'x' }))).toMatchObject({
      ok: true,
      value: { config: { factor: 2 }, warnings: [{ field: 'factor', reason: 'expected-number' }] },
    })
    await page.evaluate(() => window.memejpgPixelNearest!.v1.configure({ factor: 4 }))

    const source = await canvasPngPixels(page, 2, 2, [
      [200, 100, 50, 255],
      [10, 20, 30, 128],
      [0, 0, 0, 0],
      [255, 255, 255, 64],
    ])
    const expected = (await decodePixels(page, source)).pixels
    await page.getByTestId('pixel-file-input').setInputFiles({ name: 'sprite.png', mimeType: 'image/png', buffer: source })
    await setRange(page, 'pixel-factor', 3)
    expect(await page.evaluate(() => window.memejpgPixelNearest!.v1.getConfig())).toMatchObject({ ok: true, value: { factor: 3 } })
    await page.getByTestId('pixel-process').click()
    await expect(page.getByTestId('pixel-result')).toContainText('sprite-x3.png')
    await expect(page.getByTestId('pixel-summary')).toContainText('×3: 2×2 -> 6×6 · alpha kept')
    await expect(page.getByTestId('pixel-preview')).toBeVisible()
    const png = await downloadBytes(page, 'pixel-download', /^sprite-x3\.png$/)
    expect(png.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(png.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(png.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    expect(await compareNearest(page, png.bytes, 3, expected)).toBe(0)
    expectPixelClose(await sampleImagePixel(page, png.bytes, 'image/png', 0, 0), expected[0], 0)
    expectPixelClose(await sampleImagePixel(page, png.bytes, 'image/png', 3, 0), expected[1])
    expectPixelClose(await sampleImagePixel(page, png.bytes, 'image/png', 0, 3), expected[2])
    expectPixelClose(await sampleImagePixel(page, png.bytes, 'image/png', 3, 3), expected[3])
    expect(expected[0]).toEqual([200, 100, 50, 255])
    expect(expected[1][3]).toBe(128)
    expect(expected[2][3]).toBe(0)
    expect(expected[3][3]).toBe(64)

    // Factor 2 via the API exposes honest metadata.
    await page.evaluate(() => window.memejpgPixelNearest!.v1.configure({ factor: 2 }))
    const start = await page.evaluate(() => window.memejpgPixelNearest!.v1.process())
    expect(start.ok).toBe(true)
    if (!start.ok) return
    const job = await waitForJob(page, 'memejpgPixelNearest', start.value.jobId)
    expect(job?.results?.[0]).toMatchObject({
      name: 'sprite-x2.png',
      factor: 2,
      width: 4,
      height: 4,
      outputWidth: 4,
      outputHeight: 4,
      totalPixels: 16,
    })

    // Output edge limit: 513 × 16 = 8208 > 8192 -> PIXEL-1004.
    await page.getByTestId('pixel-clear-files').click()
    const large = await canvasPng(page, 513, 513, '#123456')
    await page.getByTestId('pixel-file-input').setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: large })
    await page.evaluate(() => window.memejpgPixelNearest!.v1.configure({ factor: 16 }))
    const limitStart = await page.evaluate(() => window.memejpgPixelNearest!.v1.process())
    expect(limitStart.ok).toBe(true)
    if (!limitStart.ok) return
    await waitForJob(page, 'memejpgPixelNearest', limitStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgPixelNearest!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'PIXEL-1004' } },
    })
    await expect(page.getByTestId('pixel-error')).toBeVisible()

    // Corrupt image fails explicitly with PIXEL-1002.
    await page.getByTestId('pixel-clear-files').click()
    await page.getByTestId('pixel-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgPixelNearest!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgPixelNearest', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgPixelNearest!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'PIXEL-1002' } },
    })
  })

  test('B8 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['magic-format-detect', 'Magic-Byte Detector', 'memejpgMagicFormatDetect', 'magic', 'MAGIC'],
      ['flatten-background', 'Flatten Background', 'memejpgFlattenBackground', 'flatten', 'FLATTEN'],
      ['pixel-nearest', 'Pixel Nearest Upscaler', 'memejpgPixelNearest', 'pixel', 'PIXEL'],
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
          const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown; cancel(x: unknown): unknown } }>)[name].v1
          return { configure: api.configure('bad'), job: api.getJob({}), cancel: api.cancel({ jobId: 'nope' }) }
        }, namespace),
      ).toMatchObject({
        configure: { ok: false, error: { code: `${codePrefix}-1001` } },
        job: { ok: false, error: { code: `${codePrefix}-1001` } },
        cancel: { ok: false, error: { code: `${codePrefix}-1001` } },
      })
      expect(
        await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace),
      ).toMatchObject({ ok: false, error: { code: `${codePrefix}-1006` } })
      await page.getByTestId(`${prefix}-automation-open`).click()
      await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const title of ['Magic-Byte Detector', 'Flatten Background', 'Pixel Nearest Upscaler']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['magic-format-detect', 'flatten-background', 'pixel-nearest']) {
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

  test('B8 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['magic-format-detect', 'memejpgMagicFormatDetect'],
      ['flatten-background', 'memejpgFlattenBackground'],
      ['pixel-nearest', 'memejpgPixelNearest'],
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
    await page.goto('/tools/magic-format-detect?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('文件签名识别')
    await expect(page.locator('.tk-note')).toContainText('仅读文件头')
    await page.goto('/tools/flatten-background?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('透明图合成背景')
    await expect(page.locator('.tk-note')).toContainText('PNG/JPEG')
    await page.goto('/tools/pixel-nearest?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('像素画最近邻放大')
    await expect(page.locator('.tk-note')).toContainText('最近邻放大')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
