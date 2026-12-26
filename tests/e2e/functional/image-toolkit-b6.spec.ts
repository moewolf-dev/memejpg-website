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

async function setRange(page: Page, testId: string, value: number): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = String(next)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

// ------------------------------------------------------------------ synthetic EXIF builders

function u16le(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff]
}
function u32le(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff]
}
function asciiZ(value: string): number[] {
  return [...Array.from(value).map((char) => char.charCodeAt(0)), 0]
}

function buildMetadataTiff(options: { make: string; date?: string; serial?: string; gps?: boolean }): Buffer {
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const setU32 = (at: number, value: number) => {
    bytes[at] = value & 0xff
    bytes[at + 1] = (value >>> 8) & 0xff
    bytes[at + 2] = (value >>> 16) & 0xff
    bytes[at + 3] = (value >>> 24) & 0xff
  }
  const pad = () => {
    if (bytes.length % 2) bytes.push(0)
  }
  const putAscii = (tag: number, value: string) => {
    bytes.push(...u16le(tag), ...u16le(2), ...u32le(value.length + 1))
    const patch = bytes.length
    bytes.push(...u32le(0))
    return patch
  }
  const hasGps = Boolean(options.gps)
  const hasSerial = options.serial !== undefined
  const date = options.date ?? '2026:12:26 10:00:00'
  bytes.push(...u16le(3 + (hasGps ? 1 : 0)))
  const makePatch = putAscii(0x010f, options.make)
  bytes.push(...u16le(0x0112), ...u16le(3), ...u32le(1), ...u16le(6), ...u16le(0))
  bytes.push(...u16le(0x8769), ...u16le(4), ...u32le(1))
  const exifPatch = bytes.length
  bytes.push(...u32le(0))
  let gpsPatch = -1
  if (hasGps) {
    bytes.push(...u16le(0x8825), ...u16le(4), ...u32le(1))
    gpsPatch = bytes.length
    bytes.push(...u32le(0))
  }
  bytes.push(...u32le(0))
  pad()
  setU32(makePatch, bytes.length)
  bytes.push(...asciiZ(options.make))
  pad()
  setU32(exifPatch, bytes.length)
  bytes.push(...u16le(hasSerial ? 2 : 1))
  const datePatch = putAscii(0x9003, date)
  const serialPatch = hasSerial ? putAscii(0xa431, options.serial!) : -1
  bytes.push(...u32le(0))
  pad()
  setU32(datePatch, bytes.length)
  bytes.push(...asciiZ(date))
  pad()
  if (serialPatch >= 0) {
    setU32(serialPatch, bytes.length)
    bytes.push(...asciiZ(options.serial!))
    pad()
  }
  if (hasGps) {
    setU32(gpsPatch, bytes.length)
    bytes.push(...u16le(4))
    bytes.push(...u16le(0x0001), ...u16le(2), ...u32le(2), 78, 0, 0, 0)
    bytes.push(...u16le(0x0002), ...u16le(5), ...u32le(3))
    const latPatch = bytes.length
    bytes.push(...u32le(0))
    bytes.push(...u16le(0x0003), ...u16le(2), ...u32le(2), 69, 0, 0, 0)
    bytes.push(...u16le(0x0004), ...u16le(5), ...u32le(3))
    const lonPatch = bytes.length
    bytes.push(...u32le(0))
    bytes.push(...u32le(0))
    pad()
    setU32(latPatch, bytes.length)
    for (const [n, d] of [[12, 1], [20, 1], [44441, 1000]]) bytes.push(...u32le(n), ...u32le(d))
    setU32(lonPatch, bytes.length)
    for (const [n, d] of [[98, 1], [45, 1], [55000, 1000]]) bytes.push(...u32le(n), ...u32le(d))
    pad()
  }
  return Buffer.from(bytes)
}

function jpegSegment(marker: number, payload: Buffer): Buffer {
  const head = Buffer.alloc(4)
  head[0] = 0xff
  head[1] = marker
  head.writeUInt16BE(payload.length + 2, 2)
  return Buffer.concat([head, payload])
}

async function canvasJpeg(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 2
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ff0000'
    ctx.fillRect(0, 0, 4, 2)
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/jpeg', 0.95))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let text = ''
    for (const byte of bytes) text += String.fromCharCode(byte)
    return btoa(text)
  })
  return Buffer.from(base64, 'base64')
}

