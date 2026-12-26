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

async function compareSlicesWithSource(
  page: Page,
  sourcePng: Buffer,
  slices: Array<{ bytes: Buffer; height: number }>,
): Promise<{ mismatches: number; totalRows: number; sourceHeight: number }> {
  return page.evaluate(
    async ({ sourceBase64, slices }: { sourceBase64: string; slices: Array<{ base64: string; height: number }> }) => {
      async function decode(base64: string) {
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
        return { width: image.width, height: image.height, data: image.data }
      }
      const source = await decode(sourceBase64)
      let row = 0
      let mismatches = 0
      for (const slice of slices) {
        const out = await decode(slice.base64)
        if (out.width !== source.width || out.height !== slice.height) mismatches += 1
        for (let y = 0; y < Math.min(out.height, slice.height); y += 1) {
          const sourceY = row + y
          if (sourceY >= source.height) {
            mismatches += 1
            continue
          }
          for (let x = 0; x < source.width; x += 1) {
            for (let c = 0; c < 4; c += 1) {
              if (out.data[(y * out.width + x) * 4 + c] !== source.data[(sourceY * source.width + x) * 4 + c]) {
                mismatches += 1
              }
            }
          }
        }
        row += out.height
      }
      return { mismatches, totalRows: row, sourceHeight: source.height }
    },
    { sourceBase64: sourcePng.toString('base64'), slices: slices.map((slice) => ({ base64: slice.bytes.toString('base64'), height: slice.height })) },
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

interface RenameTiffOptions {
  make?: string
  dateTime?: string
  dateOriginal?: string
  offsetOriginal?: string
  dateDigitized?: string
  offsetDigitized?: string
}

function buildRenameTiff(options: RenameTiffOptions): Buffer {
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
  const exifEntries: Array<{ tag: number; value: string }> = []
  if (options.dateOriginal) exifEntries.push({ tag: 0x9003, value: options.dateOriginal })
  if (options.dateDigitized) exifEntries.push({ tag: 0x9004, value: options.dateDigitized })
  if (options.offsetOriginal) exifEntries.push({ tag: 0x9011, value: options.offsetOriginal })
  if (options.offsetDigitized) exifEntries.push({ tag: 0x9012, value: options.offsetDigitized })
  const ifd0Count = 2 + (options.dateTime ? 1 : 0) + (exifEntries.length > 0 ? 1 : 0)
  bytes.push(...u16le(ifd0Count))
  const makePatch = putAscii(0x010f, options.make ?? 'RenameCam')
  bytes.push(...u16le(0x0112), ...u16le(3), ...u32le(1), ...u16le(6), ...u16le(0))
  let dateTimePatch = -1
  if (options.dateTime) dateTimePatch = putAscii(0x0132, options.dateTime)
  let exifPatch = -1
  if (exifEntries.length > 0) {
    bytes.push(...u16le(0x8769), ...u16le(4), ...u32le(1))
    exifPatch = bytes.length
    bytes.push(...u32le(0))
  }
  bytes.push(...u32le(0))
  pad()
  setU32(makePatch, bytes.length)
  bytes.push(...asciiZ(options.make ?? 'RenameCam'))
  pad()
  if (dateTimePatch >= 0) {
    setU32(dateTimePatch, bytes.length)
    bytes.push(...asciiZ(options.dateTime!))
    pad()
  }
  if (exifPatch >= 0) {
    setU32(exifPatch, bytes.length)
    bytes.push(...u16le(exifEntries.length))
    const patches: Array<{ patch: number; value: string }> = []
    for (const entry of exifEntries) {
      patches.push({ patch: putAscii(entry.tag, entry.value), value: entry.value })
    }
    bytes.push(...u32le(0))
    pad()
    for (const item of patches) {
      setU32(item.patch, bytes.length)
      bytes.push(...asciiZ(item.value))
      pad()
    }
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
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/jpeg', 0.9))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let text = ''
    for (const byte of bytes) text += String.fromCharCode(byte)
    return btoa(text)
  })
  return Buffer.from(base64, 'base64')
}

function injectExif(jpeg: Buffer, tiff: Buffer): Buffer {
  const app1 = jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]))
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)])
}

