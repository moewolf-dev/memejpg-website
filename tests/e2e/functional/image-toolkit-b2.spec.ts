import { readFileSync } from 'node:fs'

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

async function canvasPng(page: Page, width: number, height: number, kind: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, kind }: { width: number; height: number; kind: string }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      if (kind === 'grid') {
        for (let row = 0; row < 3; row += 1) {
          for (let col = 0; col < 3; col += 1) {
            ctx.fillStyle = `rgb(${40 + col * 90}, ${60 + row * 70}, ${200 - col * 40})`
            ctx.fillRect(col * (width / 3), row * (height / 3), width / 3, height / 3)
          }
        }
      } else if (kind === 'red') {
        ctx.fillStyle = '#e53935'
        ctx.fillRect(0, 0, width, height)
      } else if (kind === 'swatch') {
        const data = ctx.createImageData(4, 1)
        const pixels = [
          [255, 0, 0, 255],
          [0, 255, 0, 255],
          [0, 0, 255, 255],
          [255, 255, 255, 255],
        ]
        data.data.set(pixels.flat())
        ctx.putImageData(data, 0, 0)
      }
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height, kind },
  )
  return Buffer.from(base64, 'base64')
}

async function canvasJpeg(page: Page, width: number, height: number): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height }: { width: number; height: number }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#1e88e5'
      ctx.fillRect(0, 0, width, height)
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/jpeg', 0.95))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height },
  )
  return Buffer.from(base64, 'base64')
}

async function samplePngPixel(page: Page, png: Buffer, x: number, y: number): Promise<number[]> {
  return page.evaluate(
    async ({ base64, x, y }: { base64: string; x: number; y: number }) => {
      const raw = atob(base64)
      const bytes = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const data = ctx.getImageData(x, y, 1, 1).data
      bitmap.close()
      return Array.from(data)
    },
    { base64: png.toString('base64'), x, y },
  )
}

