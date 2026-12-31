import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import { unzipSync } from 'fflate'
import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const RESP_API = 'memejpgResponsivePack'
const DESKEW_API = 'memejpgDeskew'
const POSTERIZE_API = 'memejpgPosterize'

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

async function downloadBytes(page: Page, testId: string, namePattern?: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  if (namePattern) expect(download.suggestedFilename()).toMatch(namePattern)
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(path) }
}

async function imageSizeFromBytes(page: Page, bytes: Buffer, mime: string): Promise<{ width: number; height: number }> {
  return page.evaluate(
    async ({ b64, type }) => {
      const binary = atob(b64)
      const data = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i += 1) data[i] = binary.charCodeAt(i)
      const bitmap = await createImageBitmap(new Blob([data], { type }))
      const size = { width: bitmap.width, height: bitmap.height }
      bitmap.close()
      return size
    },
    { b64: bytes.toString('base64'), type: mime },
  )
}

function splitFixture(width = 8, height = 4): Buffer {
  const pixels: number[][] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) pixels.push(x < width / 2 ? [255, 0, 0, 255] : [0, 0, 255, 255])
  }
  return pngFromPixels(width, height, pixels)
}

function textLinesPng(width: number, height: number, skewDegrees: number, lineHeight = 4, period = 24): Buffer {
  const rad = (skewDegrees * Math.PI) / 180
  const sin = Math.sin(rad)
  const cos = Math.cos(rad)
  const cx = width / 2
  const cy = height / 2
  const pixels: number[][] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const v = -dx * sin + dy * cos
      const ink = Math.abs(v) < 5 * period && Math.abs(dx) < width * 0.38 && (v + 1000 * period) % period < lineHeight
      const value = ink ? 15 : 248
      pixels.push([value, value, value, 255])
    }
  }
  return pngFromPixels(width, height, pixels, 6)
}

const POSTERIZE_FIXTURE = [
  [10, 127, 255, 255],
  [250, 0, 200, 0],
  [100, 150, 200, 153],
]

