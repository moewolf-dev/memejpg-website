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
const EMBOSS_SEMANTICS = 'luma=round(Rec709); +128 clamp; clamp edge; alpha-0 neighbor=center luma; alpha kept; alpha-0 RGB=0'

test.describe('B21 image toolkit', () => {
  test('emboss applies the fixed directional 3x3 grayscale kernel with neutral gray flat areas, paired edges, alpha preservation and exact PNG pixels', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/tools/emboss?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgEmboss')
    await expect(page.locator('.toolkit-head h1')).toContainText('Emboss Filter')
    await expect(page.locator('.toolkit-head p')).toContainText(/fixed 3×3 gray emboss/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/Rec\.709 luma/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/zero-sum \+128/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/transparent neighbors ignore hidden RGB/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/alpha kept, 0 cleared/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not USM\/edge\/normal/i)
    expect(await page.evaluate(() => window.memejpgEmboss!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'emboss',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 4_000_000, maxEdge: 8192 },
        grayscale: 'rounded-rec709-luma',
        kernel: [-2, -1, 0, -1, 0, 1, 0, 1, 2],
        offset: 128,
        edge: 'clamp+transparent-center-luma',
        semantics: EMBOSS_SEMANTICS,
        maxOperations: 36_000_000,
      },
    })
    expect(await page.evaluate(() => window.memejpgEmboss!.v1.configure('bad'))).toMatchObject({
      ok: false,
      error: { code: 'EMBOSS-1001' },
    })
    expect(await page.evaluate(() => window.memejpgEmboss!.v1.configure({}))).toMatchObject({
      ok: true,
      value: { config: {}, warnings: [] },
    })

    // 5x3: gray100 background, vertical gray150 line at x=2, semi-transparent (alpha 51)
    // pixel at (1,1), transparent hidden-red pixel at (4,2). Kernel pairs: bright 255 / dark 0.
    const mainPixels = [
      [100, 100, 100, 255], [100, 100, 100, 255], [150, 150, 150, 255], [100, 100, 100, 255], [100, 100, 100, 255],
      [100, 100, 100, 255], [100, 100, 100, 51], [150, 150, 150, 255], [100, 100, 100, 255], [100, 100, 100, 255],
      [100, 100, 100, 255], [100, 100, 100, 255], [150, 150, 150, 255], [100, 100, 100, 255], [255, 0, 0, 0],
    ]
    const mainPng = await canvasPngPixels(page, 5, 3, mainPixels)
    const mainFixture = pngPixels(mainPng)
    expect(pixelAt(mainFixture, 1, 1)).toEqual([100, 100, 100, 51])
    await page.getByTestId('emboss-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: mainPng })
    await page.getByTestId('emboss-process').click()
    await expect(page.getByTestId('emboss-result')).toContainText('photo-embossed.png')
    await expect(page.getByTestId('emboss-result')).toContainText('5 × 3')
    await expect(page.getByTestId('emboss-summary')).toContainText('5×3 px')
    await expect(page.getByTestId('emboss-preview')).toBeVisible()
    const bytes = (await downloadBytes(page, 'emboss-download', /^photo-embossed\.png$/)).bytes
    expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const out = pngPixels(bytes)
    expect([out.width, out.height]).toEqual([5, 3])
    const expectedMain = [
      [[128, 128, 128, 255], [255, 255, 255, 255], [128, 128, 128, 255], [0, 0, 0, 255], [128, 128, 128, 255]],
      [[128, 128, 128, 255], [255, 255, 255, 51], [128, 128, 128, 255], [0, 0, 0, 255], [128, 128, 128, 255]],
      [[128, 128, 128, 255], [255, 255, 255, 255], [128, 128, 128, 255], [0, 0, 0, 255], [0, 0, 0, 0]],
    ]
    for (let y = 0; y < 3; y += 1) for (let x = 0; x < 5; x += 1) expect(pixelAt(out, x, y)).toEqual(expectedMain[y][x])

    // Non-saturated fixed-kernel values: gray line 110 on background 100 -> paired 158 / 98.
    await page.getByTestId('emboss-clear-files').click()
    const softPixels = []
    for (let y = 0; y < 3; y += 1) for (let x = 0; x < 5; x += 1) softPixels.push(x === 2 ? [110, 110, 110, 255] : [100, 100, 100, 255])
    await page.getByTestId('emboss-file-input').setInputFiles({ name: 'soft.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 5, 3, softPixels) })
    await page.getByTestId('emboss-process').click()
    await expect(page.getByTestId('emboss-result')).toContainText('soft-embossed.png')
    const soft = pngPixels((await downloadBytes(page, 'emboss-download', /^soft-embossed\.png$/)).bytes)
    for (let y = 0; y < 3; y += 1) {
      expect(pixelAt(soft, 0, y)).toEqual([128, 128, 128, 255])
      expect(pixelAt(soft, 1, y)).toEqual([158, 158, 158, 255])
      expect(pixelAt(soft, 2, y)).toEqual([128, 128, 128, 255])
      expect(pixelAt(soft, 3, y)).toEqual([98, 98, 98, 255])
      expect(pixelAt(soft, 4, y)).toEqual([128, 128, 128, 255])
    }

    // Uniform coloured block -> neutral gray 128 everywhere.
    await page.getByTestId('emboss-clear-files').click()
    const flatPixels = Array.from({ length: 8 }, () => [80, 120, 160, 255])
    await page.getByTestId('emboss-file-input').setInputFiles({ name: 'flat.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 4, 2, flatPixels) })
    await page.getByTestId('emboss-process').click()
    await expect(page.getByTestId('emboss-result')).toContainText('flat-embossed.png')
    const flat = pngPixels((await downloadBytes(page, 'emboss-download', /^flat-embossed\.png$/)).bytes)
    expect([flat.width, flat.height]).toEqual([4, 2])
    for (let y = 0; y < 2; y += 1) for (let x = 0; x < 4; x += 1) expect(pixelAt(flat, x, y)).toEqual([128, 128, 128, 255])
  })

  test('B21 emboss rejects oversized files/dimensions and corrupt input, and honours cancellation', async ({ page }, testInfo) => {
    test.setTimeout(210_000)
    const oversizedPng = testInfo.outputPath('b21-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.goto('/tools/emboss?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgEmboss')
      await page.getByTestId('emboss-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgEmboss!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, 'memejpgEmboss', bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgEmboss!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'EMBOSS-1004' } } })
      await expect(page.getByTestId('emboss-error')).toBeVisible()

      await page.getByTestId('emboss-clear-files').click()
      await page.getByTestId('emboss-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await canvasPng(page, 8193, 1, '#ff0000') })
      const wideStart = await page.evaluate(() => window.memejpgEmboss!.v1.process())
      expect(wideStart.ok).toBe(true)
      if (!wideStart.ok) return
      await waitForJob(page, 'memejpgEmboss', wideStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgEmboss!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'EMBOSS-1004' } } })

      await page.getByTestId('emboss-clear-files').click()
      await page.getByTestId('emboss-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
      const badStart = await page.evaluate(() => window.memejpgEmboss!.v1.process())
      expect(badStart.ok).toBe(true)
      if (!badStart.ok) return
      await waitForJob(page, 'memejpgEmboss', badStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgEmboss!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'EMBOSS-1002' } } })
      await expect(page.getByTestId('emboss-error')).toBeVisible()

      await page.getByTestId('emboss-clear-files').click()
      await page.getByTestId('emboss-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelStart = await page.evaluate(async () => {
        const api = window.memejpgEmboss!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelStart).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelStart.started.ok) return
      await waitForJob(page, 'memejpgEmboss', cancelStart.started.value.jobId, 'cancelled')
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('B21 tool page exposes versioned API, canonical/JSON-LD, sitemap hreflang, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    const slug = 'emboss'
    const title = 'Emboss Filter'
    const namespace = 'memejpgEmboss'
    const prefix = 'emboss'
    const codePrefix = 'EMBOSS'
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
      capabilities: { ok: true, value: { tool: 'emboss', offset: 128, maxOperations: 36_000_000 } },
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

  test('B21 tool renders translated UI in all eight locales and fits a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/emboss?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgEmboss')
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/emboss?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('浮雕滤镜')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/emboss?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
