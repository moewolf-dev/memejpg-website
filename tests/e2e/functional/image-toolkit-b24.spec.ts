import { closeSync, existsSync, ftruncateSync, openSync, readFileSync, unlinkSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const SEMANTICS =
  'L=round(Rec709); a0 excluded/RGB0; reflect101 pad; cap=max(1,floor(clip*N/256)); excess batch+stride; CDF round(cum*255/N); bilinear tile centers; empty/uniform identity'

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

function reflect101(index: number, size: number): number {
  if (size === 1) return 0
  const period = 2 * (size - 1)
  const m = index % period
  return m < size ? m : period - m
}

// Independent oracle written directly from the documented CLAHE definition.
function expectedClahe(pixels: number[][], width: number, height: number, clipLimit: number, tiles: number): number[][] {
  const tileW = Math.ceil(width / tiles)
  const tileH = Math.ceil(height / tiles)
  const luma = (at: number) => Math.round(0.2126 * pixels[at][0] + 0.7152 * pixels[at][1] + 0.0722 * pixels[at][2])
  const luts = new Uint8Array(tiles * tiles * 256)
  for (let tile = 0; tile < tiles * tiles; tile += 1) {
    const ty = Math.floor(tile / tiles)
    const tx = tile % tiles
    const hist = new Array<number>(256).fill(0)
    let n = 0
    const seen = new Set<number>()
    for (let yy = 0; yy < tileH; yy += 1) {
      const gy = ty * tileH + yy
      const sy = gy < height ? gy : reflect101(gy, height)
      for (let xx = 0; xx < tileW; xx += 1) {
        const gx = tx * tileW + xx
        const sx = gx < width ? gx : reflect101(gx, width)
        const at = sy * width + sx
        if (pixels[at][3] === 0) continue
        const l = luma(at)
        hist[l] += 1
        n += 1
        seen.add(l)
      }
    }
    const off = tile * 256
    if (n === 0 || seen.size === 1) {
      for (let i = 0; i < 256; i += 1) luts[off + i] = i
      continue
    }
    const cap = Math.max(1, Math.floor((clipLimit * n) / 256))
    let clipped = 0
    for (let i = 0; i < 256; i += 1) {
      if (hist[i] > cap) {
        clipped += hist[i] - cap
        hist[i] = cap
      }
    }
    const batch = Math.floor(clipped / 256)
    const residual = clipped - batch * 256
    for (let i = 0; i < 256; i += 1) hist[i] += batch
    if (residual) {
      const step = Math.max(Math.floor(256 / residual), 1)
      for (let i = 0, left = residual; left > 0; i += step, left -= 1) hist[i] += 1
    }
    let sum = 0
    for (let i = 0; i < 256; i += 1) {
      sum += hist[i]
      luts[off + i] = Math.round((sum * 255) / n)
    }
  }
  const result: number[][] = []
  for (let y = 0; y < height; y += 1) {
    const fy = (y + 0.5) / tileH - 0.5
    const f = Math.floor(fy)
    const wy = fy - f
    const ty0 = Math.max(0, Math.min(tiles - 1, f))
    const ty1 = Math.max(0, Math.min(tiles - 1, f + 1))
    for (let x = 0; x < width; x += 1) {
      const at = y * width + x
      const alpha = pixels[at][3]
      if (alpha === 0) {
        result.push([0, 0, 0, 0])
        continue
      }
      const fx = (x + 0.5) / tileW - 0.5
      const g = Math.floor(fx)
      const wx = fx - g
      const tx0 = Math.max(0, Math.min(tiles - 1, g))
      const tx1 = Math.max(0, Math.min(tiles - 1, g + 1))
      const l = luma(at)
      const t0 = luts[(ty0 * tiles + tx0) * 256 + l]
      const t1 = luts[(ty0 * tiles + tx1) * 256 + l]
      const b0 = luts[(ty1 * tiles + tx0) * 256 + l]
      const b1 = luts[(ty1 * tiles + tx1) * 256 + l]
      const value = Math.round((t0 * (1 - wx) + t1 * wx) * (1 - wy) + (b0 * (1 - wx) + b1 * wx) * wy)
      result.push([value, value, value, alpha])
    }
  }
  return result
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

test.describe('B24 image toolkit', () => {
  test('CLAHE clips tile histograms, redistributes deterministically, blends adjacent tile centers bilinearly and preserves transparency in exact grayscale PNG pixels', async ({ page }) => {
    test.setTimeout(210_000)
    await page.goto('/tools/clahe?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgClahe')
    await expect(page.locator('.toolkit-head h1')).toContainText('CLAHE local contrast')
    await expect(page.locator('.toolkit-head p')).toContainText(/Tiled CLAHE/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/alpha/i)
    await expect(page.getByTestId('clahe-clip-limit')).toHaveValue('2')
    await expect(page.getByTestId('clahe-tiles')).toHaveValue('8')

    const fixture = [
      [0, 0, 0, 255], [1, 1, 1, 255], [0, 0, 0, 255], [1, 1, 1, 255],
      [255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 255],
      [0, 0, 0, 255], [1, 1, 1, 255], [0, 0, 0, 255], [1, 1, 1, 255],
      [255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 255],
    ]
    await page.getByTestId('clahe-file-input').setInputFiles({ name: 'gray.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 4, 4, fixture) })
    await page.getByTestId('clahe-clip-limit').fill('2')
    await page.getByTestId('clahe-tiles').fill('2')
    await page.getByTestId('clahe-process').click()
    await expect(page.getByTestId('clahe-result')).toContainText('gray-clahe.png')
    await expect(page.getByTestId('clahe-result')).toContainText('4 × 4')
    await expect(page.getByTestId('clahe-summary')).toContainText('4×4 px')
    await expect(page.getByTestId('clahe-preview')).toBeVisible()
    const firstBytes = (await downloadBytes(page, 'clahe-download', /^gray-clahe\.png$/)).bytes
    expect(firstBytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(firstBytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(firstBytes.includes(Buffer.from('eXIf'))).toBe(false)
    const first = pngPixels(firstBytes)
    expect([first.width, first.height]).toEqual([4, 4])
    const expected = expectedClahe(fixture, 4, 4, 2, 2)
    for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) expect(pixelAt(first, x, y)).toEqual(expected[y * 4 + x])
    // Visible tile LUT and bilinear edge-center values, distinct from any global mapping.
    expect(pixelAt(first, 0, 0)).toEqual([128, 128, 128, 255])
    expect(pixelAt(first, 1, 0)).toEqual([191, 191, 191, 255])
    expect(pixelAt(first, 2, 0)).toEqual([128, 128, 128, 255])
    expect(pixelAt(first, 0, 1)).toEqual([255, 255, 255, 255])
    for (const pixel of expected) {
      expect(pixel[0]).toBe(pixel[1])
      expect(pixel[1]).toBe(pixel[2])
    }

    // Repeat is deterministic; changing clipLimit/tiles changes the local mapping.
    await page.getByTestId('clahe-process').click()
    await expect(page.getByTestId('clahe-result')).toContainText('gray-clahe.png')
    const repeat = pngPixels((await downloadBytes(page, 'clahe-download', /^gray-clahe\.png$/)).bytes)
    expect(Array.from(repeat.data)).toEqual(Array.from(first.data))

    await page.getByTestId('clahe-clip-limit').fill('10')
    await page.getByTestId('clahe-tiles').fill('4')
    await page.getByTestId('clahe-process').click()
    await expect(page.getByTestId('clahe-result')).toContainText('gray-clahe.png')
    const changedBytes = (await downloadBytes(page, 'clahe-download', /^gray-clahe\.png$/)).bytes
    const changed = pngPixels(changedBytes)
    const changedExpected = expectedClahe(fixture, 4, 4, 10, 4)
    for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) expect(pixelAt(changed, x, y)).toEqual(changedExpected[y * 4 + x])
    expect(Array.from(changed.data)).not.toEqual(Array.from(first.data))

    // Adjacent tile-center bilinear interpolation (left tile uniform identity, right tile clipped LUT).
    await page.getByTestId('clahe-clear-files').click()
    await page.getByTestId('clahe-clip-limit').fill('2')
    await page.getByTestId('clahe-tiles').fill('2')
    const blendPixels = [
      [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [1, 1, 1, 255],
      [0, 0, 0, 255], [0, 0, 0, 255], [255, 255, 255, 255], [255, 255, 255, 255],
      [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255],
      [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255],
    ]
    await page.getByTestId('clahe-file-input').setInputFiles({ name: 'blend.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 4, 4, blendPixels) })
    await page.getByTestId('clahe-process').click()
    await expect(page.getByTestId('clahe-result')).toContainText('blend-clahe.png')
    const blend = pngPixels((await downloadBytes(page, 'clahe-download', /^blend-clahe\.png$/)).bytes)
    const blendExpected = expectedClahe(blendPixels, 4, 4, 2, 2)
    for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) expect(pixelAt(blend, x, y)).toEqual(blendExpected[y * 4 + x])
    // Same luma 0 maps differently inside the local field (32/96) rather than one global mapping.
    expect(pixelAt(blend, 0, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(blend, 1, 0)).toEqual([32, 32, 32, 255])
    expect(pixelAt(blend, 2, 0)).toEqual([96, 96, 96, 255])
    expect(pixelAt(blend, 3, 0)).toEqual([191, 191, 191, 255])

    // Transparent pixels are excluded from statistics and cleared to RGB 0; visible Alpha is preserved.
    await page.getByTestId('clahe-clear-files').click()
    await page.getByTestId('clahe-clip-limit').fill('2')
    await page.getByTestId('clahe-tiles').fill('2')
    // Canvas premultiplies/unpremultiplies on both input decode and output PNG encode. A fractional-alpha
    // non-endpoint is only a fixed point if BOTH the decoded input and the CLAHE output are 0/255:
    // 80@128 has non-integer premultiplied 80*128/255=40.156..., and an output 96@128 can round to 98
    // in Gecko's encode chain. This fixture uses constant-luma tiles/extremes so every alpha=1/128
    // output is exactly 0 or 255 (0*a/255 and 255*a/255 are integers), while opaque 127 maps to 128
    // only because semi-transparent 255@128 shares its tile; transparent pixels carry hidden RGB.
    const alphaPixels = [
      [127, 127, 127, 255], [255, 255, 255, 128], [255, 0, 0, 0], [0, 0, 0, 1],
      [0, 0, 255, 0], [0, 0, 0, 128], [255, 255, 255, 1], [0, 0, 0, 0],
    ]
    await page.getByTestId('clahe-file-input').setInputFiles({ name: 'alpha.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 4, 2, alphaPixels) })
    await page.getByTestId('clahe-process').click()
    await expect(page.getByTestId('clahe-result')).toContainText('alpha-clahe.png')
    const alphaOut = pngPixels((await downloadBytes(page, 'clahe-download', /^alpha-clahe\.png$/)).bytes)
    const alphaExpected = expectedClahe(alphaPixels, 4, 2, 2, 2)
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 4; x += 1) expect(pixelAt(alphaOut, x, y)).toEqual(alphaExpected[y * 4 + x])
    }
    expect(pixelAt(alphaOut, 0, 0)).toEqual([128, 128, 128, 255])
    expect(pixelAt(alphaOut, 1, 0)).toEqual([255, 255, 255, 128])
    expect(pixelAt(alphaOut, 2, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(alphaOut, 3, 0)).toEqual([0, 0, 0, 1])
    expect(pixelAt(alphaOut, 0, 1)).toEqual([0, 0, 0, 0])
    expect(pixelAt(alphaOut, 1, 1)).toEqual([0, 0, 0, 128])
    expect(pixelAt(alphaOut, 2, 1)).toEqual([255, 255, 255, 1])
    expect(pixelAt(alphaOut, 3, 1)).toEqual([0, 0, 0, 0])
    expect(pixelAt(alphaOut, 1, 0)[3]).toBe(128)
    expect(pixelAt(alphaOut, 1, 1)[3]).toBe(128)
    expect(pixelAt(alphaOut, 3, 0)[3]).toBe(1)
    expect(pixelAt(alphaOut, 2, 1)[3]).toBe(1)
  })

  test('B24 CLAHE rejects oversized files/dimensions/pixels and corrupt input, and honours cancellation', async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    const oversizedPng = testInfo.outputPath('b24-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.goto('/tools/clahe?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgClahe')
      await page.getByTestId('clahe-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgClahe!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, 'memejpgClahe', bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgClahe!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CLAHE-1004' } } })
      await expect(page.getByTestId('clahe-error')).toBeVisible()

      await page.getByTestId('clahe-clear-files').click()
      await page.getByTestId('clahe-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await canvasPng(page, 8193, 1, '#ff0000') })
      const wideStart = await page.evaluate(() => window.memejpgClahe!.v1.process())
      expect(wideStart.ok).toBe(true)
      if (!wideStart.ok) return
      await waitForJob(page, 'memejpgClahe', wideStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgClahe!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CLAHE-1004' } } })

      await page.getByTestId('clahe-clear-files').click()
      await page.getByTestId('clahe-file-input').setInputFiles({ name: 'many-pixels.png', mimeType: 'image/png', buffer: await canvasPng(page, 2048, 1954, '#808080') })
      const pixelsStart = await page.evaluate(() => window.memejpgClahe!.v1.process())
      expect(pixelsStart.ok).toBe(true)
      if (!pixelsStart.ok) return
      await waitForJob(page, 'memejpgClahe', pixelsStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgClahe!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CLAHE-1004' } } })

      await page.getByTestId('clahe-clear-files').click()
      await page.getByTestId('clahe-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
      const badStart = await page.evaluate(() => window.memejpgClahe!.v1.process())
      expect(badStart.ok).toBe(true)
      if (!badStart.ok) return
      await waitForJob(page, 'memejpgClahe', badStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgClahe!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CLAHE-1002' } } })
      await expect(page.getByTestId('clahe-error')).toBeVisible()

      await page.getByTestId('clahe-clear-files').click()
      await page.getByTestId('clahe-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelStart = await page.evaluate(async () => {
        const api = window.memejpgClahe!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelStart).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelStart.started.ok) return
      await waitForJob(page, 'memejpgClahe', cancelStart.started.value.jobId, 'cancelled')
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('B24 tool page exposes versioned API, canonical/JSON-LD, sitemap hreflang, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    const slug = 'clahe'
    const title = 'CLAHE local contrast'
    const namespace = 'memejpgClahe'
    const prefix = 'clahe'
    const codePrefix = 'CLAHE'
    await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
    await waitForApi(page, namespace)
    await expect(page.locator('.toolkit-head h1')).toContainText(title)
    expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe(`https://memejpg.com/tools/${slug}?lang=en`)
    expect(await page.title()).toContain(title)
    const jsonLd = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}'))
    expect(jsonLd).toMatchObject({ '@type': 'SoftwareApplication', url: `https://memejpg.com/tools/${slug}` })
    expect(
      await page.evaluate((name) => {
        const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown; cancel(x: unknown): unknown; getConfig(): unknown; schema(): unknown; capabilities(): unknown } }>)[name].v1
        return { configure: api.configure('bad'), job: api.getJob({}), cancel: api.cancel({ jobId: 'nope' }), config: api.getConfig(), schema: api.schema(), capabilities: api.capabilities() }
      }, namespace),
    ).toMatchObject({
      configure: { ok: false, error: { code: `${codePrefix}-1001` } },
      job: { ok: false, error: { code: `${codePrefix}-1001` } },
      cancel: { ok: false, error: { code: `${codePrefix}-1001` } },
      config: { ok: true, value: { clipLimit: 2, tiles: 8 } },
      schema: { ok: true, value: { version: '1.0' } },
      capabilities: {
        ok: true,
        value: {
          tool: 'clahe',
          clip: [1, 10],
          tiles: [2, 16],
          defaults: { clipLimit: 2, tiles: 8 },
          alpha: 'kept; zero=excluded/RGB0',
          semantics: SEMANTICS,
          maxOperations: 32_000_000,
          input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
          output: { formats: ['image/png'], maxPixels: 4_000_000, maxEdge: 8192 },
        },
      },
    })
    expect(
      await page.evaluate((name) => {
        const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown } }>)[name].v1
        return { ok: api.configure({ clipLimit: 3.5, tiles: 4 }), bad: api.configure({ clipLimit: 0, tiles: 17 }) }
      }, namespace),
    ).toMatchObject({
      ok: { ok: true, value: { config: { clipLimit: 3.5, tiles: 4 }, warnings: [] } },
      bad: {
        ok: true,
        value: {
          config: { clipLimit: 3.5, tiles: 4 },
          warnings: [
            { field: 'clipLimit', reason: 'expected-1-10' },
            { field: 'tiles', reason: 'expected-integer-2-16' },
          ],
        },
      },
    })
    expect(await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace)).toMatchObject({
      ok: false,
      error: { code: `${codePrefix}-1006` },
    })
    const apiFixture = Array.from({ length: 16 }, (_, i) => [i * 16, i * 16, i * 16, 255])
    await page.getByTestId('clahe-file-input').setInputFiles({ name: 'api.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 4, 4, apiFixture) })
    const apiStarted = await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<{ ok: boolean; value?: { jobId: string } }> } }>)[name].v1.process(), namespace)
    expect(apiStarted).toMatchObject({ ok: true })
    if (!apiStarted.ok || !apiStarted.value) return
    const apiJob = await waitForJob(page, namespace, apiStarted.value.jobId)
    expect(apiJob?.results?.[0]).toMatchObject({
      name: 'api-clahe.png',
      mime: 'image/png',
      width: 4,
      height: 4,
      clipLimit: 3.5,
      tiles: 4,
      tileWidth: 1,
      tileHeight: 1,
      operations: 16 * 8 + 16 * 256,
    })
    await page.getByTestId(`${prefix}-automation-open`).click()
    await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
    await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId(`docs-guide-${slug}`)).toBeVisible()
    const response = await page.request.get('/sitemap.xml')
    expect(response.status()).toBe(200)
    const sitemap = await response.text()
    expect(sitemap).toContain(`<loc>https://memejpg.com/tools/${slug}</loc>`)
    for (const locale of ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']) {
      expect(sitemap).toContain(`hreflang="${locale}" href="https://memejpg.com/tools/${slug}?lang=${locale}"`)
    }
  })

  test('B24 tool renders translated UI in all eight locales and fits a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/clahe?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgClahe')
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      await expect(page.locator('label[for="clahe-clip-limit"]')).not.toContainText('clahe.')
      await expect(page.locator('label[for="clahe-tiles"]')).not.toContainText('clahe.')
      await expect(page.getByTestId('clahe-clip-limit')).toHaveValue('2')
      await expect(page.getByTestId('clahe-tiles')).toHaveValue('8')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/clahe?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('CLAHE 局部对比度增强')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/clahe?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
