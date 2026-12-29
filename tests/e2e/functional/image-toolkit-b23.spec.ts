import { closeSync, existsSync, ftruncateSync, openSync, readFileSync, unlinkSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

import type { Locator, Page } from '@playwright/test'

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


async function expectVisibleMdiGlyph(icon: Locator): Promise<void> {
  await expect(icon).toBeVisible()
  const glyph = await icon.evaluate(async (el) => {
    await document.fonts.ready
    const pseudo = getComputedStyle(el, '::before')
    const rect = el.getBoundingClientRect()
    return {
      className: el.getAttribute('class') ?? '',
      content: pseudo.content,
      fontFamily: pseudo.fontFamily,
      display: pseudo.display,
      width: rect.width,
      height: rect.height,
    }
  })
  expect(glyph.className).not.toContain('$')
  expect(glyph.content).not.toBe('none')
  expect(glyph.content).not.toBe('normal')
  expect(glyph.content.replace(/^["']|["']$/g, '').trim().length).toBeGreaterThan(0)
  expect(glyph.fontFamily).toContain('Material Design Icons')
  expect(glyph.display).not.toBe('none')
  expect(glyph.width).toBeGreaterThan(0)
  expect(glyph.height).toBeGreaterThan(0)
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

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const PALETTES: Record<number, number[]> = {
  2: [0, 255],
  4: [0, 85, 170, 255],
  8: [0, 36, 73, 109, 146, 182, 219, 255],
}
const SEMANTICS =
  'Rec709 round; grays 2/4/8; Bayer4 top-left (M+.5)/16-.5*255/(L-1); FS L->R T->B 7/3/5/1/16 two-row; alpha kept; a0 RGB0 no-prop'

function quantize(value: number, levels: number): number {
  const palette = PALETTES[levels]
  let best = palette[0]
  for (const candidate of palette) if (Math.abs(value - candidate) < Math.abs(value - best)) best = candidate
  return best
}
function expectedPixels(width: number, height: number, pixels: number[][], mode: 'bayer' | 'floyd-steinberg', levels: number): number[][] {
  const out = new Uint8ClampedArray(width * height * 4)
  const luma = (at: number) => Math.round(0.2126 * pixels[at][0] + 0.7152 * pixels[at][1] + 0.0722 * pixels[at][2])
  if (mode === 'bayer') {
    const spread = 255 / (levels - 1)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = y * width + x
        const alpha = pixels[i][3]
        if (alpha === 0) continue
        const offset = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5
        const v = quantize(luma(i) + offset * spread, levels)
        out.set([v, v, v, alpha], i * 4)
      }
    }
  } else {
    let curr = new Array(width).fill(0)
    let next = new Array(width).fill(0)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = y * width + x
        const alpha = pixels[i][3]
        if (alpha === 0) continue
        const adjusted = luma(i) + curr[x]
        const v = quantize(adjusted, levels)
        const error = adjusted - v
        out.set([v, v, v, alpha], i * 4)
        if (x + 1 < width && pixels[i + 1][3] > 0) curr[x + 1] += (error * 7) / 16
        if (y + 1 < height) {
          if (x > 0 && pixels[i + width - 1][3] > 0) next[x - 1] += (error * 3) / 16
          if (pixels[i + width][3] > 0) next[x] += (error * 5) / 16
          if (x + 1 < width && pixels[i + width + 1][3] > 0) next[x + 1] += error / 16
        }
      }
      ;[curr, next] = [next, curr]
      next.fill(0)
    }
  }
  const result: number[][] = []
  for (let i = 0; i < width * height; i += 1) result.push(Array.from(out.subarray(i * 4, i * 4 + 4)))
  return result
}

test.describe('B23 image toolkit', () => {
  test('dither applies unified 2/4/8 grayscale palettes with exact Bayer matrix, Floyd-Steinberg neighbour diffusion, determinism, differences and transparent PNG pixels', async ({ page }) => {
    test.setTimeout(210_000)
    await page.goto('/tools/dither?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgDither')
    await expect(page.locator('.toolkit-head h1')).toContainText('Dither (Bayer / Floyd–Steinberg)')
    await expect(page.locator('.toolkit-head p')).toContainText(/Bayer/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/Floyd–Steinberg/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/2\/4\/8/)
    await expect(page.getByTestId('dither-mode')).toHaveValue('floyd-steinberg')
    await expect(page.getByTestId('dither-levels')).toHaveValue('2')
    await expect(page.getByTestId('dither-levels').locator('option')).toHaveCount(3)

    const fixture = Array.from({ length: 16 }, () => [128, 128, 128, 255])
    const fixturePng = await canvasPngPixels(page, 4, 4, fixture)
    await page.getByTestId('dither-file-input').setInputFiles({ name: 'gray.png', mimeType: 'image/png', buffer: fixturePng })

    // Bayer 4 levels exact fixed 4x4 pattern from top-left origin.
    await page.getByTestId('dither-mode').selectOption('bayer')
    await page.getByTestId('dither-levels').selectOption('4')
    await page.getByTestId('dither-process').click()
    await expect(page.getByTestId('dither-result')).toContainText('gray-dithered.png')
    await expect(page.getByTestId('dither-result')).toContainText('4 × 4')
    await expect(page.getByTestId('dither-summary')).toContainText('4×4 px')
    await expect(page.getByTestId('dither-preview')).toBeVisible()
    const bayerBytes = (await downloadBytes(page, 'dither-download', /^gray-dithered\.png$/)).bytes
    expect(bayerBytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(bayerBytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(bayerBytes.includes(Buffer.from('eXIf'))).toBe(false)
    const bayer = pngPixels(bayerBytes)
    expect([bayer.width, bayer.height]).toEqual([4, 4])
    const bayerExpected = expectedPixels(4, 4, fixture, 'bayer', 4)
    for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) expect(pixelAt(bayer, x, y)).toEqual(bayerExpected[y * 4 + x])
    expect(pixelAt(bayer, 0, 0)).toEqual([85, 85, 85, 255])
    expect(pixelAt(bayer, 1, 0)).toEqual([170, 170, 170, 255])
    for (const pixel of bayerExpected) {
      expect(PALETTES[4]).toContain(pixel[0])
      expect(pixel[0]).toBe(pixel[1])
      expect(pixel[1]).toBe(pixel[2])
      expect(pixel[3]).toBe(255)
    }

    // Same input/config again is deterministic; Bayer 2 vs Floyd-Steinberg 2 are different.
    await page.getByTestId('dither-process').click()
    await expect(page.getByTestId('dither-result')).toContainText('gray-dithered.png')
    const repeat = pngPixels((await downloadBytes(page, 'dither-download', /^gray-dithered\.png$/)).bytes)
    expect(Array.from(repeat.data)).toEqual(Array.from(bayer.data))

    await page.getByTestId('dither-levels').selectOption('2')
    await page.getByTestId('dither-process').click()
    await expect(page.getByTestId('dither-result')).toContainText('gray-dithered.png')
    const bayer2 = pngPixels((await downloadBytes(page, 'dither-download', /^gray-dithered\.png$/)).bytes)
    const bayer2Expected = expectedPixels(4, 4, fixture, 'bayer', 2)
    for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) expect(pixelAt(bayer2, x, y)).toEqual(bayer2Expected[y * 4 + x])
    expect(pixelAt(bayer2, 0, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(bayer2, 1, 0)).toEqual([255, 255, 255, 255])

    await page.getByTestId('dither-mode').selectOption('floyd-steinberg')
    await page.getByTestId('dither-process').click()
    await expect(page.getByTestId('dither-result')).toContainText('gray-dithered.png')
    const fs2 = pngPixels((await downloadBytes(page, 'dither-download', /^gray-dithered\.png$/)).bytes)
    const fs2Expected = expectedPixels(4, 4, fixture, 'floyd-steinberg', 2)
    for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) expect(pixelAt(fs2, x, y)).toEqual(fs2Expected[y * 4 + x])
    expect(pixelAt(fs2, 0, 0)).toEqual([255, 255, 255, 255])
    expect(Array.from(fs2.data)).not.toEqual(Array.from(bayer2.data))

    // Levels 8 palette is unified rounded grays.
    await page.getByTestId('dither-levels').selectOption('8')
    await page.getByTestId('dither-process').click()
    await expect(page.getByTestId('dither-result')).toContainText('gray-dithered.png')
    const fs8 = pngPixels((await downloadBytes(page, 'dither-download', /^gray-dithered\.png$/)).bytes)
    const fs8Expected = expectedPixels(4, 4, fixture, 'floyd-steinberg', 8)
    for (let i = 0; i < 16; i += 1) {
      const pixel = fs8Expected[i]
      expect(PALETTES[8]).toContain(pixel[0])
      expect(pixelAt(fs8, i % 4, Math.floor(i / 4))).toEqual(pixel)
    }

    // Alpha semantics + hidden RGB: alpha=0 zeroes RGB and blocks FS error; semi-transparent keeps alpha.
    // Canvas-backed PNG encode/decode premultiplies and unpremultiplies alpha, so low-alpha RGB
    // non-endpoints are not guaranteed to round-trip identically across engines. Use stable 0/255
    // endpoints for alpha=1/128 (both opacity extremes), plus alpha=128 gray 80 far from the 127.5
    // threshold, so the oracle describes the decoded fixture rather than a lost raw low-alpha value.
    await page.getByTestId('dither-clear-files').click()
    await page.getByTestId('dither-levels').selectOption('2')
    const alphaPixels = [
      [127, 127, 127, 255], [80, 80, 80, 128], [255, 0, 0, 0], [0, 0, 0, 1],
      [127, 127, 127, 255], [0, 0, 0, 128], [0, 0, 255, 0], [255, 255, 255, 1],
    ]
    await page.getByTestId('dither-file-input').setInputFiles({ name: 'alpha.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 4, 2, alphaPixels) })
    await page.getByTestId('dither-process').click()
    await expect(page.getByTestId('dither-result')).toContainText('alpha-dithered.png')
    const alphaOut = pngPixels((await downloadBytes(page, 'dither-download', /^alpha-dithered\.png$/)).bytes)
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 4; x += 1) expect(pixelAt(alphaOut, x, y)).toEqual(expectedPixels(4, 2, alphaPixels, 'floyd-steinberg', 2)[y * 4 + x])
    }
    // Transparent barrier: hidden RGB is cleared and error from the left block never reaches x=3.
    expect(pixelAt(alphaOut, 2, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(alphaOut, 2, 1)).toEqual([0, 0, 0, 0])
    // Neighbour diffusion into semi-transparent pixels: x=1,y=0 gets 127*7/16 error from the opaque
    // neighbour (80 + 55.5625 = 135.5625 -> 255), while x=1,y=1 stays black after the propagated error.
    expect(pixelAt(alphaOut, 1, 0)).toEqual([255, 255, 255, 128])
    expect(pixelAt(alphaOut, 1, 1)).toEqual([0, 0, 0, 128])
    // Alpha=1 keeps both opacity extremes and the barrier leaves the right block unchanged.
    expect(pixelAt(alphaOut, 3, 0)).toEqual([0, 0, 0, 1])
    expect(pixelAt(alphaOut, 3, 1)).toEqual([255, 255, 255, 1])
  })


  test('B23 VIcon shim resolves $clear alias with clickable semantics on the /docs clearable search', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    const search = page.getByTestId('docs-search')
    await expect(search).toBeVisible()
    const allGuides = page.locator('[data-testid^="docs-guide-"]')
    await expect(allGuides.first()).toBeVisible()
    const fullGuideCount = await allGuides.count()
    expect(fullGuideCount).toBeGreaterThan(3)
    const input = search.locator('input')
    await input.fill('exif')
    await expect(page.getByTestId('docs-guide-exif-cleaner')).toBeVisible()
    await expect.poll(() => allGuides.count()).toBeLessThan(fullGuideCount)
    const clear = search.locator('.v-field__clearable .v-icon')
    await expect(clear).toBeVisible()
    await expect(clear).toHaveClass(/mdi-close-circle/)
    await expect(clear).not.toHaveClass(/\$clear/)
    await expect(clear).toHaveClass(/v-icon--clickable/)
    await expect(clear).toHaveAttribute('role', 'button')
    await expect(clear).toHaveAttribute('aria-hidden', 'false')
    await expect(clear).toHaveAttribute('aria-label', /clear/i)
    expect(['-1', '0']).toContain(await clear.getAttribute('tabindex'))
    await expectVisibleMdiGlyph(clear)
    await clear.click()
    await expect(input).toHaveValue('')
    await expect(search.locator('.v-field__clearable')).toBeHidden()
    // VTextField clear writes modelValue=null through nextTick; empty query must restore every guide.
    await expect.poll(() => allGuides.count()).toBe(fullGuideCount)
    await expect(page.getByTestId('docs-guide-exif-cleaner')).toBeVisible()
    await expect(page.getByTestId('docs-guide-dither')).toBeVisible()
  })

  test('B23 VIcon shim resolves $dropdown alias to a visible operable glyph on the collage select', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/batch-image-collage?lang=en', { waitUntil: 'domcontentloaded' })
    const select = page.getByTestId('collage-layout-select')
    await expect(select).toBeVisible()
    const menuIcon = select.locator('.v-select__menu-icon')
    await expect(menuIcon).toBeVisible()
    await expect(menuIcon).toHaveClass(/mdi-menu-down/)
    await expect(menuIcon).not.toHaveClass(/\$dropdown/)
    await expect(menuIcon).toHaveAttribute('aria-hidden', 'true')
    await expectVisibleMdiGlyph(menuIcon)
    await select.click()
    const options = page.getByRole('option')
    await expect(options.first()).toBeVisible()
    await expect(options).toHaveCount(30)
    await options.first().click()
    await expect(options).toHaveCount(0)
  })

  test('B23 dither rejects oversized files/dimensions/pixels and corrupt input, and honours cancellation', async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    const oversizedPng = testInfo.outputPath('b23-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.goto('/tools/dither?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgDither')
      await page.getByTestId('dither-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgDither!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, 'memejpgDither', bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgDither!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DITHER-1004' } } })
      await expect(page.getByTestId('dither-error')).toBeVisible()

      await page.getByTestId('dither-clear-files').click()
      await page.getByTestId('dither-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await canvasPng(page, 8193, 1, '#ff0000') })
      const wideStart = await page.evaluate(() => window.memejpgDither!.v1.process())
      expect(wideStart.ok).toBe(true)
      if (!wideStart.ok) return
      await waitForJob(page, 'memejpgDither', wideStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgDither!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DITHER-1004' } } })

      await page.getByTestId('dither-clear-files').click()
      await page.getByTestId('dither-file-input').setInputFiles({ name: 'many-pixels.png', mimeType: 'image/png', buffer: await canvasPng(page, 2048, 1954, '#808080') })
      const pixelsStart = await page.evaluate(() => window.memejpgDither!.v1.process())
      expect(pixelsStart.ok).toBe(true)
      if (!pixelsStart.ok) return
      await waitForJob(page, 'memejpgDither', pixelsStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgDither!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DITHER-1004' } } })

      await page.getByTestId('dither-clear-files').click()
      await page.getByTestId('dither-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
      const badStart = await page.evaluate(() => window.memejpgDither!.v1.process())
      expect(badStart.ok).toBe(true)
      if (!badStart.ok) return
      await waitForJob(page, 'memejpgDither', badStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgDither!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'DITHER-1002' } } })
      await expect(page.getByTestId('dither-error')).toBeVisible()

      await page.getByTestId('dither-clear-files').click()
      await page.getByTestId('dither-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelStart = await page.evaluate(async () => {
        const api = window.memejpgDither!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelStart).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelStart.started.ok) return
      await waitForJob(page, 'memejpgDither', cancelStart.started.value.jobId, 'cancelled')
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('B23 tool page exposes versioned API, canonical/JSON-LD, sitemap hreflang, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    const slug = 'dither'
    const title = 'Dither (Bayer / Floyd–Steinberg)'
    const namespace = 'memejpgDither'
    const prefix = 'dither'
    const codePrefix = 'DITHER'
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
      config: { ok: true, value: { mode: 'floyd-steinberg', levels: 2 } },
      schema: { ok: true, value: { version: '1.0' } },
      capabilities: {
        ok: true,
        value: {
          tool: 'dither',
          modes: ['bayer', 'floyd-steinberg'],
          levels: [2, 4, 8],
          palette: '2/4/8 grayscale',
          bayerMatrix: BAYER4,
          bayerOrigin: 'top-left',
          bayerOffset: '(M+.5)/16-.5',
          bayerSpread: '255/(levels-1)',
          floydWeights: [7, 3, 5, 1],
          floydDivisor: 16,
          floydScan: 'L->R top->bottom',
          floydBuffer: 'two rows',
          semantics: SEMANTICS,
          input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
          output: { formats: ['image/png'], maxPixels: 4_000_000, maxEdge: 8192 },
        },
      },
    })
    expect(
      await page.evaluate((name) => {
        const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown } }>)[name].v1
        return { ok: api.configure({ mode: 'bayer', levels: 8 }), bad: api.configure({ mode: 'atkinson', levels: 3 }) }
      }, namespace),
    ).toMatchObject({
      ok: { ok: true, value: { config: { mode: 'bayer', levels: 8 }, warnings: [] } },
      bad: {
        ok: true,
        value: {
          config: { mode: 'bayer', levels: 8 },
          warnings: [
            { field: 'mode', reason: 'expected-bayer-or-floyd-steinberg' },
            { field: 'levels', reason: 'expected-2-4-8' },
          ],
        },
      },
    })
    expect(await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace)).toMatchObject({
      ok: false,
      error: { code: `${codePrefix}-1006` },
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

  test('B23 tool renders translated UI in all eight locales and fits a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/dither?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgDither')
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      await expect(page.getByTestId('dither-mode')).toHaveValue('floyd-steinberg')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/dither?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('图片抖动降色（Bayer / Floyd–Steinberg）')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/dither?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