function injectMetadata(jpeg: Buffer, tiff: Buffer, xmp: string, comment: string): Buffer {
  const app1Exif = jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]))
  const app1Xmp = jpegSegment(0xe1, Buffer.from(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>${xmp}</x:xmpmeta>`, 'utf8'))
  const com = jpegSegment(0xfe, Buffer.from(comment, 'utf8'))
  return Buffer.concat([jpeg.subarray(0, 2), app1Exif, app1Xmp, com, jpeg.subarray(2)])
}

test.describe('B6 image toolkit', () => {
  test('metadata compare hides GPS/serial by default, reveals on request, and exports the field diff JSON', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/metadata-compare?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgMetadataCompare')
    await expect(page.locator('.toolkit-head h1')).toContainText('Metadata Compare')
    await expect(page.locator('.tk-note')).toContainText(/stay hidden/i)
    expect(await page.evaluate(() => window.memejpgMetadataCompare!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'metadata-compare',
        readOnly: true,
        input: { formats: ['JPEG', 'PNG', 'WebP'], maxFiles: 2, exactFiles: 2, maxFileBytes: 33_554_432 },
        output: { formats: ['application/json'] },
      },
    })

    const baseJpeg = await canvasJpeg(page)
    const tiffA = buildMetadataTiff({ make: 'AlphaCam', serial: 'SN-ALPHA-9', gps: true })
    const tiffB = buildMetadataTiff({ make: 'BetaCam', date: '2026:12:26 10:00:00' })
    const jpegA = injectMetadata(baseJpeg, tiffA, 'XMP-A', 'comment-A')
    const jpegB = injectMetadata(baseJpeg, tiffB, 'XMP-B', 'comment-B')
    await page.getByTestId('meta-file-a').setInputFiles({ name: 'before.jpg', mimeType: 'image/jpeg', buffer: jpegA })
    await page.getByTestId('meta-file-b').setInputFiles({ name: 'after.jpg', mimeType: 'image/jpeg', buffer: jpegB })
    await expect(page.getByTestId('meta-file-info-a')).toHaveText('before.jpg')
    await expect(page.getByTestId('meta-file-info-b')).toHaveText('after.jpg')

    // Default: GPS/serial values are hidden in UI and exported JSON.
    await page.getByTestId('meta-process').click()
    await expect(page.getByTestId('meta-result')).toContainText('before-vs-after-metadata.json')
    await expect(page.getByTestId('meta-diff-table')).toContainText('exif.IFD0.Make')
    await expect(page.getByTestId('meta-diff-table')).toContainText('AlphaCam')
    await expect(page.getByTestId('meta-diff-table')).toContainText('BetaCam')
    await expect(page.getByTestId('meta-diff-table')).toContainText('Hidden')
    const pageText = await page.locator('.toolkit-grid').innerText()
    expect(pageText).not.toContain('SN-ALPHA-9')
    expect(pageText).not.toContain('12.345')

    const hidden = await downloadBytes(page, 'meta-download', /^before-vs-after-metadata\.json$/)
    const hiddenReport = JSON.parse(hidden.bytes.toString('utf8'))
    expect(hiddenReport).toMatchObject({
      tool: 'metadata-compare',
      version: '1.0',
      sensitiveHidden: true,
      files: {
        a: { name: 'before.jpg', format: 'jpeg', width: 4, height: 2 },
        b: { name: 'after.jpg', format: 'jpeg', width: 4, height: 2 },
      },
    })
    expect(hiddenReport.summary.hidden).toBeGreaterThanOrEqual(4)
    expect(hiddenReport.summary.different).toBeGreaterThanOrEqual(2)
    const serialHidden = hiddenReport.fields.find((row: { key: string }) => row.key === 'exif.EXIF.BodySerialNumber')
    expect(serialHidden).toMatchObject({ sensitive: true, a: '[hidden]', b: null, status: 'hidden' })
    const gpsHidden = hiddenReport.fields.find((row: { key: string }) => row.key === 'gps.latitude')
    expect(gpsHidden).toMatchObject({ sensitive: true, a: '[hidden]', b: null, status: 'hidden' })
    const hiddenText = hidden.bytes.toString('utf8')
    expect(hiddenText).not.toContain('SN-ALPHA-9')
    expect(hiddenText).not.toContain('12.345')
    expect(hiddenText).not.toContain('98.765')

    // Explicit opt-in reveals sensitive values for both the table and the exported report.
    await page.getByTestId('meta-reveal-sensitive').check()
    await page.getByTestId('meta-process').click()
    await expect(page.getByTestId('meta-diff-table')).toContainText('SN-ALPHA-9')
    await expect(page.getByTestId('meta-diff-table')).toContainText(/12\.3456/)
    const revealed = await downloadBytes(page, 'meta-download', /^before-vs-after-metadata\.json$/)
    const revealedReport = JSON.parse(revealed.bytes.toString('utf8'))
    expect(revealedReport).toMatchObject({ sensitiveHidden: false, summary: { hidden: 0 } })
    const serialRevealed = revealedReport.fields.find((row: { key: string }) => row.key === 'exif.EXIF.BodySerialNumber')
    expect(serialRevealed).toMatchObject({ sensitive: true, a: 'SN-ALPHA-9', b: null, status: 'only-a' })
    const gpsRevealed = revealedReport.fields.find((row: { key: string }) => row.key === 'gps.latitude')
    expect(String(gpsRevealed.a)).toMatch(/^12\.3456/)
    expect(gpsRevealed).toMatchObject({ sensitive: true, b: null, status: 'only-a' })

    // Two equal files report no metadata differences.
    await page.getByTestId('meta-file-b').setInputFiles({ name: 'copy.jpg', mimeType: 'image/jpeg', buffer: injectMetadata(baseJpeg, buildMetadataTiff({ make: 'AlphaCam', serial: 'SN-ALPHA-9', gps: true }), 'XMP-A', 'comment-A') })
    await page.getByTestId('meta-process').click()
    await expect(page.getByTestId('meta-identical')).toBeVisible()
  })

  test('unsharp mask sharpens by radius/amount/threshold, preserves alpha, rejects over-budget work and cancels cleanly', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/unsharp-mask?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgUnsharpMask')
    await expect(page.locator('.toolkit-head h1')).toContainText('Unsharp Mask')
    await expect(page.locator('.tk-note')).toContainText(/Gaussian/)
    expect(await page.evaluate(() => window.memejpgUnsharpMask!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'unsharp-mask',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 33_554_432 },
        output: { formats: ['image/png'] },
        limits: {
          maxEdge: 4096,
          maxPixels: 2_000_000,
          maxRadius: 12,
          maxAmount: 300,
          maxThreshold: 255,
          maxOperations: 80_000_000,
        },
      },
    })
    expect(
      await page.evaluate(() => window.memejpgUnsharpMask!.v1.configure({ radius: 99, amount: -5, threshold: 999 })),
    ).toMatchObject({
      ok: true,
      value: {
        config: { radius: 12, amount: 0, threshold: 255 },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'radius' }),
          expect.objectContaining({ field: 'amount' }),
          expect.objectContaining({ field: 'threshold' }),
        ]),
      },
    })

    // 5x5 gray field with a brighter centre, a semi-transparent pixel and a fully transparent pixel.
    const pixels: number[][] = []
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        if (x === 2 && y === 2) pixels.push([140, 140, 140, 255])
        else if (x === 0 && y === 0) pixels.push([200, 50, 50, 128])
        else if (x === 4 && y === 0) pixels.push([10, 20, 30, 0])
        else pixels.push([100, 100, 100, 255])
      }
    }
    const source = await canvasPngPixels(page, 5, 5, pixels)
    await page.getByTestId('usm-file-input').setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: source })
    await expect(page.getByTestId('usm-file-count')).toContainText('1')
    await setRange(page, 'usm-radius', 1)
    await setRange(page, 'usm-amount', 100)
    await setRange(page, 'usm-threshold', 0)
    expect(await page.evaluate(() => window.memejpgUnsharpMask!.v1.getConfig())).toMatchObject({
      ok: true,
      value: { radius: 1, amount: 100, threshold: 0 },
    })
    await page.getByTestId('usm-process').click()
    await expect(page.getByTestId('usm-result')).toContainText('synthetic-sharpened.png · 5 × 5')
    await expect(page.getByTestId('usm-summary')).toContainText('of 25 pixels changed')
    await expect(page.getByTestId('usm-preview')).toBeVisible()
    const sharpened = await downloadBytes(page, 'usm-download', /^synthetic-sharpened\.png$/)
    expect(sharpened.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(sharpened.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(sharpened.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const center = await samplePngPixel(page, sharpened.bytes, 2, 2)
    expect(center[0]).toBeGreaterThan(145)
    expect(Math.abs(center[0] - center[1])).toBeLessThanOrEqual(2)
    expect(Math.abs(center[0] - center[2])).toBeLessThanOrEqual(2)
    expect(center[3]).toBe(255)
    const partial = await samplePngPixel(page, sharpened.bytes, 0, 0)
    expect(partial[3]).toBe(128)
    const transparent = await samplePngPixel(page, sharpened.bytes, 4, 0)
    expect(transparent[3]).toBe(0)

    // Threshold 255 suppresses every change.
    await page.evaluate(() => window.memejpgUnsharpMask!.v1.configure({ radius: 1, amount: 100, threshold: 255 }))
    const skippedStart = await page.evaluate(() => window.memejpgUnsharpMask!.v1.process())
    expect(skippedStart.ok).toBe(true)
    if (!skippedStart.ok) return
    const skippedJob = await waitForJob(page, 'memejpgUnsharpMask', skippedStart.value.jobId)
    expect(skippedJob?.results?.[0]).toMatchObject({ modifiedPixels: 0, totalPixels: 25, threshold: 255 })
    const skipped = await downloadBytes(page, 'usm-download', /^synthetic-sharpened\.png$/)
    const skippedCenter = await samplePngPixel(page, skipped.bytes, 2, 2)
    expect(skippedCenter[3]).toBe(255)
    for (const value of skippedCenter.slice(0, 3)) expect(Math.abs(value - 140)).toBeLessThanOrEqual(2)

    // Computation budget: 900x900 at radius 12 exceeds 80,000,000 estimated operations.
    const big = await canvasPng(page, 900, 900, '#777777')
    await page.getByTestId('usm-file-input').setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: big })
    await page.evaluate(() => window.memejpgUnsharpMask!.v1.configure({ radius: 12, amount: 100, threshold: 0 }))
    const bigStart = await page.evaluate(() => window.memejpgUnsharpMask!.v1.process())
    expect(bigStart.ok).toBe(true)
    if (!bigStart.ok) return
    await waitForJob(page, 'memejpgUnsharpMask', bigStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgUnsharpMask!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'USM-1004' } },
    })
    await expect(page.getByTestId('usm-error')).toBeVisible()

    // Cancellation during a running compute leaves the job cancelled without failures.
    const medium = await canvasPng(page, 800, 800, '#888888')
    await page.getByTestId('usm-file-input').setInputFiles({ name: 'medium.png', mimeType: 'image/png', buffer: medium })
    await page.evaluate(() => window.memejpgUnsharpMask!.v1.configure({ radius: 4, amount: 100, threshold: 0 }))
    const cancelledStart = await page.evaluate(() => window.memejpgUnsharpMask!.v1.process())
    expect(cancelledStart.ok).toBe(true)
    if (!cancelledStart.ok) return
    const cancelled = await page.evaluate((jobId) => window.memejpgUnsharpMask!.v1.cancel({ jobId }), cancelledStart.value.jobId)
    expect(cancelled).toEqual({ ok: true, value: { cancelled: true } })
    const cancelledJob = await waitForJob(page, 'memejpgUnsharpMask', cancelledStart.value.jobId, 'cancelled')
    expect(cancelledJob?.failures ?? []).toEqual([])
  })

  test('chroma key samples a colour, honours tolerance boundaries, soft/despill edges, real alpha PNG and errors', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/chroma-key?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgChromaKey')
    await expect(page.locator('.toolkit-head h1')).toContainText('Chroma Key')
    await expect(page.locator('.tk-note')).toContainText(/real alpha/i)
    expect(await page.evaluate(() => window.memejpgChromaKey!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'chroma-key',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        metric: 'euclidean-srgb',
        toleranceRange: [0, 100],
        edgeModes: ['hard', 'soft', 'despill'],
        softnessRange: [0, 100],
      },
    })
    expect(
      await page.evaluate(() =>
        window.memejpgChromaKey!.v1.configure({ keyColor: 'bad', tolerance: 150, edgeMode: 'wavy', softness: -5 }),
      ),
    ).toMatchObject({
      ok: true,
      value: {
        config: { keyColor: '#00ff00', tolerance: 100, edgeMode: 'hard', softness: 0 },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'keyColor' }),
          expect.objectContaining({ field: 'tolerance' }),
          expect.objectContaining({ field: 'edgeMode' }),
          expect.objectContaining({ field: 'softness' }),
        ]),
      },
    })

    // Sampling from the large preview canvas: left half green, right half blue.
    const samplePng = await canvasPngPixels(
      page,
      40,
      30,
      Array.from({ length: 40 * 30 }, (_, index) => (index % 40 < 20 ? [0, 255, 0, 255] : [0, 0, 255, 255])),
    )
    await page.getByTestId('chroma-file-input').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: samplePng })
    await expect(page.getByTestId('chroma-source')).toBeVisible()
    await page.evaluate(() => window.memejpgChromaKey!.v1.configure({ keyColor: '#ff0000', tolerance: 10, edgeMode: 'hard', softness: 20 }))
    const canvasBox = await page.getByTestId('chroma-source').boundingBox()
    expect(canvasBox).toBeTruthy()
    if (!canvasBox) return
    await page.mouse.click(canvasBox.x + canvasBox.width * 0.25, canvasBox.y + canvasBox.height * 0.5)
    await expect(page.getByTestId('chroma-color-value')).toHaveText('#00ff00')

    // UI edge mode toggles show/hide softness; hard mode processes and exports a real-alpha PNG.
    await page.getByTestId('chroma-edge-soft').click()
    await expect(page.getByTestId('chroma-softness')).toBeVisible()
    await page.getByTestId('chroma-edge-hard').click()
    await expect(page.getByTestId('chroma-softness')).toHaveCount(0)
    await page.getByTestId('chroma-process').click()
    await expect(page.getByTestId('chroma-result')).toContainText('sample-transparent.png · 40 × 30')
    await expect(page.getByTestId('chroma-summary')).toContainText('600 keyed · 0 soft edge pixels')
    await expect(page.getByTestId('chroma-preview')).toBeVisible()
    const hardOut = await downloadBytes(page, 'chroma-download', /^sample-transparent\.png$/)
    expect(hardOut.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(hardOut.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(hardOut.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    expect(await samplePngPixel(page, hardOut.bytes, 5, 5)).toEqual([0, 0, 0, 0])
    expect(await samplePngPixel(page, hardOut.bytes, 30, 15)).toEqual([0, 0, 255, 255])

    // Exact tolerance boundary on synthetic 4x1 pixels: key green.
    const boundaryPng = await canvasPngPixels(page, 4, 1, [
      [0, 255, 0, 255],
      [40, 255, 0, 255],
      [50, 255, 0, 255],
      [0, 0, 255, 255],
    ])
    await page.getByTestId('chroma-file-input').setInputFiles({ name: 'boundary.png', mimeType: 'image/png', buffer: boundaryPng })
    const processChroma = async (patch: Record<string, unknown>) => {
      await page.evaluate((config) => window.memejpgChromaKey!.v1.configure(config), patch)
      const started = await page.evaluate(() => window.memejpgChromaKey!.v1.process())
      expect(started.ok).toBe(true)
      if (!started.ok) return null
      return waitForJob(page, 'memejpgChromaKey', started.value.jobId)
    }
    const hardJob = await processChroma({ keyColor: '#00ff00', tolerance: 10, edgeMode: 'hard', softness: 20 })
    expect(hardJob?.results?.[0]).toMatchObject({ keyedPixels: 2, softPixels: 0, totalPixels: 4 })
    const hardBoundary = await downloadBytes(page, 'chroma-download', /^boundary-transparent\.png$/)
    expect(await samplePngPixel(page, hardBoundary.bytes, 0, 0)).toEqual([0, 0, 0, 0])
    expect(await samplePngPixel(page, hardBoundary.bytes, 1, 0)).toEqual([0, 0, 0, 0])
    expect(await samplePngPixel(page, hardBoundary.bytes, 2, 0)).toEqual([50, 255, 0, 255])
    expect(await samplePngPixel(page, hardBoundary.bytes, 3, 0)).toEqual([0, 0, 255, 255])

    // Soft mode gives a real partial alpha at distance 50 (factor 0.066 -> alpha 17).
    const softJob = await processChroma({ keyColor: '#00ff00', tolerance: 10, edgeMode: 'soft', softness: 20 })
    expect(softJob?.results?.[0]).toMatchObject({ keyedPixels: 2, softPixels: 1 })
    const softOut = await downloadBytes(page, 'chroma-download', /^boundary-transparent\.png$/)
    const softPixel = await samplePngPixel(page, softOut.bytes, 2, 0)
    expect(softPixel[3]).toBe(17)
    expect(softPixel[1]).toBe(255)
    expect(softPixel[2]).toBe(0)
    expect(softPixel[0]).toBeGreaterThanOrEqual(30)
    expect(softPixel[0]).toBeLessThanOrEqual(65)
    expect(await samplePngPixel(page, softOut.bytes, 3, 0)).toEqual([0, 0, 255, 255])

    // Despill at tolerance 0 + softness 50 removes key-colour spill on the soft edge.
    const despillJob = await processChroma({ keyColor: '#00ff00', tolerance: 0, edgeMode: 'despill', softness: 50 })
    expect(despillJob?.results?.[0]).toMatchObject({ keyedPixels: 1, softPixels: 2 })
    const despillOut = await downloadBytes(page, 'chroma-download', /^boundary-transparent\.png$/)
    expect(await samplePngPixel(page, despillOut.bytes, 0, 0)).toEqual([0, 0, 0, 0])
    const despillPixel = await samplePngPixel(page, despillOut.bytes, 2, 0)
    expect(despillPixel[3]).toBe(58)
    expect(despillPixel[2]).toBe(0)
    expect(despillPixel[1]).toBeLessThan(100)
    expect(despillPixel[1]).toBeGreaterThan(30)
    expect(despillPixel[0]).toBeGreaterThanOrEqual(30)
    expect(despillPixel[0]).toBeLessThanOrEqual(65)
    expect(await samplePngPixel(page, despillOut.bytes, 3, 0)).toEqual([0, 0, 255, 255])

    // Corrupt image fails explicitly with CHROMA-1002.
    await page.getByTestId('chroma-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const brokenStart = await page.evaluate(() => window.memejpgChromaKey!.v1.process())
    expect(brokenStart.ok).toBe(true)
    if (!brokenStart.ok) return
    await waitForJob(page, 'memejpgChromaKey', brokenStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgChromaKey!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'CHROMA-1002' } },
    })
    await expect(page.getByTestId('chroma-error')).toBeVisible()
  })

  test('B6 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['metadata-compare', 'Metadata Compare', 'memejpgMetadataCompare', 'meta', 'META'],
      ['unsharp-mask', 'Unsharp Mask (Sharpen)', 'memejpgUnsharpMask', 'usm', 'USM'],
      ['chroma-key', 'Chroma Key (Manual Colour Key)', 'memejpgChromaKey', 'chroma', 'CHROMA'],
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
    for (const title of ['Metadata Compare', 'Unsharp Mask (Sharpen)', 'Chroma Key (Manual Colour Key)']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['metadata-compare', 'unsharp-mask', 'chroma-key']) {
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

  test('B6 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['metadata-compare', 'memejpgMetadataCompare'],
      ['unsharp-mask', 'memejpgUnsharpMask'],
      ['chroma-key', 'memejpgChromaKey'],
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
    await page.goto('/tools/metadata-compare?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('元数据对比')
    await expect(page.locator('.tk-note')).toContainText('GPS 与序列号默认隐藏')
    await page.goto('/tools/unsharp-mask?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('USM 锐化（半径/强度/阈值）')
    await expect(page.locator('.tk-note')).toContainText('净化 PNG')
    await page.goto('/tools/chroma-key?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('手动色键透明化')
    await expect(page.locator('.tk-note')).toContainText('点击预览可取色')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
