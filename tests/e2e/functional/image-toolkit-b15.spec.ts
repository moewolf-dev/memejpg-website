import { closeSync, existsSync, ftruncateSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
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

async function setControl(page: Page, testId: string, value: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = next
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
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

test.describe('B15 image toolkit', () => {
  test('percent-crop applies explicit percentage rectangles, defined rounding, 1px minimum, edge clamping and scale invariance', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/percent-crop?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgPercentCrop')
    await expect(page.locator('.toolkit-head h1')).toContainText('Percent Rectangle Crop')
    await expect(page.locator('.toolkit-head p')).toContainText(/Crop an explicit percentage rectangle/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not centered/i)
    expect(await page.evaluate(() => window.memejpgPercentCrop!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'percent-crop',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        percentRange: [0, 100],
        rounding: 'round+clamp',
        minSize: [1, 1],
      },
    })
    expect(await page.evaluate(() => window.memejpgPercentCrop!.v1.configure({ width: 0, height: 100 }))).toMatchObject({
      ok: true,
      value: { config: { width: 0, height: 100 }, warnings: [expect.objectContaining({ field: 'width' })] },
    })
    await page.evaluate(() => window.memejpgPercentCrop!.v1.configure({ x: 0, y: 0, width: 100, height: 100 }))

    // 4x2 source: opaque and semi-transparent values; RGB 160/170/180 with alpha 51 (=255/5)
    // has exact premultiplied representation (32/34/36) so Canvas/PNG does not round it.
    const source = await canvasPngPixels(page, 4, 2, [
      [1, 2, 3, 255], [10, 20, 30, 255], [255, 255, 255, 128], [0, 0, 0, 0],
      [100, 110, 120, 255], [130, 140, 150, 255], [160, 170, 180, 51], [190, 200, 210, 255],
    ])
    const sourceDecoded = pngPixels(source)
    expect(pixelAt(sourceDecoded, 1, 0)).toEqual([10, 20, 30, 255])
    expect(pixelAt(sourceDecoded, 2, 0)).toEqual([255, 255, 255, 128])
    expect(pixelAt(sourceDecoded, 2, 1)).toEqual([160, 170, 180, 51])
    await page.getByTestId('crop-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: source })
    await setControl(page, 'crop-x', '25')
    await setControl(page, 'crop-y', '50')
    await setControl(page, 'crop-width', '50')
    await setControl(page, 'crop-height', '50')
    await page.getByTestId('crop-process').click()
    await expect(page.getByTestId('crop-result')).toContainText('photo-cropped.png')
    await expect(page.getByTestId('crop-summary')).toContainText('2×1 px')
    await expect(page.getByTestId('crop-preview')).toBeVisible()
    const firstBytes = (await downloadBytes(page, 'crop-download', /^photo-cropped\.png$/)).bytes
    expect(firstBytes.includes(Buffer.from('tEXt'))).toBe(false)
    const first = pngPixels(firstBytes)
    expect([first.width, first.height]).toEqual([2, 1])
    expect(pixelAt(first, 0, 0)).toEqual([130, 140, 150, 255])
    expect(pixelAt(first, 1, 0)).toEqual([160, 170, 180, 51])

    // API job metadata exposes the exact rect; rounding and 1px edge clamp are explicit.
    await page.evaluate(() => window.memejpgPercentCrop!.v1.configure({ x: 50, y: 0, width: 50, height: 100 }))
    const fullHeightStart = await page.evaluate(() => window.memejpgPercentCrop!.v1.process())
    expect(fullHeightStart.ok).toBe(true)
    if (!fullHeightStart.ok) return
    const fullHeightJob = await waitForJob(page, 'memejpgPercentCrop', fullHeightStart.value.jobId)
    expect(fullHeightJob?.results?.[0]).toMatchObject({ width: 2, height: 2, rect: { x: 2, y: 0, width: 2, height: 2 } })
    await page.evaluate(() => window.memejpgPercentCrop!.v1.configure({ x: 100, y: 100, width: 25, height: 25 }))
    const edgeStart = await page.evaluate(() => window.memejpgPercentCrop!.v1.process())
    expect(edgeStart.ok).toBe(true)
    if (!edgeStart.ok) return
    const edgeJob = await waitForJob(page, 'memejpgPercentCrop', edgeStart.value.jobId)
    expect(edgeJob?.results?.[0]).toMatchObject({ width: 1, height: 1, rect: { x: 3, y: 1, width: 1, height: 1 } })
    const edge = pngPixels((await downloadBytes(page, 'crop-download', /^photo-cropped\.png$/)).bytes)
    expect(pixelAt(edge, 0, 0)).toEqual([190, 200, 210, 255])

    // Same percentage selection remains identical at a phone viewport / CSS size.
    await page.evaluate(() => window.memejpgPercentCrop!.v1.configure({ x: 25, y: 50, width: 50, height: 50 }))
    await page.setViewportSize({ width: 390, height: 844 })
    const scaledStart = await page.evaluate(() => window.memejpgPercentCrop!.v1.process())
    expect(scaledStart.ok).toBe(true)
    if (!scaledStart.ok) return
    await waitForJob(page, 'memejpgPercentCrop', scaledStart.value.jobId)
    const scaled = pngPixels((await downloadBytes(page, 'crop-download', /^photo-cropped\.png$/)).bytes)
    expect(Array.from(scaled.data)).toEqual(Array.from(first.data))

    // Zero-size rectangle is rejected explicitly.
    await page.evaluate(() => window.memejpgPercentCrop!.v1.configure({ x: 0, y: 0, width: 0, height: 100 }))
    const zeroStart = await page.evaluate(() => window.memejpgPercentCrop!.v1.process())
    expect(zeroStart.ok).toBe(true)
    if (!zeroStart.ok) return
    await waitForJob(page, 'memejpgPercentCrop', zeroStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgPercentCrop!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CROP-1007' } } })
    await expect(page.getByTestId('crop-error')).toBeVisible()
  })

  test('channel-merge combines same-size R/G/B grayscale sources into color PNG with optional alpha and rejects bad sizes/counts', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/channel-merge?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgChannelMerge')
    await expect(page.locator('.toolkit-head h1')).toContainText('Channel Merge')
    await expect(page.locator('.toolkit-head p')).toContainText(/Merge same-size R\/G\/B grayscale sources/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not RGB split/i)
    expect(await page.evaluate(() => window.memejpgChannelMerge!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'channel-merge',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 4, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        expectedFiles: 3,
        optionalAlpha: true,
        sourceOrder: ['red', 'green', 'blue', 'alpha'],
        grayscale: 'Rec.709 luma; source alpha ignored',
        sizeMustMatch: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgChannelMerge!.v1.configure({ alpha: 'yes' }))).toMatchObject({
      ok: true,
      value: { config: { alpha: false }, warnings: [expect.objectContaining({ field: 'alpha' })] },
    })

    const grayBuf = (values: number[][]) =>
      canvasPngPixels(page, values[0].length, values.length, values.flatMap((row) => row.flatMap((v) => [[v, v, v, 255]])))
    const red = await grayBuf([[255, 10], [0, 100]])
    const green = await grayBuf([[0, 20], [255, 150]])
    const blue = await grayBuf([[0, 30], [0, 200]])
    await page.getByTestId('merge-file-input').setInputFiles([
      { name: 'r.png', mimeType: 'image/png', buffer: red },
      { name: 'g.png', mimeType: 'image/png', buffer: green },
      { name: 'b.png', mimeType: 'image/png', buffer: blue },
    ])
    await page.getByTestId('merge-process').click()
    await expect(page.getByTestId('merge-result')).toContainText('r-merged.png')
    await expect(page.getByTestId('merge-summary')).toContainText('2×2 px')
    await expect(page.getByTestId('merge-preview')).toBeVisible()
    const merged = pngPixels((await downloadBytes(page, 'merge-download', /^r-merged\.png$/)).bytes)
    expect([merged.width, merged.height]).toEqual([2, 2])
    expect(pixelAt(merged, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixelAt(merged, 1, 0)).toEqual([10, 20, 30, 255])
    expect(pixelAt(merged, 0, 1)).toEqual([0, 255, 0, 255])
    expect(pixelAt(merged, 1, 1)).toEqual([100, 150, 200, 255])

    // Optional fourth source supplies output alpha; use alpha 51 (=255/5) on nonzero partial pixels
    // so the exact channel bytes survive Canvas premultiplied PNG round-trips.
    // This four-file step reuses the same r/g/b fixtures as the three-file step above:
    // (1,0) RGB=(10,20,30), (0,1)=(0,255,0), (1,1)=(100,150,200), and alpha=(51,51,255).
    await page.getByTestId('merge-clear-files').click()
    const alpha = await grayBuf([[0, 51], [51, 255]])
    await page.getByTestId('merge-file-input').setInputFiles([
      { name: 'r.png', mimeType: 'image/png', buffer: red },
      { name: 'g.png', mimeType: 'image/png', buffer: green },
      { name: 'b.png', mimeType: 'image/png', buffer: blue },
      { name: 'a.png', mimeType: 'image/png', buffer: alpha },
    ])
    await page.getByTestId('merge-alpha').check()
    const alphaStart = await page.evaluate(() => window.memejpgChannelMerge!.v1.process())
    expect(alphaStart.ok).toBe(true)
    if (!alphaStart.ok) return
    const alphaJob = await waitForJob(page, 'memejpgChannelMerge', alphaStart.value.jobId)
    expect(alphaJob?.results?.[0]).toMatchObject({
      width: 2, height: 2, channels: 4, hasAlpha: true, transparentPixels: 1, partialAlphaPixels: 2, opaquePixels: 1,
    })
    const mergedAlpha = pngPixels((await downloadBytes(page, 'merge-download', /^r-merged\.png$/)).bytes)
    // Visible semantics for alpha=0: fully transparent. Browser Canvas/PNG premultiplication
    // discards hidden RGB on alpha=0; the core RGBA channel calculation for that pixel is asserted in unit tests.
    const transparentPixel = pixelAt(mergedAlpha, 0, 0)
    expect(transparentPixel[3]).toBe(0)
    expect(pixelAt(mergedAlpha, 1, 0)).toEqual([10, 20, 30, 51])
    expect(pixelAt(mergedAlpha, 0, 1)).toEqual([0, 255, 0, 51])
    expect(pixelAt(mergedAlpha, 1, 1)).toEqual([100, 150, 200, 255])

    // Dimension mismatch is rejected, never cropped.
    await page.getByTestId('merge-clear-files').click()
    const short = await grayBuf([[1, 2]])
    await page.getByTestId('merge-file-input').setInputFiles([
      { name: 'r.png', mimeType: 'image/png', buffer: red },
      { name: 'g.png', mimeType: 'image/png', buffer: short },
      { name: 'b.png', mimeType: 'image/png', buffer: blue },
    ])
    await page.getByTestId('merge-alpha').uncheck()
    const mismatchStart = await page.evaluate(() => window.memejpgChannelMerge!.v1.process())
    expect(mismatchStart.ok).toBe(true)
    if (!mismatchStart.ok) return
    const mismatchJob = await waitForJob(page, 'memejpgChannelMerge', mismatchStart.value.jobId, 'failed')
    expect(mismatchJob?.failures?.[0]).toMatchObject({ code: 'MERGE-1005' })
    expect(await page.evaluate(() => window.memejpgChannelMerge!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MERGE-1005' } } })
    await expect(page.getByTestId('merge-error')).toBeVisible()

    // Wrong count is rejected explicitly.
    await page.getByTestId('merge-clear-files').click()
    await page.getByTestId('merge-file-input').setInputFiles([
      { name: 'r.png', mimeType: 'image/png', buffer: red },
      { name: 'g.png', mimeType: 'image/png', buffer: green },
    ])
    const countStart = await page.evaluate(() => window.memejpgChannelMerge!.v1.process())
    expect(countStart.ok).toBe(true)
    if (!countStart.ok) return
    const countJob = await waitForJob(page, 'memejpgChannelMerge', countStart.value.jobId, 'failed')
    expect(countJob?.failures?.[0]).toMatchObject({ code: 'MERGE-1006' })
    expect(await page.evaluate(() => window.memejpgChannelMerge!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MERGE-1006' } } })
    await expect(page.getByTestId('merge-error')).toBeVisible()
  })

  test('B15 tools reject oversized files and honour cancellation', async ({ page }, testInfo) => {
    test.setTimeout(210_000)
    const oversizedPng = testInfo.outputPath('b15-oversized-r.png')
    const smallGPng = testInfo.outputPath('b15-small-g.png')
    const smallBPng = testInfo.outputPath('b15-small-b.png')
    // Sparse local file just over the real 64 MiB product limit; path upload avoids Playwright's 50 MB buffer cap.
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    const small = await canvasPng(page, 2, 2, '#000000')
    writeFileSync(smallGPng, small)
    writeFileSync(smallBPng, small)
    try {
      const large = await canvasPng(page, 1000, 1000, '#ff0000')
      await page.goto('/tools/percent-crop?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgPercentCrop')
      await page.getByTestId('crop-file-input').setInputFiles(oversizedPng)
      const bigCrop = await page.evaluate(() => window.memejpgPercentCrop!.v1.process())
      expect(bigCrop.ok).toBe(true)
      if (!bigCrop.ok) return
      await waitForJob(page, 'memejpgPercentCrop', bigCrop.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgPercentCrop!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CROP-1004' } } })
      await page.getByTestId('crop-clear-files').click()
      await page.getByTestId('crop-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: large })
      const cancelCrop = await page.evaluate(async () => {
        const api = window.memejpgPercentCrop!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelCrop).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelCrop.started.ok) return
      await waitForJob(page, 'memejpgPercentCrop', cancelCrop.started.value.jobId, 'cancelled')

      await page.goto('/tools/channel-merge?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgChannelMerge')
      await page.getByTestId('merge-file-input').setInputFiles([oversizedPng, smallGPng, smallBPng])
      const bigMerge = await page.evaluate(() => window.memejpgChannelMerge!.v1.process())
      expect(bigMerge.ok).toBe(true)
      if (!bigMerge.ok) return
      await waitForJob(page, 'memejpgChannelMerge', bigMerge.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgChannelMerge!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MERGE-1004' } } })
      await page.getByTestId('merge-clear-files').click()
      await page.getByTestId('merge-file-input').setInputFiles([
        { name: 'r.png', mimeType: 'image/png', buffer: large },
        { name: 'g.png', mimeType: 'image/png', buffer: large },
        { name: 'b.png', mimeType: 'image/png', buffer: large },
      ])
      const cancelMerge = await page.evaluate(async () => {
        const api = window.memejpgChannelMerge!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelMerge).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelMerge.started.ok) return
      await waitForJob(page, 'memejpgChannelMerge', cancelMerge.started.value.jobId, 'cancelled')
    } finally {
      for (const file of [oversizedPng, smallGPng, smallBPng]) {
        if (existsSync(file)) unlinkSync(file)
      }
    }
  })

  test('B15 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['percent-crop', 'Percent Rectangle Crop', 'memejpgPercentCrop', 'crop', 'CROP'],
      ['channel-merge', 'Channel Merge', 'memejpgChannelMerge', 'merge', 'MERGE'],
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
      expect(await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace)).toMatchObject({
        ok: false,
        error: { code: `${codePrefix}-1006` },
      })
      await page.getByTestId(`${prefix}-automation-open`).click()
      await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)
    }
    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const title of ['Percent Rectangle Crop', 'Channel Merge']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['percent-crop', 'channel-merge']) {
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

  test('B15 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['percent-crop', 'memejpgPercentCrop'],
      ['channel-merge', 'memejpgChannelMerge'],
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
    await page.goto('/tools/percent-crop?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('百分比矩形裁剪')
    await page.goto('/tools/channel-merge?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('通道重组')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
