import { readFileSync } from 'node:fs'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'
import { parseImageMetadata } from '../../../sub/image-toolkit/core/exif'

/** Build a minimal little-endian TIFF/EXIF block with orientation, Make/Model and GPS. */
function buildExifTiff(options: { orientation?: number; withGps?: boolean } = {}): Buffer {
  const { orientation = 6, withGps = true } = options
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const u16 = (v: number) => bytes.push(v & 0xff, (v >>> 8) & 0xff)
  const u32 = (v: number) => bytes.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff)
  const str = (v: string) => {
    for (const c of v) bytes.push(c.charCodeAt(0))
    bytes.push(0)
  }
  const pad = () => {
    if (bytes.length % 2) bytes.push(0)
  }
  const setU32 = (at: number, v: number) => {
    bytes[at] = v & 0xff
    bytes[at + 1] = (v >>> 8) & 0xff
    bytes[at + 2] = (v >>> 16) & 0xff
    bytes[at + 3] = (v >>> 24) & 0xff
  }
  u16(3 + (withGps ? 1 : 0))
  u16(0x010f); u16(2); u32(8); const makePatch = bytes.length; u32(0)
  u16(0x0110); u16(2); u32(8); const modelPatch = bytes.length; u32(0)
  u16(0x0112); u16(3); u32(1); u16(orientation); u16(0)
  let gpsPatch = -1
  if (withGps) {
    u16(0x8825); u16(4); u32(1); gpsPatch = bytes.length; u32(0)
  }
  u32(0)
  pad()
  setU32(makePatch, bytes.length); str('TestCam'); pad()
  setU32(modelPatch, bytes.length); str('Model X'); pad()
  if (withGps) {
    setU32(gpsPatch, bytes.length)
    u16(4)
    u16(0x0001); u16(2); u32(2); bytes.push(78, 0, 0, 0)
    u16(0x0002); u16(5); u32(3); const latPatch = bytes.length; u32(0)
    u16(0x0003); u16(2); u32(2); bytes.push(69, 0, 0, 0)
    u16(0x0004); u16(5); u32(3); const lonPatch = bytes.length; u32(0)
    u32(0)
    pad()
    setU32(latPatch, bytes.length)
    for (const [n, d] of [[39, 1], [54, 1], [26, 1]]) { u32(n); u32(d) }
    setU32(lonPatch, bytes.length)
    for (const [n, d] of [[116, 1], [23, 1], [29, 1]]) { u32(n); u32(d) }
    pad()
  }
  return Buffer.from(bytes)
}

function injectExifApp1(jpeg: Buffer, tiff: Buffer): Buffer {
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff])
  const segment = Buffer.alloc(payload.length + 4)
  segment[0] = 0xff
  segment[1] = 0xe1
  segment.writeUInt16BE(payload.length + 2, 2)
  payload.copy(segment, 4)
  return Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)])
}

async function canvasPng(page: Page, width: number, height: number, kind: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, kind }: { width: number; height: number; kind: string }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      if (kind === 'transparent-border') {
        ctx.clearRect(0, 0, width, height)
        ctx.fillStyle = '#e53935'
        ctx.fillRect(15, 10, 70, 45)
      } else if (kind === 'uniform-border') {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = '#1e88e5'
        ctx.fillRect(10, 8, 25, 15)
      } else if (kind === 'solid-transparent') {
        ctx.clearRect(0, 0, width, height)
      } else if (kind === 'black') {
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, width, height)
      } else if (kind === 'changed') {
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(5, 5, 10, 4)
      } else if (kind === 'small') {
        ctx.fillStyle = '#333333'
        ctx.fillRect(0, 0, width, height)
      }
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height, kind },
  )
  return Buffer.from(base64, 'base64')
}

