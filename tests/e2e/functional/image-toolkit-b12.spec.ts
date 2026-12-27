import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'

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

interface PixelBlock {
  x: number
  y: number
  width: number
  height: number
  color: [number, number, number, number]
}

async function canvasBlocksPng(page: Page, width: number, height: number, blocks: PixelBlock[]): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, blocks }: { width: number; height: number; blocks: PixelBlock[] }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      const image = ctx.createImageData(width, height)
      for (const block of blocks) {
        for (let y = block.y; y < block.y + block.height; y += 1) {
          for (let x = block.x; x < block.x + block.width; x += 1) {
            image.data.set(block.color, (y * width + x) * 4)
          }
        }
      }
      ctx.putImageData(image, 0, 0)
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height, blocks },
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

function pngSize(bytes: Buffer): { width: number; height: number } {
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE) || bytes.toString('ascii', 12, 16) !== 'IHDR') throw new Error('not a PNG')
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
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

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

test.describe('B12 image toolkit', () => {
  test('color-correct maps a sampled neutral reference to Rec.709 gray, preserves alpha and handles extreme references', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/color-correct?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgColorCorrect')
    await expect(page.locator('.toolkit-head h1')).toContainText('Reference Color Correction')
    await expect(page.locator('.toolkit-head p')).toContainText(/Reference-neutral colour correction/i)
    expect(await page.evaluate(() => window.memejpgColorCorrect!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'color-correct',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        correction: 'reference-offset-rec709-luma',
        sampling: 'click-preview-or-hex',
        autoWhiteBalance: false,
        alphaPreserved: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgColorCorrect!.v1.configure({ reference: 'nope' }))).toMatchObject({
      ok: true,
      value: { config: { reference: '#808080' }, warnings: [expect.objectContaining({ field: 'reference' })] },
    })

    // Same pixel values as four 120px quadrants so the preview is large enough for a stable real-browser hit.
    // Clicking the #c89664 (200,150,100) quadrant samples it, then correction maps it to luma gray #9d9d9d (157) with offsets [-43,+7,+57].
    const cast = await canvasBlocksPng(page, 240, 240, [
      { x: 0, y: 0, width: 120, height: 120, color: [200, 150, 100, 255] },
      { x: 120, y: 0, width: 120, height: 120, color: [10, 20, 30, 255] },
      { x: 0, y: 120, width: 120, height: 120, color: [255, 255, 255, 255] },
      { x: 120, y: 120, width: 120, height: 120, color: [128, 128, 128, 255] },
    ])
    await page.getByTestId('correct-file-input').setInputFiles({ name: 'cast.png', mimeType: 'image/png', buffer: cast })
    const source = page.getByTestId('correct-source')
    await expect(source).toBeVisible()
    await source.scrollIntoViewIfNeeded()
    const sourceBox = await source.boundingBox()
    expect(sourceBox).not.toBeNull()
    const box = sourceBox!
    const viewport = page.viewportSize()!
    const naturalSize = await source.evaluate((image) => {
      const img = image as HTMLImageElement
      return { width: img.naturalWidth, height: img.naturalHeight }
    })
    expect(naturalSize).toEqual({ width: 240, height: 240 })
    // CSS layout boxes can carry browser sub-pixel rounding (e.g. 240.000061 on Firefox); natural size stays exact.
    expect(box.width).toBeCloseTo(240, 2)
    expect(box.height).toBeCloseTo(240, 2)
    expect(box.y).toBeGreaterThan(70)
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
    const sampleX = box.x + 60
    const sampleY = box.y + 60
    const hitTarget = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('data-testid') ?? null,
      { x: sampleX, y: sampleY },
    )
    expect(hitTarget).toBe('correct-source')
    await source.click({ position: { x: 60, y: 60 } })
    await expect(page.getByTestId('correct-reference-value')).toHaveText('#c89664')
    await page.getByTestId('correct-process').click()
    await expect(page.getByTestId('correct-result')).toContainText('cast-corrected.png')
    await expect(page.getByTestId('correct-result')).toContainText('240 × 240')
    await expect(page.getByTestId('correct-summary')).toContainText('#c89664→#9d9d9d · 240×240')
    await expect(page.getByTestId('correct-preview')).toBeVisible()
    const out = await downloadBytes(page, 'correct-download', /^cast-corrected\.png$/)
    const outPng = pngPixels(out.bytes)
    expect([outPng.width, outPng.height]).toEqual([240, 240])
    expect(pixelAt(outPng, 60, 60)).toEqual([157, 157, 157, 255])
    expect(pixelAt(outPng, 180, 60)).toEqual([0, 27, 87, 255])
    expect(pixelAt(outPng, 60, 180)).toEqual([212, 255, 255, 255])
    expect(pixelAt(outPng, 180, 180)).toEqual([85, 135, 185, 255])
    expect(out.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(out.bytes.includes(Buffer.from('tEXt'))).toBe(false)

    // Neutral reference is the identity and preserves partial alpha pixels exactly.
    await page.getByTestId('correct-clear-files').click()
    await page.evaluate(() => window.memejpgColorCorrect!.v1.configure({ reference: '#808080' }))
    await page.getByTestId('correct-file-input').setInputFiles({
      name: 'neutral.png',
      mimeType: 'image/png',
      buffer: await canvasPngPixels(page, 2, 1, [[255, 0, 0, 64], [0, 255, 0, 128]]),
    })
    await page.getByTestId('correct-process').click()
    const neutral = await downloadBytes(page, 'correct-download', /^neutral-corrected\.png$/)
    const neutralPng = pngPixels(neutral.bytes)
    expect(pixelAt(neutralPng, 0, 0)).toEqual([255, 0, 0, 64])
    expect(pixelAt(neutralPng, 1, 0)).toEqual([0, 255, 0, 128])

    // Extreme pure-red reference maps red to luma gray 54 without division by zero; pure black/white are identity.
    await page.getByTestId('correct-clear-files').click()
    const red = await canvasPngPixels(page, 1, 1, [[255, 0, 0, 255]])
    await page.getByTestId('correct-file-input').setInputFiles({ name: 'red.png', mimeType: 'image/png', buffer: red })
    await page.evaluate(() => window.memejpgColorCorrect!.v1.configure({ reference: '#ff0000' }))
    const redStart = await page.evaluate(() => window.memejpgColorCorrect!.v1.process())
    expect(redStart.ok).toBe(true)
    if (!redStart.ok) return
    const redJob = await waitForJob(page, 'memejpgColorCorrect', redStart.value.jobId)
    expect(redJob?.results?.[0]).toMatchObject({ name: 'red-corrected.png', reference: '#ff0000', target: 54, offsets: [-201, 54, 54], width: 1, height: 1, alphaPreserved: true, totalPixels: 1 })
    const redOut = await downloadBytes(page, 'correct-download', /^red-corrected\.png$/)
    expect(pixelAt(pngPixels(redOut.bytes), 0, 0)).toEqual([54, 54, 54, 255])
    for (const reference of ['#000000', '#ffffff']) {
      expect(await page.evaluate((ref) => window.memejpgColorCorrect!.v1.configure({ reference: ref }), reference)).toMatchObject({ ok: true })
      const start = await page.evaluate(() => window.memejpgColorCorrect!.v1.process())
      expect(start.ok).toBe(true)
      if (!start.ok) return
      const job = await waitForJob(page, 'memejpgColorCorrect', start.value.jobId)
      expect(job?.results?.[0]).toMatchObject({ reference, offsets: [0, 0, 0] })
    }

    await page.getByTestId('correct-clear-files').click()
    await page.getByTestId('correct-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgColorCorrect!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgColorCorrect', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgColorCorrect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CORRECT-1002' } } })
    await expect(page.getByTestId('correct-error')).toBeVisible()
  })

  test('pwa-icons exports eight PNG sizes, maskable safe-zone variants, manifest paths/purposes and keeps alpha semantics', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/pwa-icons?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgPwaIcons')
    await expect(page.locator('.toolkit-head h1')).toContainText('PWA Icon Pack & Manifest')
    await expect(page.locator('.toolkit-head p')).toContainText(/PNG icons 72–512/i)
    expect(await page.evaluate(() => window.memejpgPwaIcons!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'pwa-icons',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['application/zip', 'image/png', 'application/json'], maxPixels: 16_777_216, maxEdge: 8192 },
        sizes: [72, 96, 128, 144, 152, 192, 384, 512],
        maskable: true,
        safeZonePercent: 10,
        manifest: 'manifest.json',
        iconPaths: 'icons/icon-{size}x{size}.png',
        maskableIconPaths: 'icons/icon-maskable-{size}x{size}.png',
        alpha: 'any preserves source alpha; maskable uses opaque background',
        notIco: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgPwaIcons!.v1.configure({ maskable: 'yes', background: 'bad' }))).toMatchObject({
      ok: true,
      value: {
        config: { maskable: true, background: '#ffffff' },
        warnings: [
          expect.objectContaining({ field: 'maskable' }),
          expect.objectContaining({ field: 'background' }),
        ],
      },
    })

    const pixels: number[][] = []
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) pixels.push(x >= 1 && x <= 2 && y >= 1 && y <= 2 ? [255, 0, 0, 255] : [0, 0, 0, 0])
    }
    const source = await canvasPngPixels(page, 4, 4, pixels)
    await page.getByTestId('pwa-file-input').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: source })
    await setControl(page, 'pwa-background', '#112233')
    await page.getByTestId('pwa-process').click()
    await expect(page.getByTestId('pwa-result')).toContainText('logo-pwa-icons.zip')
    await expect(page.getByTestId('pwa-result')).toContainText('512 × 512')
    await expect(page.getByTestId('pwa-summary')).toContainText('16 PNG · 72–512')
    const fullZip = await downloadBytes(page, 'pwa-download', /^logo-pwa-icons\.zip$/)
    const entries = unzipSync(new Uint8Array(fullZip.bytes))
    const names = Object.keys(entries)
    expect(names).toHaveLength(17)
    expect(names.some((name) => name.endsWith('.ico'))).toBe(false)
    expect(names).toContain('manifest.json')
    expect(names).toContain('icons/icon-72x72.png')
    expect(names).toContain('icons/icon-512x512.png')
    expect(names).toContain('icons/icon-maskable-72x72.png')
    expect(names).toContain('icons/icon-maskable-512x512.png')
    for (const size of [72, 96, 128, 144, 152, 192, 384, 512]) {
      expect(pngSize(Buffer.from(entries[`icons/icon-${size}x${size}.png`]))).toEqual({ width: size, height: size })
      expect(pngSize(Buffer.from(entries[`icons/icon-maskable-${size}x${size}.png`]))).toEqual({ width: size, height: size })
    }
    const manifest = JSON.parse(Buffer.from(entries['manifest.json']).toString('utf8')) as {
      name: string
      short_name: string
      start_url: string
      display: string
      background_color: string
      theme_color: string
      icons: Array<{ src: string; sizes: string; type: string; purpose: string }>
    }
    expect(manifest).toMatchObject({
      name: 'logo',
      short_name: 'logo',
      start_url: '/',
      display: 'standalone',
      background_color: '#112233',
      theme_color: '#112233',
    })
    expect(manifest.icons).toHaveLength(16)
    expect(manifest.icons[0]).toEqual({ src: 'icons/icon-72x72.png', sizes: '72x72', type: 'image/png', purpose: 'any' })
    expect(manifest.icons[8]).toEqual({ src: 'icons/icon-maskable-72x72.png', sizes: '72x72', type: 'image/png', purpose: 'maskable' })
    expect(manifest.icons[15]).toEqual({ src: 'icons/icon-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' })

    const any72 = pngPixels(Buffer.from(entries['icons/icon-72x72.png']))
    expect(pixelAt(any72, 0, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(any72, 36, 36)).toEqual([255, 0, 0, 255])
    expect(Buffer.from(entries['icons/icon-72x72.png']).includes(Buffer.from('tEXt'))).toBe(false)
    const maskable72 = pngPixels(Buffer.from(entries['icons/icon-maskable-72x72.png']))
    expect(pixelAt(maskable72, 0, 0)).toEqual([17, 34, 51, 255])
    expect(pixelAt(maskable72, 6, 36)).toEqual([17, 34, 51, 255])
    expect(pixelAt(maskable72, 36, 36)).toEqual([255, 0, 0, 255])

    // Disable maskable via API: only 8 any icons + manifest, all purpose=any.
    await page.evaluate(() => window.memejpgPwaIcons!.v1.configure({ maskable: false, background: '#000000' }))
    const start = await page.evaluate(() => window.memejpgPwaIcons!.v1.process())
    expect(start.ok).toBe(true)
    if (!start.ok) return
    const job = await waitForJob(page, 'memejpgPwaIcons', start.value.jobId)
    expect(job?.results?.[0]).toMatchObject({ name: 'logo-pwa-icons.zip', maskable: false, background: '#000000', iconCount: 8, notIco: true, width: 512, height: 512 })
    const anyOnlyZip = unzipSync(new Uint8Array((await downloadBytes(page, 'pwa-download', /^logo-pwa-icons\.zip$/)).bytes))
    expect(Object.keys(anyOnlyZip)).toHaveLength(9)
    expect(Object.keys(anyOnlyZip).some((name) => name.includes('maskable'))).toBe(false)
    const anyManifest = JSON.parse(Buffer.from(anyOnlyZip['manifest.json']).toString('utf8')) as { icons: Array<{ purpose: string }>; background_color: string }
    expect(anyManifest.background_color).toBe('#000000')
    expect(anyManifest.icons).toHaveLength(8)
    expect(anyManifest.icons.every((icon) => icon.purpose === 'any')).toBe(true)

    await page.getByTestId('pwa-clear-files').click()
    await page.getByTestId('pwa-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgPwaIcons!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgPwaIcons', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgPwaIcons!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PWA-1002' } } })
    await expect(page.getByTestId('pwa-error')).toBeVisible()
  })

  test('blank-detect batch classifies solid/near/content/transparent images, reproduces tolerance and exports JSON report only', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/blank-detect?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgBlankDetect')
    await expect(page.locator('.toolkit-head h1')).toContainText('Blank / Solid Image Detector')
    await expect(page.locator('.toolkit-head p')).toContainText(/Batch solid\/blank detector/i)
    expect(await page.evaluate(() => window.memejpgBlankDetect!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'blank-detect',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 20, maxFileBytes: 67_108_864 },
        output: { formats: ['application/json'], maxPixels: 16_777_216, maxEdge: 8192 },
        toleranceRange: [0, 64],
        alphaSemantics: 'alpha=0 ignored for colour uniformity; alpha>0 visible',
        deletesSources: false,
        exportsReport: 'blank-report.json',
      },
    })
    expect(await page.evaluate(() => window.memejpgBlankDetect!.v1.configure({ tolerance: 99 }))).toMatchObject({
      ok: true,
      value: { config: { tolerance: 64 }, warnings: [expect.objectContaining({ field: 'tolerance' })] },
    })
    expect(await page.evaluate(() => window.memejpgBlankDetect!.v1.configure({ tolerance: -3 }))).toMatchObject({ ok: true, value: { config: { tolerance: 0 } } })
    expect(await page.evaluate(() => window.memejpgBlankDetect!.v1.configure({ tolerance: 'bad' }))).toMatchObject({ ok: true, value: { config: { tolerance: 0 }, warnings: [expect.objectContaining({ field: 'tolerance' })] } })
    expect(await page.evaluate(() => window.memejpgBlankDetect!.v1.configure({ tolerance: 5 }))).toMatchObject({ ok: true, value: { config: { tolerance: 5 }, warnings: [] } })

    const solid = await canvasPngPixels(page, 2, 1, [[51, 102, 153, 255], [51, 102, 153, 255]])
    const near = await canvasPngPixels(page, 2, 1, [[100, 100, 100, 255], [110, 100, 100, 255]])
    const content = await canvasPngPixels(page, 2, 1, [[200, 10, 20, 255], [10, 200, 20, 255]])
    const transparent = await canvasPngPixels(page, 2, 1, [[0, 0, 0, 0], [0, 0, 0, 0]])
    const half = await canvasPngPixels(page, 2, 2, [[0, 0, 255, 255], [0, 0, 255, 128], [0, 0, 255, 0], [0, 0, 255, 0]])
    await page.getByTestId('blank-file-input').setInputFiles([
      { name: 'solid.png', mimeType: 'image/png', buffer: solid },
      { name: 'near.png', mimeType: 'image/png', buffer: near },
      { name: 'content.png', mimeType: 'image/png', buffer: content },
      { name: 'transparent.png', mimeType: 'image/png', buffer: transparent },
      { name: 'half.png', mimeType: 'image/png', buffer: half },
    ])
    await setControl(page, 'blank-tolerance', '5')
    await page.getByTestId('blank-process').click()
    await expect(page.getByTestId('blank-summary')).toContainText('4 blank · 1 content · 0 failed')
    for (const index of [0, 1, 2, 3, 4]) await expect(page.getByTestId(`blank-row-${index}`)).toBeVisible()
    await expect(page.getByTestId('blank-row-0')).toContainText('solid.png')
    await expect(page.getByTestId('blank-row-2')).toContainText('content.png')
    await expect(page.getByTestId('blank-row-2')).toContainText('Content')
    await expect(page.getByTestId('blank-row-3')).toContainText('Blank')
    const reportOut = await downloadBytes(page, 'blank-download-report', /^blank-report\.json$/)
    const report = JSON.parse(reportOut.bytes.toString('utf8')) as {
      tool: string
      version: string
      tolerance: number
      alphaSemantics: string
      summary: { processed: number; blank: number; content: number; failed: number }
      files: Array<Record<string, unknown>>
      failures: Array<Record<string, unknown>>
    }
    expect(report).toMatchObject({
      tool: 'blank-detect',
      version: '1.0',
      tolerance: 5,
      alphaSemantics: 'alpha=0 ignored for colour uniformity; alpha>0 visible',
      summary: { processed: 5, blank: 4, content: 1, failed: 0 },
      failures: [],
    })
    const byFile = Object.fromEntries(report.files.map((entry) => [entry.file, entry]))
    expect(byFile['solid.png']).toMatchObject({ blank: true, kind: 'uniform', dominantColor: '#336699', meanRgb: [51, 102, 153], maxDeviation: 0, transparentPixels: 0, visiblePixels: 2, totalPixels: 2, tolerance: 5 })
    expect(byFile['near.png']).toMatchObject({ blank: true, kind: 'uniform', dominantColor: '#696464', meanRgb: [105, 100, 100], maxDeviation: 5, transparentPixels: 0, visiblePixels: 2, totalPixels: 2 })
    expect(byFile['content.png']).toMatchObject({ blank: false, kind: 'content', dominantColor: '#696914', meanRgb: [105, 105, 20], maxDeviation: 95, visiblePixels: 2, totalPixels: 2 })
    expect(byFile['transparent.png']).toMatchObject({ blank: true, kind: 'transparent', dominantColor: '#000000', meanRgb: [0, 0, 0], maxDeviation: 0, transparentPixels: 2, visiblePixels: 0, totalPixels: 2, transparentRatio: 1 })
    expect(byFile['half.png']).toMatchObject({ blank: true, kind: 'uniform', dominantColor: '#0000ff', meanRgb: [0, 0, 255], maxDeviation: 0, transparentPixels: 2, partialPixels: 1, opaquePixels: 1, visiblePixels: 2, totalPixels: 4, transparentRatio: 0.5 })
    await expect(page.getByTestId('blank-file-count')).toContainText('5')

    // Tolerance boundary is reproducible: same near.png is content at tolerance 4, blank at tolerance 5.
    await page.getByTestId('blank-clear-files').click()
    await page.evaluate(() => window.memejpgBlankDetect!.v1.configure({ tolerance: 4 }))
    await page.getByTestId('blank-file-input').setInputFiles({ name: 'near.png', mimeType: 'image/png', buffer: near })
    const boundaryStart = await page.evaluate(() => window.memejpgBlankDetect!.v1.process())
    expect(boundaryStart.ok).toBe(true)
    if (!boundaryStart.ok) return
    const boundaryJob = await waitForJob(page, 'memejpgBlankDetect', boundaryStart.value.jobId)
    expect(boundaryJob?.results?.[0]).toMatchObject({ name: 'near.png', blank: false, kind: 'content', tolerance: 4, maxDeviation: 5 })
    await expect(page.getByTestId('blank-summary')).toContainText('0 blank · 1 content · 0 failed')

    // Corrupt file yields a failure row and JSON report failure without deleting or altering selected sources.
    await page.getByTestId('blank-clear-files').click()
    await page.evaluate(() => window.memejpgBlankDetect!.v1.configure({ tolerance: 8 }))
    await page.getByTestId('blank-file-input').setInputFiles([
      { name: 'ok.png', mimeType: 'image/png', buffer: solid },
      { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') },
    ])
    await page.getByTestId('blank-process').click()
    await expect(page.getByTestId('blank-summary')).toContainText('1 blank · 0 content · 1 failed')
    await expect(page.getByTestId('blank-error')).toBeVisible()
    expect(await page.evaluate(() => window.memejpgBlankDetect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BLANK-1002' } } })
    await expect(page.getByTestId('blank-file-count')).toContainText('2')
    const failReportOut = await downloadBytes(page, 'blank-download-report', /^blank-report\.json$/)
    const failReport = JSON.parse(failReportOut.bytes.toString('utf8')) as { summary: Record<string, number>; files: Array<{ file: string }>; failures: Array<Record<string, unknown>> }
    expect(failReport.summary).toEqual({ processed: 1, blank: 1, content: 0, failed: 1 })
    expect(failReport.files.map((entry) => entry.file)).toEqual(['ok.png'])
    expect(failReport.failures[0]).toMatchObject({ file: 'broken.png', code: 'BLANK-1002' })
  })

  test('B12 tools reject oversized files and honour cancellation', async ({ page }) => {
    test.setTimeout(180_000)
    const oversized = Buffer.alloc(64 * 1024 * 1024 + 1, 0)
    const oversizedPng = join(tmpdir(), `b12-oversized-${process.pid}.png`)
    writeFileSync(oversizedPng, oversized)
    try {
      await page.goto('/tools/color-correct?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgColorCorrect')
      await page.getByTestId('correct-file-input').setInputFiles(oversizedPng)
      await page.evaluate(() => window.memejpgColorCorrect!.v1.configure({ reference: '#c89664' }))
      const bigCorrect = await page.evaluate(() => window.memejpgColorCorrect!.v1.process())
      expect(bigCorrect.ok).toBe(true)
      if (!bigCorrect.ok) return
      await waitForJob(page, 'memejpgColorCorrect', bigCorrect.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgColorCorrect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CORRECT-1004' } } })
      await page.getByTestId('correct-clear-files').click()
      await page.getByTestId('correct-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelCorrect = await page.evaluate(async () => {
        const api = window.memejpgColorCorrect!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelCorrect).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelCorrect.started.ok) return
      await waitForJob(page, 'memejpgColorCorrect', cancelCorrect.started.value.jobId, 'cancelled')

      await page.goto('/tools/pwa-icons?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgPwaIcons')
      await page.getByTestId('pwa-file-input').setInputFiles(oversizedPng)
      const bigPwa = await page.evaluate(() => window.memejpgPwaIcons!.v1.process())
      expect(bigPwa.ok).toBe(true)
      if (!bigPwa.ok) return
      await waitForJob(page, 'memejpgPwaIcons', bigPwa.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgPwaIcons!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'PWA-1004' } } })
      await page.getByTestId('pwa-clear-files').click()
      await page.getByTestId('pwa-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelPwa = await page.evaluate(async () => {
        const api = window.memejpgPwaIcons!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelPwa).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelPwa.started.ok) return
      await waitForJob(page, 'memejpgPwaIcons', cancelPwa.started.value.jobId, 'cancelled')

      await page.goto('/tools/blank-detect?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgBlankDetect')
      await page.getByTestId('blank-file-input').setInputFiles(oversizedPng)
      const bigBlank = await page.evaluate(() => window.memejpgBlankDetect!.v1.process())
      expect(bigBlank.ok).toBe(true)
      if (!bigBlank.ok) return
      await waitForJob(page, 'memejpgBlankDetect', bigBlank.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgBlankDetect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BLANK-1004' } } })
      await page.getByTestId('blank-clear-files').click()
      await page.getByTestId('blank-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelBlank = await page.evaluate(async () => {
        const api = window.memejpgBlankDetect!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelBlank).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelBlank.started.ok) return
      await waitForJob(page, 'memejpgBlankDetect', cancelBlank.started.value.jobId, 'cancelled')
    } finally {
      unlinkSync(oversizedPng)
    }
  })

  test('B12 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['color-correct', 'Reference Color Correction', 'memejpgColorCorrect', 'correct', 'CORRECT'],
      ['pwa-icons', 'PWA Icon Pack & Manifest', 'memejpgPwaIcons', 'pwa', 'PWA'],
      ['blank-detect', 'Blank / Solid Image Detector', 'memejpgBlankDetect', 'blank', 'BLANK'],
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
    for (const title of ['Reference Color Correction', 'PWA Icon Pack & Manifest', 'Blank / Solid Image Detector']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['color-correct', 'pwa-icons', 'blank-detect']) {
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

  test('B12 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['color-correct', 'memejpgColorCorrect'],
      ['pwa-icons', 'memejpgPwaIcons'],
      ['blank-detect', 'memejpgBlankDetect'],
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
    await page.goto('/tools/color-correct?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('参考色卡白平衡/色彩校正')
    await page.goto('/tools/pwa-icons?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('PWA 多尺寸图标包与 manifest')
    await page.goto('/tools/blank-detect?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('批量纯色/空白图片检测')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