test.describe('B30 image toolkit', () => {
  test('responsive-pack produces real encoded widths, verified MIME, safe ZIP and matching picture/srcset HTML without upscaling', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/responsive-pack?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, RESP_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Responsive image pack')
    await expect(page.locator('.tk-note')).toContainText('Widths above the source are skipped')
    await expect(page.getByTestId('resp-widths')).toHaveValue('320, 640, 960')
    await expect(page.getByTestId('resp-format')).toHaveValue('png')

    await page.getByTestId('resp-widths').fill('8, 2, 4, 16')
    await page.getByTestId('resp-file-input').setInputFiles({
      name: 'My "photo" ../../evil.png',
      mimeType: 'image/png',
      buffer: splitFixture(),
    })
    await page.getByTestId('resp-process').click()
    await expect(page.getByTestId('resp-result')).toContainText('My-photo-evil-responsive.zip', { timeout: 30_000 })
    await expect(page.getByTestId('resp-summary')).toHaveText('3 widths · 2–8w · PNG')
    await expect(page.getByTestId('resp-skipped')).toHaveText('Skipped widths above source (no upscaling): 16 px')
    await expect(page.getByTestId('resp-html')).toContainText('srcset="My-photo-evil-2w.png 2w, My-photo-evil-4w.png 4w, My-photo-evil-8w.png 8w"')
    const zip = await downloadBytes(page, 'resp-download-zip', /^My-photo-evil-responsive\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual([
      'My-photo-evil-2w.png',
      'My-photo-evil-4w.png',
      'My-photo-evil-8w.png',
      'My-photo-evil-responsive.html',
    ])
    for (const name of Object.keys(entries)) {
      expect(name).toMatch(/^[A-Za-z0-9_-]+(?:-\d+w\.png|-responsive\.html)$/)
      expect(name).not.toContain('..')
      expect(name).not.toContain('/')
    }
    const png2 = pngPixels(Buffer.from(entries['My-photo-evil-2w.png']))
    expect([png2.width, png2.height]).toEqual([2, 1])
    expect(pixelAt(png2, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixelAt(png2, 1, 0)).toEqual([0, 0, 255, 255])
    const png4 = pngPixels(Buffer.from(entries['My-photo-evil-4w.png']))
    expect([png4.width, png4.height]).toEqual([4, 2])
    expect(pixelAt(png4, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixelAt(png4, 3, 1)).toEqual([0, 0, 255, 255])
    const png8 = pngPixels(Buffer.from(entries['My-photo-evil-8w.png']))
    expect([png8.width, png8.height]).toEqual([8, 4])
    expect(Buffer.from(entries['My-photo-evil-8w.png']).includes(Buffer.from('tEXt'))).toBe(false)
    const html = Buffer.from(entries['My-photo-evil-responsive.html']).toString('utf8')
    expect(html).toContain('<picture>')
    expect(html).toContain('<source type="image/png"')
    expect(html).toContain('src="My-photo-evil-8w.png"')
    expect(html).toContain('width="8" height="4"')
    expect(html).not.toContain('../')
    expect(html).not.toContain('onerror=')
    const htmlDownload = await downloadBytes(page, 'resp-download-html', /^My-photo-evil-responsive\.html$/)
    expect(htmlDownload.bytes.toString('utf8')).toBe(html)

    // No requested width fits: explicit RESP-1005, never an upscale.
    await page.getByTestId('resp-widths').fill('16')
    await page.getByTestId('resp-process').click()
    await expect(page.getByTestId('resp-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgResponsivePack!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'RESP-1005' } } })
    expect(await page.evaluate(() => window.memejpgResponsivePack!.v1.configure({ widths: [], format: 'gif', quality: 2 }))).toMatchObject({
      ok: true,
      value: {
        config: { widths: [16], format: 'png', quality: 0.85 },
        warnings: [
          { field: 'widths', reason: 'expected-1-8-distinct-integers-1-4096' },
          { field: 'format', reason: 'expected-png-jpeg-or-webp' },
          { field: 'quality', reason: 'expected-number-0.1-1' },
        ],
      },
    })

    // Actual JPEG encoder path: verify magic bytes and decoded dimensions.
    await page.evaluate(() => window.memejpgResponsivePack!.v1.configure({ widths: [4], format: 'jpeg', quality: 0.8 }))
    await page.getByTestId('resp-process').click()
    await expect(page.getByTestId('resp-summary')).toHaveText('1 widths · 4–4w · JPEG', { timeout: 30_000 })
    const jpegZip = await downloadBytes(page, 'resp-download-zip', /^My-photo-evil-responsive\.zip$/)
    const jpegEntries = unzipSync(new Uint8Array(jpegZip.bytes))
    const jpegBytes = Buffer.from(jpegEntries['My-photo-evil-4w.jpg'])
    expect(jpegBytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))).toBe(true)
    expect(await imageSizeFromBytes(page, jpegBytes, 'image/jpeg')).toEqual({ width: 4, height: 2 })
    const jpegHtml = Buffer.from(jpegEntries['My-photo-evil-responsive.html']).toString('utf8')
    expect(jpegHtml).toContain('<source type="image/jpeg"')
    expect(jpegHtml).toContain('width="4" height="2"')

    // Cancellation.
    await page.getByTestId('resp-clear-files').click()
    await page.evaluate(() => window.memejpgResponsivePack!.v1.configure({ widths: [16, 32, 64, 128, 256, 512], format: 'png', quality: 0.85 }))
    await page.getByTestId('resp-file-input').setInputFiles({ name: 'cancel-resp.png', mimeType: 'image/png', buffer: solidPng(512, 512, [40, 80, 120, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgResponsivePack!.v1
      const started = await api.process()
      if (!started.ok || !started.value) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelled.started.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.started.ok || !cancelled.started.value) return
    await waitForJob(page, RESP_API, cancelled.started.value.jobId, 'cancelled')
  })

  test('deskew estimates positive/negative text-line skew, reports direction/confidence, rejects blank auto and supports manual fallback', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/deskew?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, DESKEW_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Auto deskew scan')
    await expect(page.locator('.tk-note')).toContainText('Positive angles mean text slopes downward to the right')
    await expect(page.getByTestId('deskew-auto')).toBeChecked()
    await expect(page.getByTestId('deskew-angle')).toHaveValue('0')
    await expect(page.getByTestId('deskew-background')).toHaveValue('#ffffff')

    await page.getByTestId('deskew-file-input').setInputFiles({ name: 'scan-pos.png', mimeType: 'image/png', buffer: textLinesPng(320, 200, 7) })
    await page.getByTestId('deskew-process').click()
    await expect(page.getByTestId('deskew-result')).toContainText('scan-pos-deskewed.png', { timeout: 30_000 })
    await expect(page.getByTestId('deskew-summary')).toContainText('clockwise')
    await expect(page.getByTestId('deskew-summary')).toContainText('confidence')
    await expect(page.getByTestId('deskew-preview')).toBeVisible()
    const started = await page.evaluate(async () => {
      const api = window.memejpgDeskew!.v1
      const job = await api.process()
      if (!job.ok || !job.value) return null
      return job.value.jobId
    })
    expect(started).not.toBeNull()
    const positiveJob = await waitForJob(page, DESKEW_API, started!)
    const positiveReport = (positiveJob?.results?.[0] as { deskew?: Record<string, unknown> } | undefined)?.deskew
    expect(positiveReport).toMatchObject({ skewDirection: 'clockwise', correctionDirection: 'counter-clockwise', mode: 'auto' })
    expect(Math.abs(Number(positiveReport?.skewAngle) - 7)).toBeLessThan(0.7)
    expect(Number(positiveReport?.confidence)).toBeGreaterThan(0.15)
    expect(Number(positiveReport?.width)).toBeGreaterThan(320)
    const posPng = await downloadBytes(page, 'deskew-download', /^scan-pos-deskewed\.png$/)
    const posImage = pngPixels(posPng.bytes)
    expect(posImage.width).toBeGreaterThan(320)
    expect(posImage.height).toBeGreaterThan(200)
    expect(posImage.data.every((value, index) => (index % 4 === 3 ? value === 255 : true))).toBe(true)
    expect(posPng.bytes.includes(Buffer.from('tEXt'))).toBe(false)

    await page.getByTestId('deskew-clear-files').click()
    await page.getByTestId('deskew-file-input').setInputFiles({ name: 'scan-neg.png', mimeType: 'image/png', buffer: textLinesPng(320, 200, -6) })
    await page.getByTestId('deskew-process').click()
    await expect(page.getByTestId('deskew-summary')).toContainText('counter-clockwise', { timeout: 30_000 })
    const negRun = await page.evaluate(async () => {
      const api = window.memejpgDeskew!.v1
      const job = await api.process()
      return job.ok && job.value ? job.value.jobId : ''
    })
    const negJob = await waitForJob(page, DESKEW_API, negRun)
    const negReport = (negJob?.results?.[0] as { deskew?: Record<string, unknown> } | undefined)?.deskew
    expect(negReport).toMatchObject({ skewDirection: 'counter-clockwise', correctionDirection: 'clockwise', mode: 'auto' })
    expect(Math.abs(Number(negReport?.skewAngle) + 6)).toBeLessThan(0.7)

    // Blank page: auto mode must explicitly fail; manual fallback then works.
    await page.getByTestId('deskew-clear-files').click()
    await page.getByTestId('deskew-file-input').setInputFiles({ name: 'blank.png', mimeType: 'image/png', buffer: solidPng(120, 80, [255, 255, 255, 255]) })
    await page.getByTestId('deskew-process').click()
    await expect(page.getByTestId('deskew-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgDeskew!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'DESKEW-1005', message: expect.stringContaining('auto=false') } },
    })
    await page.getByTestId('deskew-auto').uncheck()
    await page.getByTestId('deskew-angle').fill('3.5')
    await page.getByTestId('deskew-process').click()
    await expect(page.getByTestId('deskew-result')).toContainText('blank-deskewed.png', { timeout: 30_000 })
    await expect(page.getByTestId('deskew-summary')).toHaveText('3.50° · clockwise · confidence 100%')

    // Invalid angle + cancellation.
    await page.getByTestId('deskew-angle').fill('46')
    await page.getByTestId('deskew-process').click()
    await expect(page.getByTestId('deskew-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgDeskew!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DESKEW-1001' } } })
    await page.getByTestId('deskew-angle').fill('0')
    await page.getByTestId('deskew-clear-files').click()
    await page.getByTestId('deskew-file-input').setInputFiles({ name: 'cancel-deskew.png', mimeType: 'image/png', buffer: textLinesPng(512, 384, 5) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgDeskew!.v1
      const startedJob = await api.process()
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, DESKEW_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('posterize applies independent 2–8 channel levels, preserves alpha, clears hidden RGB and rejects invalid levels/cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/posterize?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, POSTERIZE_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Posterize')
    await expect(page.locator('.tk-note')).toContainText('Independent per-channel posterization')
    await expect(page.locator('.tk-note')).toContainText('no dithering, thresholding or two-color mapping is applied.')
    await expect(page.getByTestId('posterize-levels')).toHaveValue('4')

    await page.getByTestId('posterize-file-input').setInputFiles({
      name: 'levels.png',
      mimeType: 'image/png',
      buffer: pngFromPixels(3, 1, POSTERIZE_FIXTURE),
    })
    await page.getByTestId('posterize-process').click()
    await expect(page.getByTestId('posterize-result')).toContainText('levels-posterized.png', { timeout: 30_000 })
    await expect(page.getByTestId('posterize-result')).toContainText('3 × 1')
    await expect(page.getByTestId('posterize-summary')).toHaveText('4 levels · 3×1')
    await expect(page.getByTestId('posterize-preview')).toBeVisible()
    const out = await downloadBytes(page, 'posterize-download', /^levels-posterized\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    const image = pngPixels(out.bytes)
    expect([image.width, image.height]).toEqual([3, 1])
    expect(pixelAt(image, 0, 0)).toEqual([0, 85, 255, 255])
    expect(pixelAt(image, 1, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(image, 2, 0)).toEqual([85, 170, 170, 153])

    await page.getByTestId('posterize-levels').fill('2')
    await page.getByTestId('posterize-process').click()
    await expect(page.getByTestId('posterize-summary')).toHaveText('2 levels · 3×1', { timeout: 30_000 })
    const level2 = pngPixels((await downloadBytes(page, 'posterize-download', /^levels-posterized\.png$/)).bytes)
    expect(pixelAt(level2, 0, 0)).toEqual([0, 0, 255, 255])
    expect(await page.evaluate(() => window.memejpgPosterize!.v1.configure({ levels: 9 }))).toMatchObject({
      ok: true,
      value: { config: { levels: 2 }, warnings: [{ field: 'levels', reason: 'expected-integer-2-8' }] },
    })
    await page.getByTestId('posterize-levels').fill('9')
    await page.getByTestId('posterize-process').click()
    await expect(page.getByTestId('posterize-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgPosterize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'POSTERIZE-1001' } } })

    await page.getByTestId('posterize-clear-files').click()
    await page.getByTestId('posterize-file-input').setInputFiles({ name: 'cancel-posterize.png', mimeType: 'image/png', buffer: solidPng(512, 512, [100, 150, 200, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgPosterize!.v1
      const startedJob = await api.process({ config: { levels: 4 } })
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (!cancelled.startedJob.ok || !cancelled.startedJob.value) return
    await waitForJob(page, POSTERIZE_API, cancelled.startedJob.value.jobId, 'cancelled')
  })

  test('B30 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'responsive-pack', api: RESP_API, prefix: 'resp', title: 'Responsive image pack', apiPrefix: 'RESP', zh: '响应式图片套图', entry: /ResponsivePackView/ },
      { slug: 'deskew', api: DESKEW_API, prefix: 'deskew', title: 'Auto deskew scan', apiPrefix: 'DESKEW', zh: '扫描件自动纠偏', entry: /DeskewView/ },
      { slug: 'posterize', api: POSTERIZE_API, prefix: 'posterize', title: 'Posterize', apiPrefix: 'POSTERIZE', zh: '色调分离/海报化', entry: /PosterizeView/ },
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
      if (route.slug === 'responsive-pack') await expect(page.getByTestId('resp-api-example')).toContainText('resp-file-input')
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
        await expect(page.locator('.tk-note')).not.toContainText(/responsive\.|deskew\.|posterize\./)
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
