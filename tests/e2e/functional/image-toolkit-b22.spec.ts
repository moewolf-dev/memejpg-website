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

async function checkerPng(page: Page, width: number, height: number): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height }: { width: number; height: number }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      const image = ctx.createImageData(width, height)
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const at = (y * width + x) * 4
          const on = (x + y) % 2 === 0
          image.data[at] = image.data[at + 1] = image.data[at + 2] = on ? 255 : 0
          image.data[at + 3] = 255
        }
      }
      ctx.putImageData(image, 0, 0)
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height },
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

function labelColor(id: number): number[] {
  const value = Math.imul(id, 0x9e3779b1) & 0xffffff
  return [value >> 16, (value >> 8) & 255, value & 255, 255]
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const COMPONENT_SEMANTICS =
  '4-connectivity; alpha>0 && round(Rec709)>=threshold; alpha=0 bg; semi-transparent full; row-major IDs; transparent bg + opaque pseudo-color; JSON stats'

test.describe('B22 image toolkit', () => {
  test('connected-components labels 4-connected multipart/diagonal/bridge/zero/single inputs, threshold/alpha rules, exact PNG pixels and full JSON stats', async ({ page }) => {
    test.setTimeout(210_000)
    await page.goto('/tools/connected-components?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgConnectedComponents')
    await expect(page.locator('.toolkit-head h1')).toContainText('Connected Components Labeling')
    await expect(page.locator('.toolkit-head p')).toContainText(/4-connected/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/Rec\.709/i)
    await expect(page.getByTestId('components-threshold')).toHaveValue('128')

    // 8x5: single at (0,0) = id 1, diagonal single at (1,1) = id 2 (not 4-connected),
    // and an irregular 7-pixel C shape at rows 2-4 / cols 2-4 = id 3.
    const width = 8
    const height = 5
    const fg = new Array(width * height).fill(false)
    for (const [x, y] of [
      [0, 0], [1, 1],
      [2, 2], [3, 2],
      [2, 3], [4, 3],
      [2, 4], [3, 4], [4, 4],
    ]) fg[y * width + x] = true
    const pixels = fg.map((on) => (on ? [200, 200, 200, 255] : [50, 50, 50, 255]))
    await page.getByTestId('components-file-input').setInputFiles({ name: 'shapes.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, width, height, pixels) })
    await page.getByTestId('components-process').click()
    await expect(page.getByTestId('components-result')).toContainText('shapes-labeled.png')
    await expect(page.getByTestId('components-result')).toContainText('8 × 5')
    await expect(page.getByTestId('components-summary')).toContainText('3 · 9 px · Threshold 128')
    await expect(page.getByTestId('components-preview')).toBeVisible()
    await expect(page.getByTestId('components-list')).toContainText('#1 1 px [0,0 1×1]')
    await expect(page.getByTestId('components-list')).toContainText('#2 1 px [1,1 1×1]')
    await expect(page.getByTestId('components-list')).toContainText('#3 7 px [2,2 3×3]')

    const bytes = (await downloadBytes(page, 'components-download', /^shapes-labeled\.png$/)).bytes
    expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(bytes.includes(Buffer.from('eXIf'))).toBe(false)
    const out = pngPixels(bytes)
    expect([out.width, out.height]).toEqual([8, 5])
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x
        if (!fg[index]) expect(pixelAt(out, x, y)).toEqual([0, 0, 0, 0])
        else {
          const id = index === 0 ? 1 : index === width + 1 ? 2 : 3
          expect(pixelAt(out, x, y)).toEqual(labelColor(id))
        }
      }
    }
    const report = JSON.parse((await downloadBytes(page, 'components-download-report', /^shapes-components\.json$/)).bytes.toString('utf8'))
    expect(report).toMatchObject({
      tool: 'connected-components',
      version: '1.0',
      file: 'shapes.png',
      width: 8,
      height: 5,
      threshold: 128,
      connectivity: 4,
      foregroundPixels: 9,
      backgroundPixels: 31,
      totalComponents: 3,
      components: [
        { id: 1, pixels: 1, left: 0, top: 0, width: 1, height: 1 },
        { id: 2, pixels: 1, left: 1, top: 1, width: 1, height: 1 },
        { id: 3, pixels: 7, left: 2, top: 2, width: 3, height: 3 },
      ],
    })
    expect(report.semantics).toContain('4-connectivity')

    // Threshold + alpha semantics: alpha=0 hidden white is background; semi-transparent white
    // participates by unweighted luma; threshold 200 excludes green (luma 182).
    await page.getByTestId('components-clear-files').click()
    const alphaPixels = [
      [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 255, 0], [0, 0, 255, 255],
      [0, 0, 255, 255], [50, 50, 50, 128], [255, 255, 255, 128], [200, 200, 200, 255],
    ]
    const alphaPng = await canvasPngPixels(page, 4, 2, alphaPixels)
    await page.getByTestId('components-file-input').setInputFiles({ name: 'alpha.png', mimeType: 'image/png', buffer: alphaPng })
    await page.getByTestId('components-threshold').fill('200')
    await page.getByTestId('components-process').click()
    await expect(page.getByTestId('components-summary')).toContainText('1 · 2 px · Threshold 200')
    await expect(page.getByTestId('components-list')).toContainText('#1 2 px [2,1 2×1]')
    const alphaOut = pngPixels((await downloadBytes(page, 'components-download', /^alpha-labeled\.png$/)).bytes)
    expect(pixelAt(alphaOut, 0, 0)).toEqual([0, 0, 0, 0])
    expect(pixelAt(alphaOut, 2, 1)).toEqual(labelColor(1))
    expect(pixelAt(alphaOut, 3, 1)).toEqual(labelColor(1))
    expect(pixelAt(alphaOut, 2, 0)).toEqual([0, 0, 0, 0])
    const alphaReport = JSON.parse((await downloadBytes(page, 'components-download-report', /^alpha-components\.json$/)).bytes.toString('utf8'))
    expect(alphaReport).toMatchObject({
      threshold: 200,
      totalComponents: 1,
      foregroundPixels: 2,
      backgroundPixels: 6,
      components: [{ id: 1, pixels: 2, left: 2, top: 1, width: 2, height: 1 }],
    })

    // Thin 1-pixel bridge connects both blocks into one component; diagonal-only shapes stay separate.
    await page.getByTestId('components-clear-files').click()
    await page.getByTestId('components-threshold').fill('128')
    const bridgeFg = [
      true, true, false, false, false, true, true,
      true, true, true, true, true, true, true,
      true, true, false, false, false, true, true,
    ]
    await page.getByTestId('components-file-input').setInputFiles({ name: 'bridge.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 7, 3, bridgeFg.map((on) => (on ? [200, 200, 200, 255] : [50, 50, 50, 255]))) })
    await page.getByTestId('components-process').click()
    await expect(page.getByTestId('components-summary')).toContainText('1 · 15 px · Threshold 128')
    await expect(page.getByTestId('components-list')).toContainText('#1 15 px [0,0 7×3]')

    // Zero components: all dark or alpha=0 pixels stay background; report has [] and PNG is empty.
    await page.getByTestId('components-clear-files').click()
    await page.getByTestId('components-file-input').setInputFiles({
      name: 'empty.png',
      mimeType: 'image/png',
      buffer: await canvasPngPixels(page, 2, 2, [[255, 0, 0, 0], [0, 0, 0, 255], [10, 10, 10, 255], [0, 255, 0, 0]]),
    })
    await page.getByTestId('components-process').click()
    await expect(page.getByTestId('components-summary')).toContainText('0 · 0 px · Threshold 128')
    const emptyOut = pngPixels((await downloadBytes(page, 'components-download', /^empty-labeled\.png$/)).bytes)
    expect(Array.from(emptyOut.data)).toEqual(new Array(16).fill(0))
    const emptyReport = JSON.parse((await downloadBytes(page, 'components-download-report', /^empty-components\.json$/)).bytes.toString('utf8'))
    expect(emptyReport).toMatchObject({ totalComponents: 0, foregroundPixels: 0, backgroundPixels: 4, components: [] })
  })

  test('B22 connected-components rejects oversized files/dimensions, corrupt input and label-cap overflow, and honours cancellation', async ({ page }, testInfo) => {
    test.setTimeout(210_000)
    const oversizedPng = testInfo.outputPath('b22-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.goto('/tools/connected-components?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgConnectedComponents')
      await page.getByTestId('components-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgConnectedComponents!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, 'memejpgConnectedComponents', bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgConnectedComponents!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CC-1004' } } })
      await expect(page.getByTestId('components-error')).toBeVisible()

      await page.getByTestId('components-clear-files').click()
      await page.getByTestId('components-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await canvasPng(page, 8193, 1, '#ff0000') })
      const wideStart = await page.evaluate(() => window.memejpgConnectedComponents!.v1.process())
      expect(wideStart.ok).toBe(true)
      if (!wideStart.ok) return
      await waitForJob(page, 'memejpgConnectedComponents', wideStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgConnectedComponents!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CC-1004' } } })

      await page.getByTestId('components-clear-files').click()
      await page.getByTestId('components-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
      const badStart = await page.evaluate(() => window.memejpgConnectedComponents!.v1.process())
      expect(badStart.ok).toBe(true)
      if (!badStart.ok) return
      await waitForJob(page, 'memejpgConnectedComponents', badStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgConnectedComponents!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CC-1002' } } })
      await expect(page.getByTestId('components-error')).toBeVisible()

      // 318x318 checkerboard has 50,562 isolated 4-connected foreground pixels > 50,000 labels: loud CC-1004, never truncated.
      await page.getByTestId('components-clear-files').click()
      await page.getByTestId('components-file-input').setInputFiles({ name: 'too-many.png', mimeType: 'image/png', buffer: await checkerPng(page, 318, 318) })
      const labelStart = await page.evaluate(() => window.memejpgConnectedComponents!.v1.process())
      expect(labelStart.ok).toBe(true)
      if (!labelStart.ok) return
      await waitForJob(page, 'memejpgConnectedComponents', labelStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgConnectedComponents!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'CC-1004' } } })
      await expect(page.getByTestId('components-error')).toBeVisible()

      await page.getByTestId('components-clear-files').click()
      await page.getByTestId('components-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelStart = await page.evaluate(async () => {
        const api = window.memejpgConnectedComponents!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelStart).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelStart.started.ok) return
      await waitForJob(page, 'memejpgConnectedComponents', cancelStart.started.value.jobId, 'cancelled')
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('B22 tool page exposes versioned API, canonical/JSON-LD, sitemap hreflang, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    const slug = 'connected-components'
    const title = 'Connected Components Labeling'
    const namespace = 'memejpgConnectedComponents'
    const prefix = 'components'
    const codePrefix = 'CC'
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
      config: { ok: true, value: { threshold: 128 } },
      schema: { ok: true, value: { version: '1.0' } },
      capabilities: {
        ok: true,
        value: {
          tool: 'connected-components',
          connectivity: 4,
          thresholdRange: [0, 255],
          maxLabels: 50_000,
          semantics: COMPONENT_SEMANTICS,
          input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
          output: { formats: ['image/png', 'application/json'], maxPixels: 4_000_000, maxEdge: 8192 },
        },
      },
    })
    expect(
      await page.evaluate((name) => {
        const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown } }>)[name].v1
        return api.configure({ threshold: 300 })
      }, namespace),
    ).toMatchObject({ ok: true, value: { config: { threshold: 255 }, warnings: [{ field: 'threshold', reason: 'clamped-0-255' }] } })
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

  test('B22 tool renders translated UI in all eight locales and fits a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/connected-components?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgConnectedComponents')
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/connected-components?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('连通域标记与计数')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/connected-components?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