test.describe('B7 image toolkit', () => {
  test('EXIF rename exports only renamed ZIP copies with deterministic collisions and honest time labels', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/exif-rename?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgExifRename')
    await expect(page.locator('.toolkit-head h1')).toContainText('EXIF Date Batch Rename')
    await expect(page.locator('.tk-note')).toContainText(/mtime\/local/i)
    expect(await page.evaluate(() => window.memejpgExifRename!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'exif-rename',
        input: { formats: ['JPEG'], maxFiles: 50, maxFileBytes: 33_554_432, maxTotalBytes: 209_715_200 },
        output: { formats: ['application/zip'] },
        originalFilesUnchanged: true,
      },
    })
    expect(
      await page.evaluate(() => window.memejpgExifRename!.v1.configure({ prefix: 'a/b?', includeOriginalName: 'yes' })),
    ).toMatchObject({
      ok: true,
      value: {
        config: { prefix: 'a_b_', includeOriginalName: true },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'prefix' }),
          expect.objectContaining({ field: 'includeOriginalName' }),
        ]),
      },
    })

    const base = await canvasJpeg(page)
    const plain = await canvasJpeg(page)
    const files = [
      { name: 'alpha.jpg', mimeType: 'image/jpeg', buffer: injectExif(base, buildRenameTiff({ dateOriginal: '2026:12:26 10:15:00', offsetOriginal: '+08:00' })) },
      { name: 'local.jpg', mimeType: 'image/jpeg', buffer: injectExif(base, buildRenameTiff({ dateOriginal: '2026:12:26 10:15:00' })) },
      { name: 'digit.jpg', mimeType: 'image/jpeg', buffer: injectExif(base, buildRenameTiff({ dateDigitized: '2026:01:02 03:04:05', offsetDigitized: '-05:00' })) },
      { name: 'modified.jpg', mimeType: 'image/jpeg', buffer: injectExif(base, buildRenameTiff({ dateTime: '2025:05:06 07:08:09' })) },
      { name: 'dup.jpg', mimeType: 'image/jpeg', buffer: injectExif(base, buildRenameTiff({ dateOriginal: '2026:12:26 10:15:00' })) },
      { name: 'dup.jpg', mimeType: 'image/jpeg', buffer: injectExif(base, buildRenameTiff({ dateOriginal: '2026:12:26 10:15:00' })) },
      { name: 'nometa.jpg', mimeType: 'image/jpeg', buffer: plain },
    ]
    await page.getByTestId('rename-file-input').setInputFiles(files)
    await expect(page.getByTestId('rename-file-count')).toContainText('7')
    await page.getByTestId('rename-prefix').fill('trip')
    await page.getByTestId('rename-process').click()
    await expect(page.getByTestId('rename-result')).toContainText(/renamed-photos-\d{8}\.zip/)
    await expect(page.getByTestId('rename-summary')).toContainText('7 files · 1 file-time fallback')
    const table = page.getByTestId('rename-table')
    for (const expected of [
      'trip-20261226-101500+0800-alpha.jpg',
      'trip-20261226-101500-local-local.jpg',
      'trip-20260102-030405-digitized-0500-digit.jpg',
      'trip-20250506-070809-modified-local-modified.jpg',
      'trip-20261226-101500-local-dup.jpg',
      'trip-20261226-101500-local-dup-2.jpg',
    ]) {
      await expect(table).toContainText(expected)
    }
    await expect(table).toContainText(/trip-mtime-\d{8}-\d{6}-nometa\.jpg/)

    const zip = await downloadBytes(page, 'rename-download', /^renamed-photos-\d{8}\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    const names = Object.keys(entries)
    expect(names).toHaveLength(7)
    const mtimeName = names.find((name) => /^trip-mtime-\d{8}-\d{6}-nometa\.jpg$/.test(name))
    expect(mtimeName).toBeTruthy()
    const byTarget: Record<string, Buffer> = {
      'trip-20261226-101500+0800-alpha.jpg': files[0].buffer,
      'trip-20261226-101500-local-local.jpg': files[1].buffer,
      'trip-20260102-030405-digitized-0500-digit.jpg': files[2].buffer,
      'trip-20250506-070809-modified-local-modified.jpg': files[3].buffer,
      'trip-20261226-101500-local-dup.jpg': files[4].buffer,
      'trip-20261226-101500-local-dup-2.jpg': files[5].buffer,
      [mtimeName!]: files[6].buffer,
    }
    for (const [name, expected] of Object.entries(byTarget)) {
      expect(Buffer.from(entries[name]).equals(expected), `${name} bytes must be the original copy`).toBe(true)
    }

    // Versioned API result metadata exposes source/timezone facts honestly.
    await page.evaluate(() => window.memejpgExifRename!.v1.configure({ prefix: 'trip', includeOriginalName: true }))
    const started = await page.evaluate(() => window.memejpgExifRename!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const job = await waitForJob(page, 'memejpgExifRename', started.value.jobId)
    const meta = job?.results?.[0] as { entries: Array<Record<string, unknown>> } | undefined
    const entryList = meta?.entries ?? []
    expect(entryList.find((entry) => entry.originalName === 'alpha.jpg')).toMatchObject({
      targetName: 'trip-20261226-101500+0800-alpha.jpg',
      source: 'exif-original',
      timeZone: '+08:00',
      timeZoneKnown: true,
    })
    expect(entryList.find((entry) => entry.originalName === 'local.jpg')).toMatchObject({
      targetName: 'trip-20261226-101500-local-local.jpg',
      source: 'exif-original',
      timeZone: null,
      timeZoneKnown: false,
    })
    expect(entryList.find((entry) => entry.originalName === 'digit.jpg')).toMatchObject({
      source: 'exif-digitized',
      timeZone: '-05:00',
      timeZoneKnown: true,
    })
    expect(entryList.find((entry) => entry.originalName === 'modified.jpg')).toMatchObject({
      source: 'exif-modified',
      timeZoneKnown: false,
    })
    expect(entryList.find((entry) => entry.originalName === 'nometa.jpg')).toMatchObject({
      source: 'file-mtime',
      timeZone: null,
      timeZoneKnown: false,
    })

    // A .jpg container that is not a real JPEG fails explicitly with RENAME-1003.
    await page.getByTestId('rename-clear-files').click()
    const png = await canvasPng(page, 4, 4, '#ff0000')
    await page.getByTestId('rename-file-input').setInputFiles({ name: 'fake.jpg', mimeType: 'image/jpeg', buffer: png })
    await page.getByTestId('rename-process').click()
    await expect(page.getByTestId('rename-error')).toBeVisible()
    expect(await page.evaluate(() => window.memejpgExifRename!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'RENAME-1003' } },
    })
  })

  test('long image slicer emits consecutive full-width slices, exact tail, no lost rows, ZIP/parts, JPEG, limits and cancel', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/long-image-slice?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgLongImageSlice')
    await expect(page.locator('.toolkit-head h1')).toContainText('Long Image Slicer')
    await expect(page.locator('.tk-note')).toContainText(/no lost/i)
    expect(await page.evaluate(() => window.memejpgLongImageSlice!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'long-image-slice',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png', 'image/jpeg', 'application/zip'] },
        formats: ['png', 'jpeg'],
        limits: {
          maxSlices: 50,
          minSliceHeight: 64,
          maxSliceHeight: 4096,
          maxInputEdge: 16_384,
          maxInputPixels: 24_000_000,
          maxOutputEdge: 8192,
          maxOutputPixels: 16_777_216,
        },
      },
    })
    expect(
      await page.evaluate(() => window.memejpgLongImageSlice!.v1.configure({ height: 1, format: 'bmp' })),
    ).toMatchObject({
      ok: true,
      value: {
        config: { height: 64, format: 'png' },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'height' }),
          expect.objectContaining({ field: 'format' }),
        ]),
      },
    })

    const width = 4
    const height = 250
    const pixels = Array.from({ length: width * height }, (_, index) => {
      const y = Math.floor(index / width)
      return [y, 255 - y, (y * 7) % 256, 255]
    })
    const source = await canvasPngPixels(page, width, height, pixels)
    await page.getByTestId('longslice-file-input').setInputFiles({ name: 'long.png', mimeType: 'image/png', buffer: source })
    await setRange(page, 'longslice-height', 100)
    expect(await page.evaluate(() => window.memejpgLongImageSlice!.v1.getConfig())).toMatchObject({ ok: true, value: { height: 100, format: 'png' } })
    await page.getByTestId('longslice-process').click()
    await expect(page.getByTestId('longslice-result')).toContainText('3 slices · 4×250 · tail 50 px')
    await expect(page.getByTestId('longslice-preview')).toBeVisible()
    await expect(page.getByTestId('longslice-row-0')).toContainText('long-slice-01.png')
    await expect(page.getByTestId('longslice-row-1')).toContainText('long-slice-02.png')
    await expect(page.getByTestId('longslice-row-2')).toContainText('long-slice-03.png')
    const zip = await downloadBytes(page, 'longslice-download-zip', /^long-slices\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual(['long-slice-01.png', 'long-slice-02.png', 'long-slice-03.png'])
    const sliceBuffers = ['long-slice-01.png', 'long-slice-02.png', 'long-slice-03.png'].map((name) => Buffer.from(entries[name]))
    expect(sliceBuffers[0].subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(sliceBuffers[0].includes(Buffer.from('tEXt'))).toBe(false)
    const comparison = await compareSlicesWithSource(page, source, [
      { bytes: sliceBuffers[0], height: 100 },
      { bytes: sliceBuffers[1], height: 100 },
      { bytes: sliceBuffers[2], height: 50 },
    ])
    expect(comparison).toEqual({ mismatches: 0, totalRows: 250, sourceHeight: 250 })
    const lastPart = await downloadBytes(page, 'longslice-download-2', /^long-slice-03\.png$/)
    expect(lastPart.bytes.equals(sliceBuffers[2])).toBe(true)
    expect(await samplePngPixel(page, lastPart.bytes, 0, 49)).toEqual([249, 6, (249 * 7) % 256, 255])

    // JPEG output with an exact multiple (2 × 125 rows, no extra empty tail).
    await page.evaluate(() => window.memejpgLongImageSlice!.v1.configure({ height: 125, format: 'jpeg' }))
    const jpegStart = await page.evaluate(() => window.memejpgLongImageSlice!.v1.process())
    expect(jpegStart.ok).toBe(true)
    if (!jpegStart.ok) return
    const jpegJob = await waitForJob(page, 'memejpgLongImageSlice', jpegStart.value.jobId)
    expect(jpegJob?.results?.[0]).toMatchObject({
      format: 'jpeg',
      sliceHeight: 125,
      sliceCount: 2,
      tailHeight: 125,
      tiles: [
        expect.objectContaining({ name: 'long-slice-01.jpg', width: 4, height: 125 }),
        expect.objectContaining({ name: 'long-slice-02.jpg', width: 4, height: 125 }),
      ],
    })

    // >50 slices is rejected with LONGSLICE-1004.
    await page.getByTestId('longslice-clear-files').click()
    const tall = await canvasPng(page, 16, 4096, '#123456')
    await page.getByTestId('longslice-file-input').setInputFiles({ name: 'tall.png', mimeType: 'image/png', buffer: tall })
    await page.evaluate(() => window.memejpgLongImageSlice!.v1.configure({ height: 64, format: 'png' }))
    await page.getByTestId('longslice-process').click()
    await expect(page.getByTestId('longslice-error')).toBeVisible()
    expect(await page.evaluate(() => window.memejpgLongImageSlice!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'LONGSLICE-1004' } },
    })

    // Cancel during a multi-slice job leaves it cancelled with no failures.
    await page.getByTestId('longslice-clear-files').click()
    const cancelPng = await canvasPng(page, 1000, 3000, '#654321')
    await page.getByTestId('longslice-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: cancelPng })
    const cancelStart = await page.evaluate(() => window.memejpgLongImageSlice!.v1.process())
    expect(cancelStart.ok).toBe(true)
    if (!cancelStart.ok) return
    const cancelled = await page.evaluate((jobId) => window.memejpgLongImageSlice!.v1.cancel({ jobId }), cancelStart.value.jobId)
    expect(cancelled).toEqual({ ok: true, value: { cancelled: true } })
    const cancelledJob = await waitForJob(page, 'memejpgLongImageSlice', cancelStart.value.jobId, 'cancelled')
    expect(cancelledJob?.failures ?? []).toEqual([])

    // Corrupt image fails explicitly with LONGSLICE-1002.
    await page.getByTestId('longslice-clear-files').click()
    await page.getByTestId('longslice-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgLongImageSlice!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgLongImageSlice', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgLongImageSlice!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'LONGSLICE-1002' } },
    })
    await expect(page.getByTestId('longslice-error')).toBeVisible()
  })

  test('RGB split exports three independent grayscale PNGs with true alpha semantics, ZIP and errors', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/rgb-split?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgRgbSplit')
    await expect(page.locator('.toolkit-head h1')).toContainText('RGB Channel Split')
    await expect(page.locator('.tk-note')).toContainText(/alpha/i)
    expect(await page.evaluate(() => window.memejpgRgbSplit!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'rgb-split',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png', 'application/zip'], maxPixels: 16_777_216, maxEdge: 8192 },
        channels: ['red', 'green', 'blue'],
        alphaPreserved: true,
      },
    })
    const source = await canvasPngPixels(page, 4, 1, [
      [200, 100, 50, 255],
      [10, 20, 30, 0],
      [255, 0, 128, 128],
      [0, 255, 0, 64],
    ])
    await page.getByTestId('split-file-input').setInputFiles({ name: 'colors.png', mimeType: 'image/png', buffer: source })
    await page.getByTestId('split-process').click()
    await expect(page.getByTestId('split-result')).toContainText('colors-rgb-channels.zip')
    await expect(page.getByTestId('split-summary')).toContainText('3 channels · 4×1 · 1 clear · 2 partial alpha')
    await expect(page.getByTestId('split-preview')).toBeVisible()
    await expect(page.getByTestId('split-row-0')).toContainText('colors-red.png')
    await expect(page.getByTestId('split-row-1')).toContainText('colors-green.png')
    await expect(page.getByTestId('split-row-2')).toContainText('colors-blue.png')

    const red = await downloadBytes(page, 'split-download-0', /^colors-red\.png$/)
    const green = await downloadBytes(page, 'split-download-1', /^colors-green\.png$/)
    const blue = await downloadBytes(page, 'split-download-2', /^colors-blue\.png$/)
    for (const [channel, expectedGray] of [[red, 200], [green, 100], [blue, 50]] as const) {
      expect(channel.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
      expect(channel.bytes.includes(Buffer.from('tEXt'))).toBe(false)
      expect(channel.bytes.includes(Buffer.from('eXIf'))).toBe(false)
      expect(await samplePngPixel(page, channel.bytes, 0, 0)).toEqual([expectedGray, expectedGray, expectedGray, 255])
      expect((await samplePngPixel(page, channel.bytes, 1, 0))[3]).toBe(0)
      expect((await samplePngPixel(page, channel.bytes, 2, 0))[3]).toBe(128)
      expect((await samplePngPixel(page, channel.bytes, 3, 0))[3]).toBe(64)
    }
    const redPartial = await samplePngPixel(page, red.bytes, 2, 0)
    const greenPartial = await samplePngPixel(page, green.bytes, 2, 0)
    const bluePartial = await samplePngPixel(page, blue.bytes, 2, 0)
    expect(redPartial.slice(0, 3).every((value) => Math.abs(value - 255) <= 4)).toBe(true)
    expect(greenPartial.slice(0, 3)).toEqual([0, 0, 0])
    expect(bluePartial.slice(0, 3).every((value) => Math.abs(value - 128) <= 4)).toBe(true)
    const greenThird = await samplePngPixel(page, green.bytes, 3, 0)
    expect(greenThird.slice(0, 3).every((value) => Math.abs(value - 255) <= 4)).toBe(true)

    const zip = await downloadBytes(page, 'split-download-zip', /^colors-rgb-channels\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual(['colors-blue.png', 'colors-green.png', 'colors-red.png'])
    expect(Buffer.from(entries['colors-red.png']).equals(red.bytes)).toBe(true)
    expect(Buffer.from(entries['colors-green.png']).equals(green.bytes)).toBe(true)
    expect(Buffer.from(entries['colors-blue.png']).equals(blue.bytes)).toBe(true)

    await page.getByTestId('split-clear-files').click()
    await page.getByTestId('split-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgRgbSplit!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgRgbSplit', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgRgbSplit!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'RGB-1002' } },
    })
    await expect(page.getByTestId('split-error')).toBeVisible()
  })

  test('B7 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['exif-rename', 'EXIF Date Batch Rename', 'memejpgExifRename', 'rename', 'RENAME'],
      ['long-image-slice', 'Long Image Slicer', 'memejpgLongImageSlice', 'longslice', 'LONGSLICE'],
      ['rgb-split', 'RGB Channel Split', 'memejpgRgbSplit', 'split', 'RGB'],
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
    for (const title of ['EXIF Date Batch Rename', 'Long Image Slicer', 'RGB Channel Split']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['exif-rename', 'long-image-slice', 'rgb-split']) {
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

  test('B7 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['exif-rename', 'memejpgExifRename'],
      ['long-image-slice', 'memejpgLongImageSlice'],
      ['rgb-split', 'memejpgRgbSplit'],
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
    await page.goto('/tools/exif-rename?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('按 EXIF 拍摄时间批量重命名')
    await expect(page.locator('.tk-note')).toContainText('mtime/local')
    await page.goto('/tools/long-image-slice?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('长图等宽分片')
    await expect(page.locator('.tk-note')).toContainText('不丢行不重行')
    await page.goto('/tools/rgb-split?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('RGB 通道拆分')
    await expect(page.locator('.tk-note')).toContainText('保留源 alpha')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
