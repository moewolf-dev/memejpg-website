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
const ALPHA_SEMANTICS = 'alpha median over all 9 clamped samples; RGB median only over alpha>0; output alpha=0 RGB cleared to 0'

test.describe('B18 image toolkit', () => {
  test('median-denoise removes isolated bright/dark spots, preserves edges and transparent PNG alpha semantics', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/tools/median-denoise?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgMedianDenoise')
    await expect(page.locator('.toolkit-head h1')).toContainText('Median Denoise')
    await expect(page.locator('.toolkit-head p')).toContainText(/salt-and-pepper/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not blur or sharpen/i)
    expect(await page.evaluate(() => window.memejpgMedianDenoise!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'median-denoise',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 2_000_000, maxEdge: 4096 },
        mode: '3x3',
        radius: 1,
        edge: 'clamp-replicate',
        alphaSemantics: ALPHA_SEMANTICS,
        maxOperations: 18_000_000,
      },
    })
    expect(await page.evaluate(() => window.memejpgMedianDenoise!.v1.configure('bad'))).toMatchObject({
      ok: false,
      error: { code: 'MEDIAN-1001' },
    })
    expect(await page.evaluate(() => window.memejpgMedianDenoise!.v1.configure({}))).toMatchObject({
      ok: true,
      value: { config: {}, warnings: [] },
    })

    const base = [100, 110, 120, 255]
    const pixels = Array.from({ length: 25 }, () => [...base])
    pixels[1 * 5 + 1] = [250, 240, 230, 255]
    pixels[3 * 5 + 3] = [10, 20, 30, 255]
    await page.getByTestId('median-file-input').setInputFiles({
      name: 'photo.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 5, 5, pixels),
    })
    await page.getByTestId('median-process').click()
    await expect(page.getByTestId('median-result')).toContainText('photo-denoised.png')
    await expect(page.getByTestId('median-result')).toContainText('5 × 5')
    await expect(page.getByTestId('median-summary')).toContainText('3×3 · 2 px')
    await expect(page.getByTestId('median-preview')).toBeVisible()
    const denoisedBytes = (await downloadBytes(page, 'median-download', /^photo-denoised\.png$/)).bytes
    expect(denoisedBytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(denoisedBytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(denoisedBytes.includes(Buffer.from('eXIf'))).toBe(false)
    const denoised = pngPixels(denoisedBytes)
    expect([denoised.width, denoised.height]).toEqual([5, 5])
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) expect(pixelAt(denoised, x, y)).toEqual(base)
    }

    // Flat edge is retained exactly by the median (no blur).
    await page.getByTestId('median-clear-files').click()
    const edgePixels = Array.from({ length: 12 }, (_, i) => (i % 4 < 2 ? [0, 0, 0, 255] : [255, 255, 255, 255]))
    await page.getByTestId('median-file-input').setInputFiles({
      name: 'edge.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 4, 3, edgePixels),
    })
    await page.getByTestId('median-process').click()
    await expect(page.getByTestId('median-summary')).toContainText('3×3 · 0 px')
    const edge = pngPixels((await downloadBytes(page, 'median-download', /^edge-denoised\.png$/)).bytes)
    for (let y = 0; y < 3; y += 1) {
      expect(pixelAt(edge, 0, y)).toEqual([0, 0, 0, 255])
      expect(pixelAt(edge, 1, y)).toEqual([0, 0, 0, 255])
      expect(pixelAt(edge, 2, y)).toEqual([255, 255, 255, 255])
      expect(pixelAt(edge, 3, y)).toEqual([255, 255, 255, 255])
    }

    // Semi-transparent premultiplication-friendly pixels survive in a real transparent PNG.
    await page.getByTestId('median-clear-files').click()
    const semi = await canvasPngPixels(page, 3, 3, Array.from({ length: 9 }, () => [160, 170, 180, 51]))
    await page.getByTestId('median-file-input').setInputFiles({ name: 'semi.png', mimeType: 'image/png', buffer: semi })
    await page.getByTestId('median-process').click()
    const semiBytes = (await downloadBytes(page, 'median-download', /^semi-denoised\.png$/)).bytes
    expect(semiBytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    const semiOut = pngPixels(semiBytes)
    expect([semiOut.width, semiOut.height]).toEqual([3, 3])
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) expect(pixelAt(semiOut, x, y)).toEqual([160, 170, 180, 51])
    }

    // Fully transparent hidden-RGB input stays transparent black and never leaks red.
    await page.getByTestId('median-clear-files').click()
    const clear = await canvasPngPixels(page, 2, 2, [[255, 0, 0, 0], [255, 0, 0, 0], [255, 0, 0, 0], [255, 0, 0, 0]])
    await page.getByTestId('median-file-input').setInputFiles({ name: 'clear.png', mimeType: 'image/png', buffer: clear })
    const clearStart = await page.evaluate(() => window.memejpgMedianDenoise!.v1.process())
    expect(clearStart.ok).toBe(true)
    if (!clearStart.ok) return
    await waitForJob(page, 'memejpgMedianDenoise', clearStart.value.jobId)
    const clearOut = pngPixels((await downloadBytes(page, 'median-download', /^clear-denoised\.png$/)).bytes)
    expect(pixelAt(clearOut, 0, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(clearOut, 1, 1)).toEqual([0, 0, 0, 0])

    // Corrupt input maps to stable MEDIAN-1002.
    await page.getByTestId('median-clear-files').click()
    await page.getByTestId('median-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgMedianDenoise!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgMedianDenoise', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgMedianDenoise!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MEDIAN-1002' } } })
    await expect(page.getByTestId('median-error')).toBeVisible()
  })

  test('B18 median-denoise enforces file/dimension/cost limits and honours cancellation', async ({ page }, testInfo) => {
    test.setTimeout(210_000)
    const oversizedPng = testInfo.outputPath('b18-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.goto('/tools/median-denoise?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgMedianDenoise')
      await page.getByTestId('median-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgMedianDenoise!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, 'memejpgMedianDenoise', bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgMedianDenoise!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MEDIAN-1004' } } })
      await expect(page.getByTestId('median-error')).toBeVisible()

      await page.getByTestId('median-clear-files').click()
      await page.getByTestId('median-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await canvasPng(page, 4097, 1, '#ff0000') })
      const wideStart = await page.evaluate(() => window.memejpgMedianDenoise!.v1.process())
      expect(wideStart.ok).toBe(true)
      if (!wideStart.ok) return
      await waitForJob(page, 'memejpgMedianDenoise', wideStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgMedianDenoise!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MEDIAN-1004' } } })

      await page.getByTestId('median-clear-files').click()
      await page.getByTestId('median-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelStart = await page.evaluate(async () => {
        const api = window.memejpgMedianDenoise!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelStart).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelStart.started.ok) return
      await waitForJob(page, 'memejpgMedianDenoise', cancelStart.started.value.jobId, 'cancelled')
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('B18 tool page exposes versioned API, canonical/JSON-LD, sitemap hreflang, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    const slug = 'median-denoise'
    const title = 'Median Denoise'
    const namespace = 'memejpgMedianDenoise'
    const prefix = 'median'
    const codePrefix = 'MEDIAN'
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

  test('B18 tool renders translated UI in all eight locales and fits a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/median-denoise?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgMedianDenoise')
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/median-denoise?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('中值降噪')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/median-denoise?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
