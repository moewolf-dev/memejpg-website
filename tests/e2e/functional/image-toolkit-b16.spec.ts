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

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

test.describe('B16 image toolkit', () => {
  test('rotate-expand rotates arbitrary angles with exact ±45 geometry, right angles, transparent background and semi-transparent alpha', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/tools/rotate-expand?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgRotateExpand')
    await expect(page.locator('.toolkit-head h1')).toContainText('Rotate & Expand')
    await expect(page.locator('.toolkit-head p')).toContainText(/any finite angle/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not flip or crop/i)
    expect(await page.evaluate(() => window.memejpgRotateExpand!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'rotate-expand',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        background: 'transparent',
        interpolation: 'nearest-neighbor',
        clockwisePositive: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgRotateExpand!.v1.configure({ angle: 'bad' }))).toMatchObject({
      ok: true,
      value: { config: { angle: 0 }, warnings: [expect.objectContaining({ field: 'angle' })] },
    })
    await page.evaluate(() => window.memejpgRotateExpand!.v1.configure({ angle: 0 }))

    // 3x1 horizontal strip: white/pale fixtures do not touch it, so arbitrary-angle geometry is exact.
    const strip = await canvasPngPixels(page, 3, 1, [
      [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 128],
    ])
    await page.getByTestId('rotate-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: strip })
    await setControl(page, 'rotate-angle', '45')
    await page.getByTestId('rotate-process').click()
    await expect(page.getByTestId('rotate-result')).toContainText('photo-rotated.png')
    await expect(page.getByTestId('rotate-result')).toContainText('3 × 3')
    await expect(page.getByTestId('rotate-summary')).toContainText('45° · 3×3 px')
    await expect(page.getByTestId('rotate-preview')).toBeVisible()
    const plusBytes = (await downloadBytes(page, 'rotate-download', /^photo-rotated\.png$/)).bytes
    expect(plusBytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(plusBytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(plusBytes.includes(Buffer.from('eXIf'))).toBe(false)
    const plus = pngPixels(plusBytes)
    expect([plus.width, plus.height]).toEqual([3, 3])
    expect(pixelAt(plus, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixelAt(plus, 1, 1)).toEqual([0, 255, 0, 255])
    expect(pixelAt(plus, 2, 2)).toEqual([0, 0, 255, 128])
    for (const [x, y] of [[1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2]]) {
      expect(pixelAt(plus, x, y)).toEqual([0, 0, 0, 0])
    }

    // -45° API job: metadata plus the opposite diagonal; semi-transparent blue stays exact.
    await page.evaluate(() => window.memejpgRotateExpand!.v1.configure({ angle: -45 }))
    const minusStart = await page.evaluate(() => window.memejpgRotateExpand!.v1.process())
    expect(minusStart.ok).toBe(true)
    if (!minusStart.ok) return
    const minusJob = await waitForJob(page, 'memejpgRotateExpand', minusStart.value.jobId)
    expect(minusJob?.results?.[0]).toMatchObject({
      name: 'photo-rotated.png', width: 3, height: 3, sourceWidth: 3, sourceHeight: 1,
      angle: -45, background: 'transparent', interpolation: 'nearest-neighbor', mappedPixels: 3, backgroundPixels: 6,
    })
    const minus = pngPixels((await downloadBytes(page, 'rotate-download', /^photo-rotated\.png$/)).bytes)
    expect([minus.width, minus.height]).toEqual([3, 3])
    expect(pixelAt(minus, 2, 0)).toEqual([0, 0, 255, 128])
    expect(pixelAt(minus, 1, 1)).toEqual([0, 255, 0, 255])
    expect(pixelAt(minus, 0, 2)).toEqual([255, 0, 0, 255])
    for (const [x, y] of [[0, 0], [1, 0], [2, 1], [1, 2], [2, 2], [0, 1]]) {
      expect(pixelAt(minus, x, y)).toEqual([0, 0, 0, 0])
    }

    // 90° is an exact dimension swap/copy with no trig rounding.
    await page.evaluate(() => window.memejpgRotateExpand!.v1.configure({ angle: 90 }))
    const cwStart = await page.evaluate(() => window.memejpgRotateExpand!.v1.process())
    expect(cwStart.ok).toBe(true)
    if (!cwStart.ok) return
    await waitForJob(page, 'memejpgRotateExpand', cwStart.value.jobId)
    const cw = pngPixels((await downloadBytes(page, 'rotate-download', /^photo-rotated\.png$/)).bytes)
    expect([cw.width, cw.height]).toEqual([1, 3])
    expect(pixelAt(cw, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixelAt(cw, 0, 1)).toEqual([0, 255, 0, 255])
    expect(pixelAt(cw, 0, 2)).toEqual([0, 0, 255, 128])

    // 0° round-trips the exact RGBA strip.
    await page.evaluate(() => window.memejpgRotateExpand!.v1.configure({ angle: 0 }))
    const zeroStart = await page.evaluate(() => window.memejpgRotateExpand!.v1.process())
    expect(zeroStart.ok).toBe(true)
    if (!zeroStart.ok) return
    await waitForJob(page, 'memejpgRotateExpand', zeroStart.value.jobId)
    const zero = pngPixels((await downloadBytes(page, 'rotate-download', /^photo-rotated\.png$/)).bytes)
    expect([zero.width, zero.height]).toEqual([3, 1])
    expect(pixelAt(zero, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixelAt(zero, 1, 0)).toEqual([0, 255, 0, 255])
    expect(pixelAt(zero, 2, 0)).toEqual([0, 0, 255, 128])

    // Decode failure surfaces stable ROTATE-1002.
    await page.getByTestId('rotate-clear-files').click()
    await page.getByTestId('rotate-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgRotateExpand!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgRotateExpand', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgRotateExpand!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'ROTATE-1002' } } })
    await expect(page.getByTestId('rotate-error')).toBeVisible()
  })

  test('B16 rotate-expand rejects oversized files, enforces output budget and honours cancellation', async ({ page }, testInfo) => {
    test.setTimeout(210_000)
    const oversizedPng = testInfo.outputPath('b16-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.goto('/tools/rotate-expand?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgRotateExpand')
      await page.getByTestId('rotate-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgRotateExpand!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, 'memejpgRotateExpand', bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgRotateExpand!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'ROTATE-1004' } } })
      await expect(page.getByTestId('rotate-error')).toBeVisible()

      await page.getByTestId('rotate-clear-files').click()
      await page.getByTestId('rotate-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelStart = await page.evaluate(async () => {
        const api = window.memejpgRotateExpand!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelStart).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelStart.started.ok) return
      await waitForJob(page, 'memejpgRotateExpand', cancelStart.started.value.jobId, 'cancelled')
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('B16 tool page exposes versioned API, canonical/JSON-LD, sitemap hreflang, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    const slug = 'rotate-expand'
    const title = 'Rotate & Expand'
    const namespace = 'memejpgRotateExpand'
    const prefix = 'rotate'
    const codePrefix = 'ROTATE'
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

  test('B16 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/rotate-expand?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgRotateExpand')
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/rotate-expand?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('任意角旋转扩画布')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/rotate-expand?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
