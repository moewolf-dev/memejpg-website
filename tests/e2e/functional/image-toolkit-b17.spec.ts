import { closeSync, existsSync, ftruncateSync, openSync, readFileSync, unlinkSync } from 'node:fs'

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

const ALPHA_SEMANTICS = 'alpha 0=transparent, 1..254=semi-transparent, 255=opaque; no alpha=opaque'

test.describe('B17 image toolkit', () => {
  test('mask-coverage reports exact alpha counts, ratios, nonzero bounding box and stable JSON download', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/tools/mask-coverage?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgMaskCoverage')
    await expect(page.locator('.toolkit-head h1')).toContainText('Mask Coverage Statistics')
    await expect(page.locator('.toolkit-head p')).toContainText(/transparent, semi-transparent and opaque/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/no-alpha is opaque/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not alpha extraction/i)
    expect(await page.evaluate(() => window.memejpgMaskCoverage!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'mask-coverage',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['application/json'], maxPixels: 16_777_216, maxEdge: 8192 },
        alphaSemantics: ALPHA_SEMANTICS,
        exportsReport: 'mask-coverage.json',
      },
    })
    expect(await page.evaluate(() => window.memejpgMaskCoverage!.v1.configure('bad'))).toMatchObject({
      ok: false,
      error: { code: 'MASK-1001' },
    })

    // 4x3 uneven RGBA fixture: exact 7 transparent / 2 semi-transparent / 3 opaque, bbox x=1..3 y=0..2.
    const fixture = await canvasPngPixels(page, 4, 3, [
      [10, 20, 30, 0], [10, 20, 30, 0], [255, 0, 0, 255], [0, 255, 0, 128],
      [10, 20, 30, 0], [0, 0, 255, 255], [10, 20, 30, 0], [10, 20, 30, 0],
      [10, 20, 30, 0], [255, 255, 0, 128], [255, 255, 255, 255], [10, 20, 30, 0],
    ])
    await page.getByTestId('mask-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: fixture })
    await page.getByTestId('mask-process').click()
    await expect(page.getByTestId('mask-result')).toContainText('photo-mask-coverage.json')
    await expect(page.getByTestId('mask-result')).toContainText('4 × 3')
    await expect(page.getByTestId('mask-summary')).toContainText('7T · 2S · 3O · 1,0 3×3')
    const downloaded = await downloadBytes(page, 'mask-download', /^photo-mask-coverage\.json$/)
    const report = JSON.parse(downloaded.bytes.toString('utf8'))
    expect(report).toMatchObject({
      tool: 'mask-coverage',
      version: '1.0',
      file: 'photo.png',
      width: 4,
      height: 3,
      totalPixels: 12,
      transparentPixels: 7,
      semiTransparentPixels: 2,
      opaquePixels: 3,
      nonzeroAlphaPixels: 5,
      boundingBox: { x: 1, y: 0, width: 3, height: 3 },
      alphaSemantics: ALPHA_SEMANTICS,
    })
    expect(report.transparentRatio).toBeCloseTo(7 / 12)
    expect(report.semiTransparentRatio).toBeCloseTo(2 / 12)
    expect(report.opaqueRatio).toBeCloseTo(3 / 12)
    expect(report.nonzeroRatio).toBeCloseTo(5 / 12)

    // API job metadata mirrors the stable report.
    await page.evaluate(() => window.memejpgMaskCoverage!.v1.configure({}))
    const apiStart = await page.evaluate(() => window.memejpgMaskCoverage!.v1.process())
    expect(apiStart.ok).toBe(true)
    if (!apiStart.ok) return
    const apiJob = await waitForJob(page, 'memejpgMaskCoverage', apiStart.value.jobId)
    expect(apiJob?.results?.[0]).toMatchObject({
      name: 'photo-mask-coverage.json', width: 4, height: 3, totalPixels: 12,
      transparentPixels: 7, semiTransparentPixels: 2, opaquePixels: 3, nonzeroAlphaPixels: 5,
      boundingBox: { x: 1, y: 0, width: 3, height: 3 },
    })

    // Fully transparent image has a null bounding box.
    await page.getByTestId('mask-clear-files').click()
    const clear = await canvasPngPixels(page, 2, 2, [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]])
    await page.getByTestId('mask-file-input').setInputFiles({ name: 'clear.png', mimeType: 'image/png', buffer: clear })
    await page.getByTestId('mask-process').click()
    await expect(page.getByTestId('mask-summary')).toContainText('4T · 0S · 0O · ∅')
    const clearReport = JSON.parse((await downloadBytes(page, 'mask-download', /^clear-mask-coverage\.json$/)).bytes.toString('utf8'))
    expect(clearReport).toMatchObject({
      totalPixels: 4, transparentPixels: 4, semiTransparentPixels: 0, opaquePixels: 0,
      nonzeroAlphaPixels: 0, boundingBox: null,
    })
    expect(clearReport.transparentRatio).toBe(1)

    // Single semi-transparent corner (uneven edge) and no-alpha JPEG as fully opaque.
    await page.getByTestId('mask-clear-files').click()
    const edge = await canvasPngPixels(page, 3, 3, [
      [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0],
      [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0],
      [0, 0, 0, 0], [0, 0, 0, 0], [255, 255, 255, 64],
    ])
    await page.getByTestId('mask-file-input').setInputFiles({ name: 'edge.png', mimeType: 'image/png', buffer: edge })
    await page.getByTestId('mask-process').click()
    await expect(page.getByTestId('mask-summary')).toContainText('8T · 1S · 0O · 2,2 1×1')
    const edgeReport = JSON.parse((await downloadBytes(page, 'mask-download', /^edge-mask-coverage\.json$/)).bytes.toString('utf8'))
    expect(edgeReport).toMatchObject({
      transparentPixels: 8, semiTransparentPixels: 1, opaquePixels: 0, nonzeroAlphaPixels: 1,
      boundingBox: { x: 2, y: 2, width: 1, height: 1 },
    })

    await page.getByTestId('mask-clear-files').click()
    await page.getByTestId('mask-file-input').setInputFiles({ name: 'opaque.jpg', mimeType: 'image/jpeg', buffer: await canvasJpeg(page) })
    const jpegStart = await page.evaluate(() => window.memejpgMaskCoverage!.v1.process())
    expect(jpegStart.ok).toBe(true)
    if (!jpegStart.ok) return
    await waitForJob(page, 'memejpgMaskCoverage', jpegStart.value.jobId)
    const opaqueReport = JSON.parse((await downloadBytes(page, 'mask-download', /^opaque-mask-coverage\.json$/)).bytes.toString('utf8'))
    expect(opaqueReport).toMatchObject({
      width: 4, height: 2, totalPixels: 8, transparentPixels: 0, semiTransparentPixels: 0,
      opaquePixels: 8, nonzeroAlphaPixels: 8, boundingBox: { x: 0, y: 0, width: 4, height: 2 },
    })
    expect(opaqueReport.opaqueRatio).toBe(1)

    // Corrupt input maps to stable MASK-1002.
    await page.getByTestId('mask-clear-files').click()
    await page.getByTestId('mask-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgMaskCoverage!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgMaskCoverage', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgMaskCoverage!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MASK-1002' } } })
    await expect(page.getByTestId('mask-error')).toBeVisible()
  })

  test('B17 mask-coverage rejects oversized files and honours cancellation', async ({ page }, testInfo) => {
    test.setTimeout(210_000)
    const oversizedPng = testInfo.outputPath('b17-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.goto('/tools/mask-coverage?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgMaskCoverage')
      await page.getByTestId('mask-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgMaskCoverage!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, 'memejpgMaskCoverage', bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgMaskCoverage!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'MASK-1004' } } })
      await expect(page.getByTestId('mask-error')).toBeVisible()

      await page.getByTestId('mask-clear-files').click()
      await page.getByTestId('mask-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#ff0000') })
      const cancelStart = await page.evaluate(async () => {
        const api = window.memejpgMaskCoverage!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelStart).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelStart.started.ok) return
      await waitForJob(page, 'memejpgMaskCoverage', cancelStart.started.value.jobId, 'cancelled')
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('B17 tool page exposes versioned API, canonical/JSON-LD, sitemap hreflang, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    const slug = 'mask-coverage'
    const title = 'Mask Coverage Statistics'
    const namespace = 'memejpgMaskCoverage'
    const prefix = 'mask'
    const codePrefix = 'MASK'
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

  test('B17 tool renders translated UI in all eight locales and fits a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/mask-coverage?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgMaskCoverage')
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/mask-coverage?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('蒙版覆盖率统计')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/mask-coverage?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
