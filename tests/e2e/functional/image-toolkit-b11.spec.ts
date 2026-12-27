import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'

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

async function setControl(page: Page, testId: string, value: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = next
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

test.describe('B11 image toolkit', () => {
  test('add border adds custom opaque or transparent padding and keeps source pixels/size relationship unchanged', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/add-border?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgAddBorder')
    await expect(page.locator('.toolkit-head h1')).toContainText('Add Border & Padding')
    await expect(page.locator('.toolkit-head p')).toContainText(/padding without resizing/i)
    expect(await page.evaluate(() => window.memejpgAddBorder!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'add-border',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        sideRange: [0, 4096],
        borderColors: ['hex', 'transparent'],
        preservesSourcePixels: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgAddBorder!.v1.configure({ top: -4, right: 5000, bottom: 2, left: 3, color: '#AbCdEf', transparent: 'yes' }))).toMatchObject({
      ok: true,
      value: {
        config: { top: 0, right: 4096, bottom: 2, left: 3, color: '#abcdef' },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'top' }),
          expect.objectContaining({ field: 'right' }),
          expect.objectContaining({ field: 'transparent' }),
        ]),
      },
    })
    expect(await page.evaluate(() => window.memejpgAddBorder!.v1.configure({ color: 'nope' }))).toMatchObject({
      ok: true,
      value: { config: { color: '#abcdef' }, warnings: [expect.objectContaining({ field: 'color' })] },
    })

    // Opaque asymmetric borders around an RGBA source; source pixels/alpha stay exact.
    await page.evaluate(() => window.memejpgAddBorder!.v1.configure({ top: 1, right: 2, bottom: 3, left: 4, color: '#102030', transparent: false }))
    const source = await canvasPngPixels(page, 2, 2, [
      [255, 0, 0, 255], [0, 255, 0, 128],
      [0, 0, 255, 64], [255, 255, 255, 0],
    ])
    await setControl(page, 'border-top', '1')
    await setControl(page, 'border-right', '2')
    await setControl(page, 'border-bottom', '3')
    await setControl(page, 'border-left', '4')
    await setControl(page, 'border-color', '#102030')
    await page.getByTestId('border-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: source })
    await page.getByTestId('border-process').click()
    await expect(page.getByTestId('border-result')).toContainText('photo-border.png')
    await expect(page.getByTestId('border-result')).toContainText('8 × 6')
    await expect(page.getByTestId('border-summary')).toContainText('1/2/3/4 · #102030')
    await expect(page.getByTestId('border-preview')).toBeVisible()
    const opaque = await downloadBytes(page, 'border-download', /^photo-border\.png$/)
    expect(opaque.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(opaque.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(opaque.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const opaquePng = pngPixels(opaque.bytes)
    expect([opaquePng.width, opaquePng.height]).toEqual([8, 6])
    expect(pixelAt(opaquePng, 0, 0)).toEqual([16, 32, 48, 255])
    expect(pixelAt(opaquePng, 4, 1)).toEqual([255, 0, 0, 255])
    expect(pixelAt(opaquePng, 5, 1)).toEqual([0, 255, 0, 128])
    expect(pixelAt(opaquePng, 4, 2)).toEqual([0, 0, 255, 64])
    expect(pixelAt(opaquePng, 5, 2)).toEqual([0, 0, 0, 0])
    expect(pixelAt(opaquePng, 7, 5)).toEqual([16, 32, 48, 255])

    // Transparent border: RGBA source copied unchanged, padding is (0,0,0,0), no extra size scaling.
    await page.getByTestId('border-clear-files').click()
    await page.evaluate(() => window.memejpgAddBorder!.v1.configure({ top: 1, right: 0, bottom: 0, left: 1, transparent: true }))
    await page.getByTestId('border-file-input').setInputFiles({
      name: 'pixel.png',
      mimeType: 'image/png',
      buffer: await canvasPngPixels(page, 1, 1, [[255, 0, 0, 128]]),
    })
    const transparentStart = await page.evaluate(() => window.memejpgAddBorder!.v1.process())
    expect(transparentStart.ok).toBe(true)
    if (!transparentStart.ok) return
    const transparentJob = await waitForJob(page, 'memejpgAddBorder', transparentStart.value.jobId)
    expect(transparentJob?.results?.[0]).toMatchObject({
      name: 'pixel-border.png',
      width: 2,
      height: 2,
      inputWidth: 1,
      inputHeight: 1,
      top: 1,
      right: 0,
      bottom: 0,
      left: 1,
      transparent: true,
      borderPixels: 3,
      totalPixels: 4,
    })
    await expect(page.getByTestId('border-summary')).toContainText('1/0/0/1 · alpha=0')
    const transparent = await downloadBytes(page, 'border-download', /^pixel-border\.png$/)
    const transparentPng = pngPixels(transparent.bytes)
    expect([transparentPng.width, transparentPng.height]).toEqual([2, 2])
    expect(pixelAt(transparentPng, 0, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(transparentPng, 1, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(transparentPng, 1, 1)).toEqual([255, 0, 0, 128])

    // All-zero sides and corrupt input errors.
    await page.evaluate(() => window.memejpgAddBorder!.v1.configure({ top: 0, right: 0, bottom: 0, left: 0 }))
    const zeroStart = await page.evaluate(() => window.memejpgAddBorder!.v1.process())
    expect(zeroStart.ok).toBe(true)
    if (!zeroStart.ok) return
    await waitForJob(page, 'memejpgAddBorder', zeroStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgAddBorder!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BORDER-1001' } } })
    await expect(page.getByTestId('border-error')).toBeVisible()
    await page.getByTestId('border-clear-files').click()
    await page.evaluate(() => window.memejpgAddBorder!.v1.configure({ top: 1, right: 1, bottom: 1, left: 1 }))
    await page.getByTestId('border-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgAddBorder!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgAddBorder', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgAddBorder!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BORDER-1002' } } })
    await page.getByTestId('border-clear-files').click()
    await page.evaluate(() => window.memejpgAddBorder!.v1.configure({ top: 0, right: 1, bottom: 0, left: 2 }))
    await page.getByTestId('border-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await canvasPng(page, 8190, 1, '#ff0000') })
    const wideStart = await page.evaluate(() => window.memejpgAddBorder!.v1.process())
    expect(wideStart.ok).toBe(true)
    if (!wideStart.ok) return
    await waitForJob(page, 'memejpgAddBorder', wideStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgAddBorder!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BORDER-1004' } } })
  })

  test('duotone maps Rec.709 luma through Oklab shadow/highlight endpoints, intermediate colours and preserves alpha', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/duotone?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgDuotone')
    await expect(page.locator('.toolkit-head h1')).toContainText('Duotone Gradient Map')
    await expect(page.locator('.toolkit-head p')).toContainText(/Oklab/i)
    expect(await page.evaluate(() => window.memejpgDuotone!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'duotone',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        luminance: 'rec709',
        interpolation: 'oklab',
        alphaPreserved: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgDuotone!.v1.configure({ shadow: '#112233', highlight: 'nope' }))).toMatchObject({
      ok: true,
      value: {
        config: { shadow: '#112233', highlight: '#ffd166' },
        warnings: [expect.objectContaining({ field: 'highlight' })],
      },
    })
    await setControl(page, 'duotone-shadow', '#112233')
    await setControl(page, 'duotone-highlight', '#ffeecc')
    await page.getByTestId('duotone-file-input').setInputFiles({
      name: 'gradient.png',
      mimeType: 'image/png',
      buffer: await canvasPngPixels(page, 5, 1, [
        [0, 0, 0, 255], [255, 255, 255, 255], [128, 128, 128, 255], [255, 0, 0, 128], [0, 255, 0, 0],
      ]),
    })
    await page.getByTestId('duotone-process').click()
    await expect(page.getByTestId('duotone-result')).toContainText('gradient-duotone.png')
    await expect(page.getByTestId('duotone-result')).toContainText('5 × 1')
    await expect(page.getByTestId('duotone-summary')).toContainText('#112233 → #ffeecc')
    await expect(page.getByTestId('duotone-preview')).toBeVisible()
    const out = await downloadBytes(page, 'duotone-download', /^gradient-duotone\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(out.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const duotonePng = pngPixels(out.bytes)
    expect([duotonePng.width, duotonePng.height]).toEqual([5, 1])
    const dark = pixelAt(duotonePng, 0, 0)
    const light = pixelAt(duotonePng, 1, 0)
    const mid = pixelAt(duotonePng, 2, 0)
    const red = pixelAt(duotonePng, 3, 0)
    const clear = pixelAt(duotonePng, 4, 0)
    expect(dark).toEqual([17, 34, 51, 255])
    expect(light).toEqual([255, 238, 204, 255])
    expect(mid).toEqual([127, 129, 125, 255])
    expect(red[3]).toBe(128)
    expect(Math.abs(red[0] - 61)).toBeLessThanOrEqual(2)
    expect(Math.abs(red[1] - 72)).toBeLessThanOrEqual(2)
    expect(Math.abs(red[2] - 82)).toBeLessThanOrEqual(2)
    expect(clear[3]).toBe(0)
    expect(mid.slice(0, 3)).not.toEqual(dark.slice(0, 3))
    expect(mid.slice(0, 3)).not.toEqual(light.slice(0, 3))

    // Via API: default endpoints, deterministic output and metadata.
    await page.getByTestId('duotone-clear-files').click()
    await page.evaluate(() => window.memejpgDuotone!.v1.configure({ shadow: '#1b1b3a', highlight: '#ffd166' }))
    await page.getByTestId('duotone-file-input').setInputFiles({
      name: 'edges.png',
      mimeType: 'image/png',
      buffer: await canvasPngPixels(page, 2, 1, [[0, 0, 0, 255], [255, 255, 255, 128]]),
    })
    const start = await page.evaluate(() => window.memejpgDuotone!.v1.process())
    expect(start.ok).toBe(true)
    if (!start.ok) return
    const job = await waitForJob(page, 'memejpgDuotone', start.value.jobId)
    expect(job?.results?.[0]).toMatchObject({
      name: 'edges-duotone.png',
      shadow: '#1b1b3a',
      highlight: '#ffd166',
      width: 2,
      height: 1,
      alphaPreserved: true,
      totalPixels: 2,
    })
    const edges = await downloadBytes(page, 'duotone-download', /^edges-duotone\.png$/)
    const edgesPng = pngPixels(edges.bytes)
    expect(pixelAt(edgesPng, 0, 0)).toEqual([27, 27, 58, 255])
    const semi = pixelAt(edgesPng, 1, 0)
    expect(semi[3]).toBe(128)
    for (const [index, expected] of [255, 209, 102].entries()) {
      expect(Math.abs(semi[index] - expected)).toBeLessThanOrEqual(4)
    }

    await page.getByTestId('duotone-clear-files').click()
    await page.getByTestId('duotone-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgDuotone!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgDuotone', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgDuotone!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DUOTONE-1002' } } })
    await expect(page.getByTestId('duotone-error')).toBeVisible()
  })

  test('alpha extract writes 0/partial/255 alpha into opaque grayscale PNG and no-alpha sources become white', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/alpha-extract?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgAlphaExtract')
    await expect(page.locator('.toolkit-head h1')).toContainText('Extract Alpha Mask')
    await expect(page.locator('.toolkit-head p')).toContainText(/opaque grayscale PNG/i)
    expect(await page.evaluate(() => window.memejpgAlphaExtract!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'alpha-extract',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        grayscale: true,
        outputAlpha: 'opaque',
        sourceWithoutAlpha: 'white',
      },
    })
    expect(await page.evaluate(() => window.memejpgAlphaExtract!.v1.configure([]))).toMatchObject({
      ok: false,
      error: { code: 'ALPHA-1001' },
    })
    expect(await page.evaluate(() => window.memejpgAlphaExtract!.v1.configure({}))).toMatchObject({ ok: true, value: { config: {}, warnings: [] } })

    await page.getByTestId('alpha-file-input').setInputFiles({
      name: 'mask.png',
      mimeType: 'image/png',
      buffer: await canvasPngPixels(page, 4, 1, [
        [10, 20, 30, 0], [40, 50, 60, 128], [70, 80, 90, 255], [99, 88, 77, 254],
      ]),
    })
    await page.getByTestId('alpha-process').click()
    await expect(page.getByTestId('alpha-result')).toContainText('mask-alpha.png')
    await expect(page.getByTestId('alpha-result')).toContainText('4 × 1')
    await expect(page.getByTestId('alpha-summary')).toContainText('0:1 · mid:2 · 255:1 · 4×1')
    await expect(page.getByTestId('alpha-preview')).toBeVisible()
    const out = await downloadBytes(page, 'alpha-download', /^mask-alpha\.png$/)
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(out.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const alphaPng = pngPixels(out.bytes)
    expect([alphaPng.width, alphaPng.height]).toEqual([4, 1])
    expect(pixelAt(alphaPng, 0, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(alphaPng, 1, 0)).toEqual([128, 128, 128, 255])
    expect(pixelAt(alphaPng, 2, 0)).toEqual([255, 255, 255, 255])
    expect(pixelAt(alphaPng, 3, 0)).toEqual([254, 254, 254, 255])

    // No-alpha JPEG source becomes fully white opaque PNG; metadata stats match.
    await page.getByTestId('alpha-clear-files').click()
    await page.getByTestId('alpha-file-input').setInputFiles({ name: 'opaque.jpg', mimeType: 'image/jpeg', buffer: await canvasJpeg(page) })
    const start = await page.evaluate(() => window.memejpgAlphaExtract!.v1.process())
    expect(start.ok).toBe(true)
    if (!start.ok) return
    const job = await waitForJob(page, 'memejpgAlphaExtract', start.value.jobId)
    expect(job?.results?.[0]).toMatchObject({
      name: 'opaque-alpha.png',
      width: 4,
      height: 2,
      transparentPixels: 0,
      partialPixels: 0,
      opaquePixels: 8,
      totalPixels: 8,
    })
    await expect(page.getByTestId('alpha-summary')).toContainText('0:0 · mid:0 · 255:8 · 4×2')
    const opaque = await downloadBytes(page, 'alpha-download', /^opaque-alpha\.png$/)
    const opaqueAlpha = pngPixels(opaque.bytes)
    expect([opaqueAlpha.width, opaqueAlpha.height]).toEqual([4, 2])
    for (const [x, y] of [[0, 0], [3, 0], [0, 1], [3, 1]]) {
      expect(pixelAt(opaqueAlpha, x, y)).toEqual([255, 255, 255, 255])
    }

    await page.getByTestId('alpha-clear-files').click()
    await page.getByTestId('alpha-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgAlphaExtract!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgAlphaExtract', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgAlphaExtract!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'ALPHA-1002' } } })
    await expect(page.getByTestId('alpha-error')).toBeVisible()
  })

  test('B11 tools reject oversized files and honour cancellation', async ({ page }) => {
    test.setTimeout(180_000)
    const oversized = Buffer.alloc(64 * 1024 * 1024 + 1, 0)
    const oversizedPng = join(tmpdir(), `b11-oversized-${process.pid}.png`)
    writeFileSync(oversizedPng, oversized)
    try {
      // Add border: >64 MB rejected with BORDER-1004; cancel a large image job.
      await page.goto('/tools/add-border?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgAddBorder')
      await page.getByTestId('border-file-input').setInputFiles(oversizedPng)
      await page.evaluate(() => window.memejpgAddBorder!.v1.configure({ top: 8, right: 8, bottom: 8, left: 8, color: '#ffffff' }))
      const bigBorder = await page.evaluate(() => window.memejpgAddBorder!.v1.process())
      expect(bigBorder.ok).toBe(true)
      if (!bigBorder.ok) return
      await waitForJob(page, 'memejpgAddBorder', bigBorder.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgAddBorder!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BORDER-1004' } } })
      await page.getByTestId('border-clear-files').click()
      await page.getByTestId('border-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelBorder = await page.evaluate(async () => {
        const api = window.memejpgAddBorder!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelBorder).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelBorder.started.ok) return
      await waitForJob(page, 'memejpgAddBorder', cancelBorder.started.value.jobId, 'cancelled')

      // Duotone: >64 MB rejected with DUOTONE-1004; cancel a large image job.
      await page.goto('/tools/duotone?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgDuotone')
      await page.getByTestId('duotone-file-input').setInputFiles(oversizedPng)
      await page.evaluate(() => window.memejpgDuotone!.v1.configure({ shadow: '#112233', highlight: '#ffeecc' }))
      const bigDuotone = await page.evaluate(() => window.memejpgDuotone!.v1.process())
      expect(bigDuotone.ok).toBe(true)
      if (!bigDuotone.ok) return
      await waitForJob(page, 'memejpgDuotone', bigDuotone.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgDuotone!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DUOTONE-1004' } } })
      await page.getByTestId('duotone-clear-files').click()
      await page.getByTestId('duotone-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#808080') })
      const cancelDuotone = await page.evaluate(async () => {
        const api = window.memejpgDuotone!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelDuotone).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelDuotone.started.ok) return
      await waitForJob(page, 'memejpgDuotone', cancelDuotone.started.value.jobId, 'cancelled')

      // Alpha extract: >64 MB rejected with ALPHA-1004; cancel a large image job.
      await page.goto('/tools/alpha-extract?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgAlphaExtract')
      await page.getByTestId('alpha-file-input').setInputFiles(oversizedPng)
      const bigAlpha = await page.evaluate(() => window.memejpgAlphaExtract!.v1.process())
      expect(bigAlpha.ok).toBe(true)
      if (!bigAlpha.ok) return
      await waitForJob(page, 'memejpgAlphaExtract', bigAlpha.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgAlphaExtract!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'ALPHA-1004' } } })
      await page.getByTestId('alpha-clear-files').click()
      await page.getByTestId('alpha-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelAlpha = await page.evaluate(async () => {
        const api = window.memejpgAlphaExtract!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelAlpha).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelAlpha.started.ok) return
      await waitForJob(page, 'memejpgAlphaExtract', cancelAlpha.started.value.jobId, 'cancelled')
    } finally {
      unlinkSync(oversizedPng)
    }
  })

  test('B11 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['add-border', 'Add Border & Padding', 'memejpgAddBorder', 'border', 'BORDER'],
      ['duotone', 'Duotone Gradient Map', 'memejpgDuotone', 'duotone', 'DUOTONE'],
      ['alpha-extract', 'Extract Alpha Mask', 'memejpgAlphaExtract', 'alpha', 'ALPHA'],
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
      expect(
        await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace),
      ).toMatchObject({ ok: false, error: { code: `${codePrefix}-1006` } })
      await page.getByTestId(`${prefix}-automation-open`).click()
      await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const title of ['Add Border & Padding', 'Duotone Gradient Map', 'Extract Alpha Mask']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['add-border', 'duotone', 'alpha-extract']) {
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

  test('B11 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['add-border', 'memejpgAddBorder'],
      ['duotone', 'memejpgDuotone'],
      ['alpha-extract', 'memejpgAlphaExtract'],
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
    await page.goto('/tools/add-border?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('添加边框/留白')
    await page.goto('/tools/duotone?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('双色调渐变映射')
    await page.goto('/tools/alpha-extract?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('提取 Alpha 蒙版')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
