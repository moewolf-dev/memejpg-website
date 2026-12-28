import { closeSync, existsSync, ftruncateSync, openSync, readFileSync, unlinkSync } from 'node:fs'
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
const HISTEQ_SEMANTICS = 'gray=round(Rec709); alpha=0 excluded; CDF LUT low bin->0, scale 255/(N-hist[low]); single/empty unchanged; alpha kept, alpha=0 RGB=0'

test.describe('B20 image toolkit', () => {
  test('histogram-equalize remaps non-uniform Rec.709 luma CDF to exact gray PNG pixels, preserves alpha and handles single/all-transparent images', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/tools/histogram-equalize?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgHistogramEqualize')
    await expect(page.locator('.toolkit-head h1')).toContainText('Global Histogram Equalization')
    await expect(page.locator('.toolkit-head p')).toContainText(/rounded Rec\.709 luma CDF/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/alpha kept/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/transparent excluded\/cleared/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not threshold\/CLAHE/i)
    expect(await page.evaluate(() => window.memejpgHistogramEqualize!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'histogram-equalize',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        grayscale: 'rounded-rec709-luma',
        semantics: HISTEQ_SEMANTICS,
        maxOperations: 33_554_432,
      },
    })
    expect(await page.evaluate(() => window.memejpgHistogramEqualize!.v1.configure('bad'))).toMatchObject({
      ok: false,
      error: { code: 'HISTEQ-1001' },
    })
    expect(await page.evaluate(() => window.memejpgHistogramEqualize!.v1.configure({}))).toMatchObject({
      ok: true,
      value: { config: {}, warnings: [] },
    })

    // Visible lumas: 10,40,90,182(green),200,255(semi alpha 51), N=6, low=10(hist=1),
    // scale=255/(6-1)=51 => LUT 10->0, 40->51, 90->102, 182->153, 200->204, 255->255.
    // Two transparent pixels (hidden RGB) are excluded from histogram and cleared.
    const basePixels = [
      [10, 10, 10, 255], [40, 40, 40, 255], [0, 255, 0, 255], [255, 255, 255, 51],
      [90, 90, 90, 255], [200, 200, 200, 255], [200, 0, 0, 0], [0, 200, 0, 0],
    ]
    const basePng = await canvasPngPixels(page, 4, 2, basePixels)
    const fixture = pngPixels(basePng)
    expect(pixelAt(fixture, 2, 0)).toEqual([0, 255, 0, 255])
    expect(pixelAt(fixture, 3, 0)).toEqual([255, 255, 255, 51])

    await page.getByTestId('histeq-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: basePng })
    await page.getByTestId('histeq-process').click()
    await expect(page.getByTestId('histeq-result')).toContainText('photo-equalized.png')
    await expect(page.getByTestId('histeq-result')).toContainText('4 × 2')
    await expect(page.getByTestId('histeq-summary')).toContainText('4×2 px')
    await expect(page.getByTestId('histeq-preview')).toBeVisible()

    const bytes = (await downloadBytes(page, 'histeq-download', /^photo-equalized\.png$/)).bytes
    expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const out = pngPixels(bytes)
    expect([out.width, out.height]).toEqual([4, 2])
    expect(pixelAt(out, 0, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(out, 1, 0)).toEqual([51, 51, 51, 255])
    expect(pixelAt(out, 2, 0)).toEqual([153, 153, 153, 255])
    expect(pixelAt(out, 3, 0)).toEqual([255, 255, 255, 51])
    expect(pixelAt(out, 0, 1)).toEqual([102, 102, 102, 255])
    expect(pixelAt(out, 1, 1)).toEqual([204, 204, 204, 255])
    expect(pixelAt(out, 2, 1)).toEqual([0, 0, 0, 0])
    expect(pixelAt(out, 3, 1)).toEqual([0, 0, 0, 0])

    // Single luminance (gray 54 and pure red luma 54): unchanged gray 54, no division.
    await page.getByTestId('histeq-clear-files').click()
    const singlePng = await canvasPngPixels(page, 3, 1, [
      [54, 54, 54, 255], [255, 0, 0, 255], [200, 0, 0, 0],
    ])
    await page.getByTestId('histeq-file-input').setInputFiles({ name: 'single.png', mimeType: 'image/png', buffer: singlePng })
    await page.getByTestId('histeq-process').click()
    await expect(page.getByTestId('histeq-result')).toContainText('single-equalized.png')
    const single = pngPixels((await downloadBytes(page, 'histeq-download', /^single-equalized\.png$/)).bytes)
    expect([single.width, single.height]).toEqual([3, 1])
    expect(pixelAt(single, 0, 0)).toEqual([54, 54, 54, 255])
    expect(pixelAt(single, 1, 0)).toEqual([54, 54, 54, 255])
    expect(pixelAt(single, 2, 0)).toEqual([0, 0, 0, 0])

    // All-transparent image: stays transparent black without division.
    await page.getByTestId('histeq-clear-files').click()
    const clearPng = await canvasPngPixels(page, 2, 1, [[255, 0, 0, 0], [0, 255, 0, 0]])
    await page.getByTestId('histeq-file-input').setInputFiles({ name: 'clear.png', mimeType: 'image/png', buffer: clearPng })
    await page.getByTestId('histeq-process').click()
    await expect(page.getByTestId('histeq-result')).toContainText('clear-equalized.png')
    const clear = pngPixels((await downloadBytes(page, 'histeq-download', /^clear-equalized\.png$/)).bytes)
    expect([clear.width, clear.height]).toEqual([2, 1])
    expect(pixelAt(clear, 0, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(clear, 1, 0)).toEqual([0, 0, 0, 0])
  })

  test('B20 histogram-equalize rejects oversized files/dimensions and corrupt input, and honours cancellation', async ({ page }, testInfo) => {
    test.setTimeout(210_000)
    const oversizedPng = testInfo.outputPath('b20-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.goto('/tools/histogram-equalize?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgHistogramEqualize')
      await page.getByTestId('histeq-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgHistogramEqualize!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, 'memejpgHistogramEqualize', bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgHistogramEqualize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'HISTEQ-1004' } } })
      await expect(page.getByTestId('histeq-error')).toBeVisible()

      await page.getByTestId('histeq-clear-files').click()
      await page.getByTestId('histeq-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await canvasPng(page, 8193, 1, '#ff0000') })
      const wideStart = await page.evaluate(() => window.memejpgHistogramEqualize!.v1.process())
      expect(wideStart.ok).toBe(true)
      if (!wideStart.ok) return
      await waitForJob(page, 'memejpgHistogramEqualize', wideStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgHistogramEqualize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'HISTEQ-1004' } } })

      await page.getByTestId('histeq-clear-files').click()
      await page.getByTestId('histeq-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
      const badStart = await page.evaluate(() => window.memejpgHistogramEqualize!.v1.process())
      expect(badStart.ok).toBe(true)
      if (!badStart.ok) return
      await waitForJob(page, 'memejpgHistogramEqualize', badStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgHistogramEqualize!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'HISTEQ-1002' } } })
      await expect(page.getByTestId('histeq-error')).toBeVisible()

      await page.getByTestId('histeq-clear-files').click()
      await page.getByTestId('histeq-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelStart = await page.evaluate(async () => {
        const api = window.memejpgHistogramEqualize!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelStart).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelStart.started.ok) return
      await waitForJob(page, 'memejpgHistogramEqualize', cancelStart.started.value.jobId, 'cancelled')
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('B20 tool page exposes versioned API, canonical/JSON-LD, sitemap hreflang, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    const slug = 'histogram-equalize'
    const title = 'Global Histogram Equalization'
    const namespace = 'memejpgHistogramEqualize'
    const prefix = 'histeq'
    const codePrefix = 'HISTEQ'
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
      config: { ok: true, value: {} },
      schema: { ok: true, value: { version: '1.0' } },
      capabilities: { ok: true, value: { tool: 'histogram-equalize', grayscale: 'rounded-rec709-luma', maxOperations: 33_554_432 } },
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

  test('B20 tool renders translated UI in all eight locales and fits a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/histogram-equalize?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgHistogramEqualize')
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/histogram-equalize?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('全局直方图均衡')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/histogram-equalize?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
