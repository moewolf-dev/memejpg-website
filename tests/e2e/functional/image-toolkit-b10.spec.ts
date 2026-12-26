import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { unzipSync } from 'fflate'
import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'
import { parseImageMetadata, verifyJpegCopyright } from '../../../sub/image-toolkit/core/exif'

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

async function setRange(page: Page, testId: string, value: number): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = String(next)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

function textBytes(text: string): number[] {
  return Array.from(text).map((char) => char.charCodeAt(0))
}

function jpegSegment(marker: number, payload: Buffer): Buffer {
  const head = Buffer.alloc(4)
  head[0] = 0xff
  head[1] = marker
  head.writeUInt16BE(payload.length + 2, 2)
  return Buffer.concat([head, payload])
}

function buildCopyrightTiff(options: { withGps?: boolean; artist?: string; copyright?: string } = {}): Buffer {
  const { withGps = true, artist = 'Old Artist', copyright = 'Old Copyright' } = options
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const u16 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff)
  const u32 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
  const str = (value: string) => { bytes.push(...textBytes(value), 0) }
  const pad = () => { if (bytes.length % 2) bytes.push(0) }
  const patch = (at: number, value: number) => {
    bytes[at] = value & 0xff
    bytes[at + 1] = (value >>> 8) & 0xff
    bytes[at + 2] = (value >>> 16) & 0xff
    bytes[at + 3] = (value >>> 24) & 0xff
  }
  u16(4 + (withGps ? 1 : 0))
  u16(0x010f); u16(2); u32(8)
  const makePatch = bytes.length
  u32(0)
  u16(0x0112); u16(3); u32(1); u16(6); u16(0)
  u16(0x013b); u16(2); u32(artist.length + 1)
  const artistPatch = bytes.length
  u32(0)
  u16(0x8298); u16(2); u32(copyright.length + 1)
  const copyrightPatch = bytes.length
  u32(0)
  let gpsPatch = -1
  if (withGps) {
    u16(0x8825); u16(4); u32(1)
    gpsPatch = bytes.length
    u32(0)
  }
  u32(0)
  pad()
  patch(makePatch, bytes.length); str('TestCam'); pad()
  patch(artistPatch, bytes.length); str(artist); pad()
  patch(copyrightPatch, bytes.length); str(copyright); pad()
  if (withGps) {
    patch(gpsPatch, bytes.length)
    u16(4)
    u16(0x0001); u16(2); u32(2); bytes.push(78, 0, 0, 0)
    u16(0x0002); u16(5); u32(3)
    const latPatch = bytes.length
    u32(0)
    u16(0x0003); u16(2); u32(2); bytes.push(69, 0, 0, 0)
    u16(0x0004); u16(5); u32(3)
    const lonPatch = bytes.length
    u32(0)
    u32(0)
    pad()
    patch(latPatch, bytes.length)
    for (const [n, d] of [[39, 1], [54, 1], [26, 1]]) { u32(n); u32(d) }
    patch(lonPatch, bytes.length)
    for (const [n, d] of [[116, 1], [23, 1], [29, 1]]) { u32(n); u32(d) }
    pad()
  }
  return Buffer.from(bytes)
}

function injectExif(jpeg: Buffer, tiff: Buffer): Buffer {
  const app1 = jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]))
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)])
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