test.describe('B2 image toolkit', () => {
  test('image size report lists dimensions and byte counts, handles corrupt files, and exports CSV/JSON', async ({ page }) => {
    await page.goto('/tools/image-size-report?lang=en', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgImageSizeReport?.v1)), { timeout: 10_000 }).toBe(true)
    await expect(page.locator('.toolkit-head h1')).toContainText('Image Size Report')
    expect(await page.evaluate(() => window.memejpgImageSizeReport!.v1.capabilities())).toMatchObject({
      ok: true,
      value: { tool: 'image-size-report', input: { formats: ['JPEG', 'PNG', 'GIF', 'WebP', 'BMP'] } },
    })

    const png = await canvasPng(page, 120, 80, 'red')
    const jpeg = await canvasJpeg(page, 64, 48)
    const bmp = Buffer.from([0x42, 0x4d, 0x1a, 0, 0, 0, 0, 0, 0, 0, 26, 0, 0, 0, 40, 0, 0, 0, 120, 0, 0, 0, 80, 0, 0, 0])
    const broken = Buffer.from('not an image')
    await page.getByTestId('size-file-input').setInputFiles([
      { name: 'report.png', mimeType: 'image/png', buffer: png },
      { name: 'report.jpg', mimeType: 'image/jpeg', buffer: jpeg },
      { name: 'report.bmp', mimeType: 'image/bmp', buffer: bmp },
      { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: broken },
    ])
    await expect(page.getByTestId('size-file-count')).toContainText('4')

    const started = await page.evaluate(() => window.memejpgImageSizeReport!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgImageSizeReport!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', completed: 4, failed: 1 } })
    const job = await page.evaluate((jobId) => window.memejpgImageSizeReport!.v1.getJob({ jobId }), started.value.jobId)
    expect(job).toMatchObject({
      ok: true,
      value: {
        results: [
          { name: 'report.png', width: 120, height: 80, format: 'png', bytes: png.length },
          { name: 'report.jpg', width: 64, height: 48, format: 'jpeg', bytes: jpeg.length },
          { name: 'report.bmp', width: 120, height: 80, format: 'bmp', bytes: bmp.length },
        ],
      },
    })
    await expect(page.getByTestId('size-report-table')).toContainText('report.png')
    await expect(page.getByTestId('size-row-broken.jpg')).toContainText('Unsupported file.')

    const csv = await downloadBytes(page, 'size-export-csv', /^memejpg-size-report-\d{8}\.csv$/)
    const csvLines = csv.bytes.toString('utf8').trim().split('\n')
    expect(csvLines[0]).toBe('file,format,width,height,bytes,status,error')
    expect(csvLines).toContain(`report.png,png,120,80,${png.length},ok,`)
    expect(csvLines).toContain(`report.jpg,jpeg,64,48,${jpeg.length},ok,`)
    expect(csvLines).toContain(`broken.jpg,,,,${broken.length},error,SIZE-1003`)

    const json = await downloadBytes(page, 'size-export-json', /^memejpg-size-report-\d{8}\.json$/)
    const report = JSON.parse(json.bytes.toString('utf8'))
    expect(report.files).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'report.png', format: 'png', width: 120, height: 80, status: 'ok' }),
        expect.objectContaining({ name: 'broken.jpg', status: 'error', error: 'SIZE-1003' }),
      ]),
    )
    expect(await page.evaluate(() => window.memejpgImageSizeReport!.v1.configure('bad'))).toMatchObject({
      ok: false,
      error: { code: 'SIZE-1001' },
    })
  })

  test('nine-grid slicer exports nine tiles in a ZIP and honours cover, contain and JPEG options', async ({ page }) => {
    await page.goto('/tools/nine-grid-slice?lang=en', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgNineGridSlicer?.v1)), { timeout: 10_000 }).toBe(true)
    await expect(page.locator('.toolkit-head h1')).toContainText('Nine-Grid Image Slicer')
    expect(await page.evaluate(() => window.memejpgNineGridSlicer!.v1.capabilities())).toMatchObject({
      ok: true,
      value: { tool: 'nine-grid-slice', input: { maxFiles: 1 } },
    })

    const grid = await canvasPng(page, 90, 90, 'grid')
    await page.getByTestId('slice-file-input').setInputFiles({ name: 'grid.png', mimeType: 'image/png', buffer: grid })
    expect(await page.evaluate(() => window.memejpgNineGridSlicer!.v1.configure({ fit: 'cover', format: 'png' }))).toMatchObject({
      ok: true,
      value: { config: { fit: 'cover', format: 'png' } },
    })
    const started = await page.evaluate(() => window.memejpgNineGridSlicer!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgNineGridSlicer!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })
    const job = await page.evaluate((jobId) => window.memejpgNineGridSlicer!.v1.getJob({ jobId }), started.value.jobId)
    expect(job).toMatchObject({
      ok: true,
      value: { results: [{ name: 'grid-9grid.zip', mime: 'application/zip', width: 90, height: 90, tileCount: 9 }] },
    })
    const tiles = job.ok ? (job.value.results[0] as { tiles: Array<{ name: string; width: number; height: number }> }).tiles : []
    expect(tiles).toHaveLength(9)
    expect(tiles[0]).toMatchObject({ name: 'grid-r1c1.png', width: 30, height: 30 })
    expect(tiles[8]).toMatchObject({ name: 'grid-r3c3.png', width: 30, height: 30 })
    await expect(page.getByTestId('slice-preview')).toBeVisible()
    await expect(page.getByTestId('slice-result')).toContainText('9 tiles')
    const zip = await downloadBytes(page, 'slice-download-zip', /^grid-9grid\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual([
      'grid-r1c1.png', 'grid-r1c2.png', 'grid-r1c3.png',
      'grid-r2c1.png', 'grid-r2c2.png', 'grid-r2c3.png',
      'grid-r3c1.png', 'grid-r3c2.png', 'grid-r3c3.png',
    ])
    const tile = Buffer.from(entries['grid-r2c2.png'])
    expect(tile.readUInt32BE(16)).toBe(30)
    expect(tile.readUInt32BE(20)).toBe(30)
    // r2c2: col=1 -> R=130, row=1 -> G=130, B=160.
    expect(await samplePngPixel(page, tile, 0, 0)).toEqual([130, 130, 160, 255])
    const tileDownload = await downloadBytes(page, 'slice-download-4', /^grid-r2c2\.png$/)
    expect(tileDownload.bytes.readUInt32BE(16)).toBe(30)

    // Contain mode keeps the full 60×30 source inside a 60×60 square with white padding.
    await page.getByTestId('slice-clear-files').click()
    const landscape = await canvasPng(page, 60, 30, 'red')
    await page.getByTestId('slice-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: landscape })
    await page.evaluate(() => window.memejpgNineGridSlicer!.v1.configure({ fit: 'contain', format: 'png' }))
    const containStarted = await page.evaluate(() => window.memejpgNineGridSlicer!.v1.process())
    expect(containStarted.ok).toBe(true)
    if (!containStarted.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgNineGridSlicer!.v1.getJob({ jobId }), containStarted.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', results: [{ width: 60, height: 60, tileCount: 9 }] } })
    const containZip = await downloadBytes(page, 'slice-download-zip', /^wide-9grid\.zip$/)
    const containEntries = unzipSync(new Uint8Array(containZip.bytes))
    const topLeft = Buffer.from(containEntries['wide-r1c1.png'])
    expect(topLeft.readUInt32BE(16)).toBe(20)
    expect(await samplePngPixel(page, topLeft, 0, 0)).toEqual([255, 255, 255, 255])
    expect(await samplePngPixel(page, topLeft, 0, 19)).toEqual([229, 57, 53, 255])

    // JPEG output option produces JPEG tiles inside the ZIP.
    await page.getByTestId('slice-format-jpeg').click()
    const jpegStarted = await page.evaluate(() => window.memejpgNineGridSlicer!.v1.process())
    expect(jpegStarted.ok).toBe(true)
    if (!jpegStarted.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgNineGridSlicer!.v1.getJob({ jobId }), jpegStarted.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', results: [{ name: 'wide-9grid.zip' }] } })
    const jpegZip = await downloadBytes(page, 'slice-download-zip', /^wide-9grid\.zip$/)
    const jpegEntries = unzipSync(new Uint8Array(jpegZip.bytes))
    expect(Object.keys(jpegEntries).sort()).toContain('wide-r1c1.jpg')
    const jpegEntry = Buffer.from(jpegEntries['wide-r1c1.jpg'])
    expect(jpegEntry.subarray(0, 2).toString('hex')).toBe('ffd8')
  })

  test('colour blindness simulator matches the upstream reference pixels and exports PNG', async ({ page }) => {
    await page.goto('/tools/colorblind-sim?lang=en', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgColorblindSim?.v1)), { timeout: 10_000 }).toBe(true)
    await expect(page.locator('.toolkit-head h1')).toContainText('Color Blindness Simulator')
    expect(await page.evaluate(() => window.memejpgColorblindSim!.v1.capabilities())).toMatchObject({
      ok: true,
      value: { tool: 'colorblind-sim', types: ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] },
    })

    const swatch = await canvasPng(page, 4, 1, 'swatch')
    await page.getByTestId('color-file-input').setInputFiles({ name: 'swatch.png', mimeType: 'image/png', buffer: swatch })
    expect(await page.evaluate(() => window.memejpgColorblindSim!.v1.configure({ type: 'deuteranopia', anomalize: false }))).toMatchObject({
      ok: true,
      value: { config: { type: 'deuteranopia', anomalize: false } },
    })
    const started = await page.evaluate(() => window.memejpgColorblindSim!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgColorblindSim!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })
    const job = await page.evaluate((jobId) => window.memejpgColorblindSim!.v1.getJob({ jobId }), started.value.jobId)
    expect(job).toMatchObject({
      ok: true,
      value: {
        results: [{ name: 'swatch-deuteranopia.png', width: 4, height: 1, type: 'deuteranopia', anomalize: false }],
      },
    })
    await expect(page.getByTestId('color-preview')).toBeVisible()
    const result = await downloadBytes(page, 'color-download-0', /^swatch-deuteranopia\.png$/)
    expect(await samplePngPixel(page, result.bytes, 0, 0)).toEqual([253, 0, 67, 255])
    expect(await samplePngPixel(page, result.bytes, 1, 0)).toEqual([255, 209, 211, 255])
    expect(await samplePngPixel(page, result.bytes, 2, 0)).toEqual([155, 0, 51, 255])
    expect(await samplePngPixel(page, result.bytes, 3, 0)).toEqual([255, 255, 255, 255])

    // UI controls: protanopia + mild form.
    await page.getByTestId('color-type').selectOption('protanopia')
    await page.getByTestId('color-anomalize').locator('input').check()
    await page.getByTestId('color-process').click()
    await expect(page.getByTestId('color-result-0')).toContainText('swatch-protanopia-mild.png')
    const mild = await downloadBytes(page, 'color-download-0', /^swatch-protanopia-mild\.png$/)
    expect(await samplePngPixel(page, mild.bytes, 0, 0)).toEqual([184, 81, 15, 255])
    expect(await page.evaluate(() => window.memejpgColorblindSim!.v1.configure({ type: 'bad' }))).toMatchObject({
      ok: true,
      value: { config: { type: 'protanopia', anomalize: true }, warnings: [{ field: 'type' }] },
    })
  })

  test('B2 tool pages expose versioned APIs, canonical/JSON-LD, tool cards, docs and automation dialogs', async ({ page }) => {
    const routes = [
      ['image-size-report', 'Image Size Report', 'memejpgImageSizeReport', 'size', 'SIZE'],
      ['nine-grid-slice', 'Nine-Grid Image Slicer', 'memejpgNineGridSlicer', 'slice', 'SLICE'],
      ['colorblind-sim', 'Color Blindness Simulator', 'memejpgColorblindSim', 'color', 'COLOR'],
    ] as const
    for (const [slug, title, namespace, prefix, codePrefix] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect.poll(async () => page.evaluate((name) => Boolean((window as unknown as Record<string, { v1?: unknown }>)[name]?.v1), namespace), { timeout: 10_000 }).toBe(true)
      await expect(page.locator('.toolkit-head h1')).toContainText(title)
      expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe(`https://memejpg.com/tools/${slug}?lang=en`)
      expect(await page.title()).toContain(title)
      const jsonLd = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}'))
      expect(jsonLd).toMatchObject({ '@type': 'SoftwareApplication', url: `https://memejpg.com/tools/${slug}` })
      expect(await page.evaluate((name) => {
        const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown } }>)[name].v1
        return { configure: api.configure('bad'), job: api.getJob({}) }
      }, namespace)).toMatchObject({
        configure: { ok: false, error: { code: `${codePrefix}-1001` } },
        job: { ok: false, error: { code: `${codePrefix}-1001` } },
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
    await expect(page.getByRole('link', { name: /Image Size Report/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Nine-Grid Image Slicer/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Color Blindness Simulator/i }).first()).toBeVisible()
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('docs-guide-image-size-report')).toBeVisible()
    await expect(page.getByTestId('docs-guide-nine-grid-slice')).toBeVisible()
    await expect(page.getByTestId('docs-guide-colorblind-sim')).toBeVisible()
  })
})