async function canvasJpegWithExif(page: Page): Promise<Buffer> {
  // Stored 4x2: left half red, right half blue. Orientation 6 rotates it to 2x4 with red on top.
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 2
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ff0000'
    ctx.fillRect(0, 0, 2, 2)
    ctx.fillStyle = '#0000ff'
    ctx.fillRect(2, 0, 2, 2)
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/jpeg', 0.98))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let text = ''
    for (const byte of bytes) text += String.fromCharCode(byte)
    return btoa(text)
  })
  return injectExifApp1(Buffer.from(base64, 'base64'), buildExifTiff())
}

async function downloadBytes(page: Page, testId: string, namePattern?: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  if (namePattern) expect(download.suggestedFilename()).toMatch(namePattern)
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(path) }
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

test.describe('in-site image toolkit', () => {
  test('EXIF cleaner strips GPS, preserves camera EXIF, fixes orientation and exports JSON/ZIP', async ({ page }) => {
    await page.goto('/tools/exif-cleaner?lang=en', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgExifCleaner?.v1)), { timeout: 10_000 }).toBe(true)
    await expect(page.locator('.toolkit-head h1')).toContainText('EXIF Privacy Cleaner')

    const caps = await page.evaluate(() => window.memejpgExifCleaner!.v1.capabilities())
    expect(caps).toMatchObject({ ok: true, value: { tool: 'exif-cleaner', input: { formats: ['JPEG'] } } })
    const schema = await page.evaluate(() => window.memejpgExifCleaner!.v1.schema())
    expect(schema.ok).toBe(true)
    if (schema.ok) expect(schema.value.methods.map((method) => method.name)).toContain('inspect')

    const jpeg = await canvasJpegWithExif(page)
    await page.getByTestId('exif-file-input').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: jpeg })
    await expect
      .poll(async () => {
        const inspected = await page.evaluate(() => window.memejpgExifCleaner!.v1.inspect())
        if (!inspected.ok) return false
        const files = inspected.value as Array<{ metadata: { hasGps?: boolean } | null }>
        return Boolean(files[0]?.metadata?.hasGps)
      }, { timeout: 10_000 })
      .toBe(true)
    await expect(page.getByTestId('exif-gps-status')).toContainText('39.907')
    await expect(page.getByTestId('exif-orientation-status')).toContainText('6')

    // GPS mode: remove GPS/XMP/IPTC/comments, keep camera EXIF and orientation, lossless.
    const configured = await page.evaluate(() => window.memejpgExifCleaner!.v1.configure({ mode: 'gps' }))
    expect(configured).toMatchObject({ ok: true, value: { config: { mode: 'gps' } } })
    const started = await page.evaluate(() => window.memejpgExifCleaner!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgExifCleaner!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })
    const gpsJob = await page.evaluate((jobId) => window.memejpgExifCleaner!.v1.getJob({ jobId }), started.value.jobId)
    expect(gpsJob).toMatchObject({
      ok: true,
      value: {
        results: [
          {
            name: 'photo-clean.jpg',
            mime: 'image/jpeg',
            width: 4,
            height: 2,
            gpsRemoved: true,
            reencoded: false,
          },
        ],
      },
    })
    const gpsDownload = await downloadBytes(page, 'exif-download-0', /^photo-clean\.jpg$/)
    expect(gpsDownload.bytes.subarray(0, 2).toString('hex')).toBe('ffd8')
    const gpsMeta = parseImageMetadata(new Uint8Array(gpsDownload.bytes), 'photo-clean.jpg', gpsDownload.bytes.length)
    expect(gpsMeta).toMatchObject({ format: 'jpeg', hasGps: false, hasXmp: false, hasIptc: false, hasComments: false, orientation: 6 })
    expect(gpsMeta.tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'Make', value: 'TestCam' }),
        expect.objectContaining({ key: 'Model', value: 'Model X' }),
      ]),
    )

    // Metadata JSON export.
    const jsonDownload = await downloadBytes(page, 'exif-export-json', /^memejpg-metadata-.*\.json$/)
    const exported = JSON.parse(jsonDownload.bytes.toString('utf8'))
    expect(exported.files[0]).toMatchObject({ fileName: 'photo.jpg', format: 'jpeg' })
    expect(exported.files[0].gps.latitude).toBeCloseTo(39.907222, 4)

    // All mode + orientation fix: pixels rotated to 2x4 (red on top), metadata gone.
    await page.evaluate(() => window.memejpgExifCleaner!.v1.configure({ mode: 'all', fixOrientation: true, keepColorProfile: false }))
    const fixStarted = await page.evaluate(() => window.memejpgExifCleaner!.v1.process())
    expect(fixStarted.ok).toBe(true)
    if (!fixStarted.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgExifCleaner!.v1.getJob({ jobId }), fixStarted.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })
    const fixJob = await page.evaluate((jobId) => window.memejpgExifCleaner!.v1.getJob({ jobId }), fixStarted.value.jobId)
    expect(fixJob).toMatchObject({
      ok: true,
      value: { results: [{ width: 2, height: 4, gpsRemoved: false, reencoded: true, orientationFixed: true }] },
    })
    const fixedDownload = await downloadBytes(page, 'exif-download-0', /^photo-clean\.jpg$/)
    const fixedMeta = parseImageMetadata(new Uint8Array(fixedDownload.bytes), 'fixed.jpg', fixedDownload.bytes.length)
    expect(fixedMeta).toMatchObject({ format: 'jpeg', width: 2, height: 4, hasExif: false, hasGps: false, hasXmp: false, hasIptc: false, hasComments: false, hasIcc: false })
    expect(fixedMeta.tags).toEqual([])
    const pixels = await page.evaluate(async (base64) => {
      const raw = atob(base64)
      const bytes = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const sample = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data)
      const result = [sample(0, 0), sample(0, 3)]
      bitmap.close()
      return result
    }, fixedDownload.bytes.toString('base64'))
    expect(pixels[0][0]).toBeGreaterThan(200)
    expect(pixels[0][2]).toBeLessThan(60)
    expect(pixels[1][2]).toBeGreaterThan(200)
    expect(pixels[1][0]).toBeLessThan(60)

    // ZIP download and MCP panel.
    await downloadBytes(page, 'exif-download-zip', /^memejpg-exif-cleaner-.*\.zip$/)
    await page.getByTestId('exif-automation-open').click()
    await expect(page.getByTestId('exif-api-dialog')).toBeVisible()
    await expect(page.getByTestId('exif-api-example')).toContainText('memejpgExifCleaner.v1')
    await expect(page.getByTestId('exif-api-dialog')).toContainText('capabilities')
  })

  test('trim borders removes transparent and uniform borders, reports errors, and downloads outputs', async ({ page }) => {
    await page.goto('/tools/trim-image-borders?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgBorderTrimmer?.v1)), { timeout: 10_000 }).toBe(true)
    await expect(page.locator('.toolkit-head h1')).toContainText('自动裁边工具')

    const transparent = await canvasPng(page, 120, 80, 'transparent-border')
    await page.getByTestId('trim-file-input').setInputFiles({ name: 'sticker.png', mimeType: 'image/png', buffer: transparent })
    await expect(page.getByTestId('trim-file-count')).toContainText('1')
    const configured = await page.evaluate(() =>
      window.memejpgBorderTrimmer!.v1.configure({ mode: 'transparent', tolerance: 16, format: 'png' }),
    )
    expect(configured).toMatchObject({ ok: true, value: { config: { mode: 'transparent', tolerance: 16, format: 'png' } } })
    const started = await page.evaluate(() => window.memejpgBorderTrimmer!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgBorderTrimmer!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })
    const job = await page.evaluate((jobId) => window.memejpgBorderTrimmer!.v1.getJob({ jobId }), started.value.jobId)
    expect(job).toMatchObject({
      ok: true,
      value: {
        results: [
          {
            name: 'sticker-trim.png',
            mime: 'image/png',
            width: 70,
            height: 45,
            removed: { left: 15, top: 10, right: 35, bottom: 25 },
          },
        ],
      },
    })
    await expect(page.getByTestId('trim-preview')).toBeVisible()
    await expect(page.getByTestId('trim-result-detail')).toContainText('70 × 45')
    const pngDownload = await downloadBytes(page, 'trim-download-0', /^sticker-trim\.png$/)
    expect(pngDownload.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(pngDownload.bytes.readUInt32BE(16)).toBe(70)
    expect(pngDownload.bytes.readUInt32BE(20)).toBe(45)
    expect(await samplePngPixel(page, pngDownload.bytes, 0, 0)).toEqual([229, 57, 53, 255])

    // Uniform colour border on a new JPEG output.
    await page.getByTestId('trim-clear-files').click()
    const uniform = await canvasPng(page, 60, 40, 'uniform-border')
    await page.getByTestId('trim-file-input').setInputFiles({ name: 'scan.png', mimeType: 'image/png', buffer: uniform })
    await page.evaluate(() => window.memejpgBorderTrimmer!.v1.configure({ mode: 'color', tolerance: 10, format: 'jpeg' }))
    const colorStarted = await page.evaluate(() => window.memejpgBorderTrimmer!.v1.process())
    expect(colorStarted.ok).toBe(true)
    if (!colorStarted.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgBorderTrimmer!.v1.getJob({ jobId }), colorStarted.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })
    const colorJob = await page.evaluate((jobId) => window.memejpgBorderTrimmer!.v1.getJob({ jobId }), colorStarted.value.jobId)
    expect(colorJob).toMatchObject({
      ok: true,
      value: { results: [{ name: 'scan-trim.jpg', mime: 'image/jpeg', width: 25, height: 15 }] },
    })
    const jpgDownload = await downloadBytes(page, 'trim-download-0', /^scan-trim\.jpg$/)
    expect(jpgDownload.bytes.subarray(0, 2).toString('hex')).toBe('ffd8')
    expect(jpgDownload.bytes.subarray(-2).toString('hex')).toBe('ffd9')
    await downloadBytes(page, 'trim-download-zip', /^memejpg-trim-borders-.*\.zip$/)

    // A fully transparent image fails with TRIM-1002 instead of producing an empty file.
    await page.getByTestId('trim-clear-files').click()
    const empty = await canvasPng(page, 20, 20, 'solid-transparent')
    await page.getByTestId('trim-file-input').setInputFiles({ name: 'empty.png', mimeType: 'image/png', buffer: empty })
    const failedStarted = await page.evaluate(() => window.memejpgBorderTrimmer!.v1.process())
    expect(failedStarted.ok).toBe(true)
    if (!failedStarted.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgBorderTrimmer!.v1.getJob({ jobId }), failedStarted.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'failed', failed: 1 } })
    expect(await page.evaluate(() => window.memejpgBorderTrimmer!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'TRIM-1002' } },
    })
    await expect(page.getByTestId('trim-failures')).toContainText('empty.png')
    await expect(page.getByTestId('trim-error')).toBeVisible()
  })

  test('image diff paints the difference heatmap, supports pad mode and reports mismatched sizes', async ({ page }) => {
    await page.goto('/tools/image-diff?lang=en', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgImageDiff?.v1)), { timeout: 10_000 }).toBe(true)
    await expect(page.locator('.toolkit-head h1')).toContainText('Image Diff Heatmap')

    const black = await canvasPng(page, 40, 30, 'black')
    const changed = await canvasPng(page, 40, 30, 'changed')
    await page.getByTestId('diff-file-a').setInputFiles({ name: 'before.png', mimeType: 'image/png', buffer: black })
    await page.getByTestId('diff-file-b').setInputFiles({ name: 'after.png', mimeType: 'image/png', buffer: changed })
    await expect(page.getByTestId('diff-file-info-a')).toContainText('before.png')
    const configured = await page.evaluate(() => window.memejpgImageDiff!.v1.configure({ threshold: 0.1, diffColor: '#00ff00' }))
    expect(configured).toMatchObject({ ok: true, value: { config: { threshold: 0.1, diffColor: '#00ff00', mismatch: 'reject' } } })
    const started = await page.evaluate(() => window.memejpgImageDiff!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgImageDiff!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded' } })
    const job = await page.evaluate((jobId) => window.memejpgImageDiff!.v1.getJob({ jobId }), started.value.jobId)
    expect(job).toMatchObject({
      ok: true,
      value: {
        results: [{ mime: 'image/png', width: 40, height: 30, diffPixels: 40, totalPixels: 1200, identical: false, padded: false }],
      },
    })
    await expect(page.getByTestId('diff-preview')).toBeVisible()
    await expect(page.getByTestId('diff-summary')).toContainText('40 of 1200')
    const diffDownload = await downloadBytes(page, 'diff-download', /^memejpg-diff-.*\.png$/)
    expect(await samplePngPixel(page, diffDownload.bytes, 6, 6)).toEqual([0, 255, 0, 255])
    expect(await samplePngPixel(page, diffDownload.bytes, 20, 20)).toEqual([199, 199, 199, 255])

    // Identical images report zero differences.
    await page.getByTestId('diff-file-b').setInputFiles({ name: 'same.png', mimeType: 'image/png', buffer: black })
    const sameStarted = await page.evaluate(() => window.memejpgImageDiff!.v1.process())
    expect(sameStarted.ok).toBe(true)
    if (!sameStarted.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgImageDiff!.v1.getJob({ jobId }), sameStarted.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', results: [{ diffPixels: 0, identical: true }] } })
    await expect(page.getByTestId('diff-summary')).toContainText('No differences')

    // Different sizes: reject by default, pad on request.
    const small = await canvasPng(page, 20, 20, 'small')
    await page.getByTestId('diff-file-b').setInputFiles({ name: 'small.png', mimeType: 'image/png', buffer: small })
    const rejected = await page.evaluate(() => window.memejpgImageDiff!.v1.process())
    expect(rejected.ok).toBe(true)
    if (!rejected.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgImageDiff!.v1.getJob({ jobId }), rejected.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'failed' } })
    expect(await page.evaluate(() => window.memejpgImageDiff!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'DIFF-1005' } },
    })
    await expect(page.getByTestId('diff-error')).toContainText('Sizes differ')
    await page.evaluate(() => window.memejpgImageDiff!.v1.configure({ mismatch: 'pad' }))
    const padded = await page.evaluate(() => window.memejpgImageDiff!.v1.process())
    expect(padded.ok).toBe(true)
    if (!padded.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgImageDiff!.v1.getJob({ jobId }), padded.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', results: [{ width: 40, height: 30, padded: true }] } })
    const paddedJob = await page.evaluate((jobId) => window.memejpgImageDiff!.v1.getJob({ jobId }), padded.value.jobId)
    expect(paddedJob.ok && Number((paddedJob.value.results[0] as { diffPixels: number }).diffPixels)).toBeGreaterThan(40)

    await page.getByTestId('diff-automation-open').click()
    await expect(page.getByTestId('diff-api-dialog')).toBeVisible()
    await expect(page.getByTestId('diff-api-example')).toContainText('memejpgImageDiff.v1')
  })

  test('page APIs never throw, document metadata is exposed, and SEO/sitemap/docs list the tools', async ({ page }) => {
    await page.goto('/tools/exif-cleaner?lang=de', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgExifCleaner?.v1)), { timeout: 10_000 }).toBe(true)
    const bad = await page.evaluate(() => {
      const api = window.memejpgExifCleaner!.v1
      return { configure: api.configure('bad'), job: api.getJob({}), cancel: api.cancel(null) }
    })
    expect(bad.configure).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(bad.job).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(bad.cancel).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(await page.evaluate(() => window.memejpgExifCleaner!.v1.process('bad'))).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(await page.evaluate(() => window.memejpgExifCleaner!.v1.process())).toMatchObject({ ok: false, error: { code: 'EXIF-1006' } })

    await page.goto('/tools/image-diff?lang=en', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgImageDiff?.v1)), { timeout: 10_000 }).toBe(true)
    expect(await page.evaluate(() => window.memejpgImageDiff!.v1.process())).toMatchObject({ ok: false, error: { code: 'DIFF-1006' } })

    expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe('https://memejpg.com/tools/image-diff?lang=en')
    expect(await page.title()).toContain('Image Diff Heatmap')
    const jsonLd = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}'))
    expect(jsonLd['@type']).toBe('SoftwareApplication')
    expect(jsonLd.url).toBe('https://memejpg.com/tools/image-diff')

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: /EXIF Privacy Cleaner/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Trim Image Borders/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Image Diff Heatmap/i }).first()).toBeVisible()

    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('docs-guide-exif-cleaner')).toBeVisible()
    await expect(page.getByTestId('docs-guide-trim-image-borders')).toBeVisible()
    await expect(page.getByTestId('docs-guide-image-diff')).toBeVisible()
  })

  test('import→process→download phase has no third-party, write or payload requests', async ({ page, context }) => {
    const requests: Array<{ phase: string; url: string; method: string; body: Buffer }> = []
    let phase = 'navigation'
    context.on('request', (request) => {
      requests.push({ phase, url: request.url(), method: request.method(), body: request.postDataBuffer() ?? Buffer.alloc(0) })
    })
    await page.goto('/tools/trim-image-borders?lang=en', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgBorderTrimmer?.v1)), { timeout: 10_000 }).toBe(true)
    // Let navigation-time site scripts (analytics/Cloudflare beacon) finish before the
    // marker, including GA's one-time scroll-depth event triggered by layout scroll.
    await page.waitForTimeout(4_000)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(1_000)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(500)
    const originHost = new URL(page.url()).hostname
    const nonce = Math.random().toString(36).slice(2, 10)
    const filename = `privacy-${nonce}.png`
    const transparent = await canvasPng(page, 120, 80, 'transparent-border')
    const markers = [filename, nonce, transparent.subarray(0, 24).toString('hex'), transparent.subarray(0, 36).toString('base64').slice(0, 32)]
    phase = 'process'
    await page.getByTestId('trim-file-input').setInputFiles({ name: filename, mimeType: 'image/png', buffer: transparent })
    const started = await page.evaluate(() => window.memejpgBorderTrimmer!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgBorderTrimmer!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded' } })
    await downloadBytes(page, 'trim-download-0')
    await page.waitForTimeout(1_200)
    phase = 'done'
    const processRequests = requests.filter((entry) => entry.phase === 'process' && /^(https?:|wss?:)/i.test(entry.url))
    const thirdParty = processRequests.filter((entry) => new URL(entry.url).hostname !== originHost).map((entry) => entry.url)
    expect(thirdParty, 'third-party requests during processing').toEqual([])
    expect(processRequests.filter((entry) => entry.method !== 'GET').map((entry) => `${entry.method} ${entry.url}`)).toEqual([])
    const leaks = requests.filter((entry) => {
      const haystack = `${entry.url}\n${entry.body.toString('utf8')}\n${entry.body.toString('hex')}`.toLowerCase()
      return markers.some((marker) => haystack.includes(marker.toLowerCase())) || entry.body.includes(transparent.subarray(0, 24))
    })
    expect(leaks, 'requests carrying file name or image bytes').toEqual([])
  })
})