test.describe('B10 image toolkit', () => {
  test('EXIF copyright writer changes only Artist/Copyright, preserves GPS/other metadata, verifies bytes and never re-encodes', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/exif-copyright?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgExifCopyright')
    await expect(page.locator('.toolkit-head h1')).toContainText('Write Artist & Copyright EXIF')
    await expect(page.locator('.toolkit-head p')).toContainText(/Write only Artist\/Copyright/i)
    expect(await page.evaluate(() => window.memejpgExifCopyright!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'exif-copyright',
        input: { formats: ['JPEG'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/jpeg'] },
        tags: ['Artist', 'Copyright'],
        preservesOtherMetadata: true,
        preservesGps: true,
        reencodes: false,
        verification: 'byte-readback',
      },
    })
    expect(await page.evaluate(() => window.memejpgExifCopyright!.v1.configure({ artist: 42, copyright: 'x'.repeat(300) }))).toMatchObject({
      ok: true,
      value: {
        config: { artist: '', copyright: 'x'.repeat(256) },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'artist' }),
          expect.objectContaining({ field: 'copyright' }),
        ]),
      },
    })
    await page.evaluate(() => window.memejpgExifCopyright!.v1.configure({ artist: 'Jane Doe', copyright: '© 2026 Jane Doe' }))

    const base = await canvasJpeg(page)
    const original = injectExif(base, buildCopyrightTiff())
    await page.getByTestId('copyright-file-input').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: original })
    await page.getByTestId('copyright-artist').fill('Jane Doe')
    await page.getByTestId('copyright-copyright').fill('© 2026 Jane Doe')
    await page.getByTestId('copyright-process').click()
    await expect(page.getByTestId('copyright-result')).toContainText('photo-copyright.jpg')
    await expect(page.getByTestId('copyright-summary')).toContainText('Artist + Copyright · GPS preserved · no re-encode · verified')
    await expect(page.getByTestId('copyright-preview')).toBeVisible()
    const out = await downloadBytes(page, 'copyright-download', /^photo-copyright\.jpg$/)
    const meta = parseImageMetadata(new Uint8Array(out.bytes), 'out.jpg', out.bytes.length)
    expect(meta).toMatchObject({ format: 'jpeg', hasExif: true, hasGps: true, hasXmp: false, hasComments: false, orientation: 6, width: 4, height: 2 })
    expect(meta.gps?.latitude).toBeCloseTo(39.907222, 5)
    expect(meta.tags).toEqual(expect.arrayContaining([
      expect.objectContaining({ group: 'IFD0', key: 'Make', value: 'TestCam' }),
      expect.objectContaining({ group: 'IFD0', key: 'Artist', value: 'Jane Doe' }),
      expect.objectContaining({ group: 'IFD0', key: 'Copyright', value: '© 2026 Jane Doe' }),
    ]))
    expect(verifyJpegCopyright(new Uint8Array(original), new Uint8Array(out.bytes), { artist: 'Jane Doe', copyright: '© 2026 Jane Doe' })).toMatchObject({
      verified: true,
      gpsPreserved: true,
      bytesOutsideExifUnchanged: true,
    })
    expect(out.bytes.subarray(-8)).toEqual(original.subarray(-8))

    // Only Artist selected: existing Copyright is preserved and reported.
    await page.evaluate(() => window.memejpgExifCopyright!.v1.configure({ artist: 'Only Artist', copyright: '' }))
    const oneStart = await page.evaluate(() => window.memejpgExifCopyright!.v1.process())
    expect(oneStart.ok).toBe(true)
    if (!oneStart.ok) return
    const oneJob = await waitForJob(page, 'memejpgExifCopyright', oneStart.value.jobId)
    expect(oneJob?.results?.[0]).toMatchObject({
      name: 'photo-copyright.jpg',
      artist: 'Only Artist',
      copyright: '',
      gpsPreserved: true,
      bytesOutsideExifUnchanged: true,
      verified: true,
      reencoded: false,
    })
    const one = await downloadBytes(page, 'copyright-download', /^photo-copyright\.jpg$/)
    const oneMeta = parseImageMetadata(new Uint8Array(one.bytes), 'one.jpg', one.bytes.length)
    expect(oneMeta.tags).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'Artist', value: 'Only Artist' }),
      expect.objectContaining({ key: 'Copyright', value: 'Old Copyright' }),
    ]))

    // JPEG without EXIF: inserts a new APP1 and leaves all original bytes intact.
    await page.getByTestId('copyright-clear-files').click()
    const plain = await canvasJpeg(page)
    await page.getByTestId('copyright-file-input').setInputFiles({ name: 'plain.jpg', mimeType: 'image/jpeg', buffer: plain })
    await page.evaluate(() => window.memejpgExifCopyright!.v1.configure({ artist: 'New Author', copyright: '© 2026 New' }))
    const plainStart = await page.evaluate(() => window.memejpgExifCopyright!.v1.process())
    expect(plainStart.ok).toBe(true)
    if (!plainStart.ok) return
    const plainJob = await waitForJob(page, 'memejpgExifCopyright', plainStart.value.jobId)
    expect(plainJob?.results?.[0]).toMatchObject({ name: 'plain-copyright.jpg', gpsPreserved: true, bytesOutsideExifUnchanged: true, verified: true, reencoded: false })
    const plainOut = await downloadBytes(page, 'copyright-download', /^plain-copyright\.jpg$/)
    const plainMeta = parseImageMetadata(new Uint8Array(plainOut.bytes), 'plain-out.jpg', plainOut.bytes.length)
    expect(plainMeta).toMatchObject({ hasExif: true, hasGps: false, width: 4, height: 2 })
    expect(plainMeta.tags).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'Artist', value: 'New Author' }),
      expect.objectContaining({ key: 'Copyright', value: '© 2026 New' }),
    ]))

    // Unsupported format is rejected explicitly.
    await page.getByTestId('copyright-clear-files').click()
    const png = await canvasPng(page, 4, 4, '#ff0000')
    await page.getByTestId('copyright-file-input').setInputFiles({ name: 'fake.jpg', mimeType: 'image/jpeg', buffer: png })
    await page.getByTestId('copyright-process').click()
    await expect(page.getByTestId('copyright-error')).toBeVisible()
    expect(await page.evaluate(() => window.memejpgExifCopyright!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'COPYRIGHT-1003' } },
    })
  })

  test('batch flip mirrors horizontal, vertical and both axes with exact pixels/alpha, per-image PNG and ZIP', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/batch-flip?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgBatchFlip')
    await expect(page.locator('.toolkit-head h1')).toContainText('Batch Flip & Mirror')
    await expect(page.locator('.toolkit-head p')).toContainText(/Mirror images horizontally/i)
    expect(await page.evaluate(() => window.memejpgBatchFlip!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'batch-flip',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 20, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png', 'application/zip'], maxPixels: 16_777_216, maxEdge: 8192 },
        directions: ['horizontal', 'vertical'],
        alphaPreserved: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgBatchFlip!.v1.configure({ horizontal: 'yes', vertical: true }))).toMatchObject({
      ok: true,
      value: {
        config: { horizontal: true, vertical: true },
        warnings: [expect.objectContaining({ field: 'horizontal' })],
      },
    })
    await page.evaluate(() => window.memejpgBatchFlip!.v1.configure({ horizontal: true, vertical: false }))

    const source = await canvasPngPixels(page, 2, 2, [
      [255, 0, 0, 255], [0, 255, 0, 128],
      [0, 0, 255, 64], [255, 255, 255, 0],
    ])
    const second = await canvasPngPixels(page, 3, 1, [[10, 20, 30, 255], [40, 50, 60, 128], [70, 80, 90, 0]])
    await page.getByTestId('flip-file-input').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: source },
      { name: 'b.png', mimeType: 'image/png', buffer: second },
    ])
    await expect(page.getByTestId('flip-file-count')).toContainText('2')
    await page.getByTestId('flip-process').click()
    await expect(page.getByTestId('flip-result')).toContainText('a-flip.png')
    await expect(page.getByTestId('flip-summary')).toContainText('2 images · Horizontal · 2×2 · alpha preserved')
    await expect(page.getByTestId('flip-preview')).toBeVisible()
    await expect(page.getByTestId('flip-row-0')).toContainText('a-flip.png')
    await expect(page.getByTestId('flip-row-1')).toContainText('b-flip.png')
    const a = await downloadBytes(page, 'flip-download-0', /^a-flip\.png$/)
    const b = await downloadBytes(page, 'flip-download-1', /^b-flip\.png$/)
    expect(a.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(a.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(a.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    expect(await sampleImagePixel(page, a.bytes, 'image/png', 0, 0)).toEqual([0, 255, 0, 128])
    expect(await sampleImagePixel(page, a.bytes, 'image/png', 1, 0)).toEqual([255, 0, 0, 255])
    expect(await sampleImagePixel(page, a.bytes, 'image/png', 0, 1)).toEqual([0, 0, 0, 0])
    expect(await sampleImagePixel(page, a.bytes, 'image/png', 1, 1)).toEqual([0, 0, 255, 64])
    expect(await sampleImagePixel(page, b.bytes, 'image/png', 0, 0)).toEqual([0, 0, 0, 0])
    expect(await sampleImagePixel(page, b.bytes, 'image/png', 2, 0)).toEqual([10, 20, 30, 255])
    const zip = await downloadBytes(page, 'flip-download-zip', /^memejpg-batch-flip-\d{8}\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual(['a-flip.png', 'b-flip.png'])
    expect(Buffer.from(entries['a-flip.png']).equals(a.bytes)).toBe(true)
    expect(Buffer.from(entries['b-flip.png']).equals(b.bytes)).toBe(true)

    // Vertical and both axes via API.
    await page.evaluate(() => window.memejpgBatchFlip!.v1.configure({ horizontal: false, vertical: true }))
    const verticalStart = await page.evaluate(() => window.memejpgBatchFlip!.v1.process())
    expect(verticalStart.ok).toBe(true)
    if (!verticalStart.ok) return
    const verticalJob = await waitForJob(page, 'memejpgBatchFlip', verticalStart.value.jobId)
    expect(verticalJob?.results?.[0]).toMatchObject({ name: 'a-flip.png', horizontal: false, vertical: true, width: 2, height: 2, totalPixels: 4, alphaPreserved: true })
    const vertical = await downloadBytes(page, 'flip-download-0', /^a-flip\.png$/)
    expect(await sampleImagePixel(page, vertical.bytes, 'image/png', 0, 0)).toEqual([0, 0, 255, 64])
    expect(await sampleImagePixel(page, vertical.bytes, 'image/png', 0, 1)).toEqual([255, 0, 0, 255])
    await page.evaluate(() => window.memejpgBatchFlip!.v1.configure({ horizontal: true, vertical: true }))
    const bothStart = await page.evaluate(() => window.memejpgBatchFlip!.v1.process())
    expect(bothStart.ok).toBe(true)
    if (!bothStart.ok) return
    await waitForJob(page, 'memejpgBatchFlip', bothStart.value.jobId)
    const both = await downloadBytes(page, 'flip-download-0', /^a-flip\.png$/)
    expect(await sampleImagePixel(page, both.bytes, 'image/png', 0, 0)).toEqual([0, 0, 0, 0])
    expect(await sampleImagePixel(page, both.bytes, 'image/png', 1, 1)).toEqual([255, 0, 0, 255])

    // Empty direction and corrupt image errors.
    await page.evaluate(() => window.memejpgBatchFlip!.v1.configure({ horizontal: false, vertical: false }))
    const emptyStart = await page.evaluate(() => window.memejpgBatchFlip!.v1.process())
    expect(emptyStart.ok).toBe(true)
    if (!emptyStart.ok) return
    await waitForJob(page, 'memejpgBatchFlip', emptyStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgBatchFlip!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'FLIP-1001' } } })
    await expect(page.getByTestId('flip-error')).toBeVisible()
    await page.getByTestId('flip-clear-files').click()
    await page.getByTestId('flip-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    await page.evaluate(() => window.memejpgBatchFlip!.v1.configure({ horizontal: true, vertical: false }))
    const badStart = await page.evaluate(() => window.memejpgBatchFlip!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgBatchFlip', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgBatchFlip!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'FLIP-1002' } } })
  })

  test('normal map generator produces flat and known-slope tangent-space normals with explicit strength, boundary and green direction', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/normal-map?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgNormalMap')
    await expect(page.locator('.toolkit-head h1')).toContainText('Normal Map Generator')
    await expect(page.locator('.toolkit-head p')).toContainText(/tangent-space normal maps/i)
    expect(await page.evaluate(() => window.memejpgNormalMap!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'normal-map',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        strengthRange: [1, 20],
        boundaries: ['clamp', 'wrap'],
        greenChannels: ['opengl', 'directx'],
        heightSource: 'rec709-luma',
        alphaIgnored: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgNormalMap!.v1.configure({ strength: 99, boundary: 'mirror', green: 'y' }))).toMatchObject({
      ok: true,
      value: {
        config: { strength: 20, boundary: 'clamp', green: 'opengl' },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'strength' }),
          expect.objectContaining({ field: 'boundary' }),
          expect.objectContaining({ field: 'green' }),
        ]),
      },
    })
    await page.evaluate(() => window.memejpgNormalMap!.v1.configure({ strength: 1, boundary: 'clamp', green: 'opengl' }))

    const flat = await canvasPngPixels(page, 2, 2, [
      [128, 128, 128, 255], [128, 128, 128, 255],
      [128, 128, 128, 255], [128, 128, 128, 255],
    ])
    await page.getByTestId('normal-file-input').setInputFiles({ name: 'flat.png', mimeType: 'image/png', buffer: flat })
    await setRange(page, 'normal-strength', 1)
    await page.getByTestId('normal-process').click()
    await expect(page.getByTestId('normal-result')).toContainText('flat-normal.png')
    await expect(page.getByTestId('normal-summary')).toContainText('Strength 1 · Clamp · OpenGL (Y up) · 2×2')
    await expect(page.getByTestId('normal-preview')).toBeVisible()
    const flatOut = await downloadBytes(page, 'normal-download', /^flat-normal\.png$/)
    expect(flatOut.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(flatOut.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(flatOut.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      expect(await sampleImagePixel(page, flatOut.bytes, 'image/png', x, y)).toEqual([128, 128, 255, 255])
    }

    // Known horizontal slope: center normal (37,128,218).
    await page.getByTestId('normal-clear-files').click()
    const slope = await canvasPngPixels(page, 3, 1, [[0, 0, 0, 255], [128, 128, 128, 255], [255, 255, 255, 255]])
    await page.getByTestId('normal-file-input').setInputFiles({ name: 'slope.png', mimeType: 'image/png', buffer: slope })
    await page.getByTestId('normal-process').click()
    await expect(page.getByTestId('normal-result')).toContainText('slope-normal.png')
    const slopeOut = await downloadBytes(page, 'normal-download', /^slope-normal\.png$/)
    expect(await sampleImagePixel(page, slopeOut.bytes, 'image/png', 1, 0)).toEqual([37, 128, 218, 255])

    // Vertical slope: OpenGL green up vs DirectX green down.
    await page.getByTestId('normal-clear-files').click()
    const vertical = await canvasPngPixels(page, 1, 3, [[0, 0, 0, 255], [128, 128, 128, 255], [255, 255, 255, 255]])
    await page.getByTestId('normal-file-input').setInputFiles({ name: 'vertical.png', mimeType: 'image/png', buffer: vertical })
    await page.getByTestId('normal-process').click()
    const glOut = await downloadBytes(page, 'normal-download', /^vertical-normal\.png$/)
    expect(await sampleImagePixel(page, glOut.bytes, 'image/png', 0, 1)).toEqual([128, 218, 218, 255])
    await page.evaluate(() => window.memejpgNormalMap!.v1.configure({ strength: 1, boundary: 'clamp', green: 'directx' }))
    const dxStart = await page.evaluate(() => window.memejpgNormalMap!.v1.process())
    expect(dxStart.ok).toBe(true)
    if (!dxStart.ok) return
    const dxJob = await waitForJob(page, 'memejpgNormalMap', dxStart.value.jobId)
    expect(dxJob?.results?.[0]).toMatchObject({ name: 'vertical-normal.png', strength: 1, boundary: 'clamp', green: 'directx', width: 1, height: 3, totalPixels: 3 })
    const dxOut = await downloadBytes(page, 'normal-download', /^vertical-normal\.png$/)
    expect(await sampleImagePixel(page, dxOut.bytes, 'image/png', 0, 1)).toEqual([128, 37, 218, 255])

    // Wrap boundary: first pixel sees the last height.
    await page.getByTestId('normal-clear-files').click()
    const edge = await canvasPngPixels(page, 3, 1, [[0, 0, 0, 255], [0, 0, 0, 255], [255, 255, 255, 255]])
    await page.getByTestId('normal-file-input').setInputFiles({ name: 'edge.png', mimeType: 'image/png', buffer: edge })
    await page.evaluate(() => window.memejpgNormalMap!.v1.configure({ strength: 1, boundary: 'clamp', green: 'opengl' }))
    await page.getByTestId('normal-process').click()
    const clampOut = await downloadBytes(page, 'normal-download', /^edge-normal\.png$/)
    expect(await sampleImagePixel(page, clampOut.bytes, 'image/png', 0, 0)).toEqual([128, 128, 255, 255])
    await page.evaluate(() => window.memejpgNormalMap!.v1.configure({ strength: 1, boundary: 'wrap', green: 'opengl' }))
    const wrapStart = await page.evaluate(() => window.memejpgNormalMap!.v1.process())
    expect(wrapStart.ok).toBe(true)
    if (!wrapStart.ok) return
    const wrapJob = await waitForJob(page, 'memejpgNormalMap', wrapStart.value.jobId)
    expect(wrapJob?.results?.[0]).toMatchObject({ name: 'edge-normal.png', strength: 1, boundary: 'wrap', green: 'opengl' })
    const wrapOut = await downloadBytes(page, 'normal-download', /^edge-normal\.png$/)
    expect(await sampleImagePixel(page, wrapOut.bytes, 'image/png', 0, 0)).toEqual([218, 128, 218, 255])

    // Corrupt image error.
    await page.getByTestId('normal-clear-files').click()
    await page.getByTestId('normal-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgNormalMap!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgNormalMap', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgNormalMap!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'NORMAL-1002' } } })
    await expect(page.getByTestId('normal-error')).toBeVisible()
  })

  test('B10 tools reject oversized files and honour cancellation', async ({ page }) => {
    test.setTimeout(180_000)
    const oversized = Buffer.alloc(64 * 1024 * 1024 + 1, 0)
    const oversizedJpeg = join(tmpdir(), `b10-oversized-${process.pid}.jpg`)
    const oversizedPng = join(tmpdir(), `b10-oversized-${process.pid}.png`)
    writeFileSync(oversizedJpeg, oversized)
    writeFileSync(oversizedPng, oversized)

    // EXIF copyright: >64 MB rejected with COPYRIGHT-1004; cancel before readback completes.
    await page.goto('/tools/exif-copyright?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgExifCopyright')
    await page.getByTestId('copyright-file-input').setInputFiles(oversizedJpeg)
    await page.evaluate(() => window.memejpgExifCopyright!.v1.configure({ artist: 'Big', copyright: '' }))
    const bigCopyright = await page.evaluate(() => window.memejpgExifCopyright!.v1.process())
    expect(bigCopyright.ok).toBe(true)
    if (!bigCopyright.ok) return
    await waitForJob(page, 'memejpgExifCopyright', bigCopyright.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgExifCopyright!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'COPYRIGHT-1004' } } })
    await page.getByTestId('copyright-clear-files').click()
    await page.getByTestId('copyright-file-input').setInputFiles({ name: 'cancel.jpg', mimeType: 'image/jpeg', buffer: await canvasJpeg(page) })
    const cancelCopyright = await page.evaluate(async () => {
      const api = window.memejpgExifCopyright!.v1
      const started = await api.process()
      if (!started.ok) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelCopyright).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
    if (!cancelCopyright.started.ok) return
    await waitForJob(page, 'memejpgExifCopyright', cancelCopyright.started.value.jobId, 'cancelled')

    // Batch flip: >64 MB rejected with FLIP-1004; cancel a multi-pixel job.
    await page.goto('/tools/batch-flip?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgBatchFlip')
    await page.getByTestId('flip-file-input').setInputFiles(oversizedPng)
    await page.evaluate(() => window.memejpgBatchFlip!.v1.configure({ horizontal: true, vertical: false }))
    const bigFlip = await page.evaluate(() => window.memejpgBatchFlip!.v1.process())
    expect(bigFlip.ok).toBe(true)
    if (!bigFlip.ok) return
    await waitForJob(page, 'memejpgBatchFlip', bigFlip.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgBatchFlip!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'FLIP-1004' } } })
    await page.getByTestId('flip-clear-files').click()
    await page.getByTestId('flip-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
    const cancelFlip = await page.evaluate(async () => {
      const api = window.memejpgBatchFlip!.v1
      const started = await api.process()
      if (!started.ok) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelFlip).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
    if (!cancelFlip.started.ok) return
    await waitForJob(page, 'memejpgBatchFlip', cancelFlip.started.value.jobId, 'cancelled')

    // Normal map: >64 MB rejected with NORMAL-1004; cancel a large height map.
    await page.goto('/tools/normal-map?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgNormalMap')
    await page.getByTestId('normal-file-input').setInputFiles(oversizedPng)
    await page.evaluate(() => window.memejpgNormalMap!.v1.configure({ strength: 5, boundary: 'clamp', green: 'opengl' }))
    const bigNormal = await page.evaluate(() => window.memejpgNormalMap!.v1.process())
    expect(bigNormal.ok).toBe(true)
    if (!bigNormal.ok) return
    await waitForJob(page, 'memejpgNormalMap', bigNormal.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgNormalMap!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'NORMAL-1004' } } })
    await page.getByTestId('normal-clear-files').click()
    await page.getByTestId('normal-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#808080') })
    const cancelNormal = await page.evaluate(async () => {
      const api = window.memejpgNormalMap!.v1
      const started = await api.process()
      if (!started.ok) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelNormal).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
    if (!cancelNormal.started.ok) return
    await waitForJob(page, 'memejpgNormalMap', cancelNormal.started.value.jobId, 'cancelled')
    unlinkSync(oversizedJpeg)
    unlinkSync(oversizedPng)
  })

  test('B10 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['exif-copyright', 'Write Artist & Copyright EXIF', 'memejpgExifCopyright', 'copyright', 'COPYRIGHT'],
      ['batch-flip', 'Batch Flip & Mirror', 'memejpgBatchFlip', 'flip', 'FLIP'],
      ['normal-map', 'Normal Map Generator', 'memejpgNormalMap', 'normal', 'NORMAL'],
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
    for (const title of ['Write Artist & Copyright EXIF', 'Batch Flip & Mirror', 'Normal Map Generator']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['exif-copyright', 'batch-flip', 'normal-map']) {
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

  test('B10 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['exif-copyright', 'memejpgExifCopyright'],
      ['batch-flip', 'memejpgBatchFlip'],
      ['normal-map', 'memejpgNormalMap'],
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
    await page.goto('/tools/exif-copyright?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('写入作者与版权 EXIF')
    await page.goto('/tools/batch-flip?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('批量翻转/镜像')
    await page.goto('/tools/normal-map?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('法线贴图生成')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
