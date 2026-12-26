import { readFileSync } from 'node:fs'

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
    .poll(async () => page.evaluate((name) => Boolean((window as unknown as Record<string, { v1?: unknown }>)[name]?.v1), apiName), {
      timeout: 10_000,
    })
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
    .poll(
      async () => {
        const job = await readJob(page, apiName, jobId)
        return job?.status ?? 'missing'
      },
      { timeout: 30_000 },
    )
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

async function sampleImagePixel(page: Page, bytes: Buffer, mime: string, x: number, y: number): Promise<number[]> {
  return page.evaluate(
    async ({ base64, mime, x, y }: { base64: string; mime: string; x: number; y: number }) => {
      const raw = atob(base64)
      const data = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) data[index] = raw.charCodeAt(index)
      const bitmap = await createImageBitmap(new Blob([data], { type: mime }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const pixel = ctx.getImageData(x, y, 1, 1).data
      bitmap.close()
      return Array.from(pixel)
    },
    { base64: bytes.toString('base64'), mime, x, y },
  )
}

async function clickImagePixel(page: Page, x: number, y: number, width: number, height: number): Promise<void> {
  const image = page.getByTestId('contrast-image')
  const box = await image.boundingBox()
  if (!box) throw new Error('contrast image is not visible')
  await page.mouse.click(box.x + ((x + 0.5) / width) * box.width, box.y + ((y + 0.5) / height) * box.height)
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

test.describe('B9 image toolkit', () => {
  test('circle crop exports a true transparent PNG with explicit shape, radius and position controls', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/circle-crop?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgCircleCrop')
    await expect(page.locator('.toolkit-head h1')).toContainText('Circle Crop')
    await expect(page.locator('.toolkit-head p')).toContainText(/Transparent circle\/rounded/i)
    expect(await page.evaluate(() => window.memejpgCircleCrop!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'circle-crop',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        shapes: ['circle', 'rounded'],
        alphaPreserved: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgCircleCrop!.v1.configure({ shape: 'oval', radius: 99, offsetX: -5, offsetY: 150 }))).toMatchObject({
      ok: true,
      value: {
        config: { shape: 'circle', radius: 50, offsetX: 0, offsetY: 100 },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'shape' }),
          expect.objectContaining({ field: 'radius' }),
          expect.objectContaining({ field: 'offsetX' }),
          expect.objectContaining({ field: 'offsetY' }),
        ]),
      },
    })
    await page.evaluate(() => window.memejpgCircleCrop!.v1.configure({ shape: 'circle', radius: 50, offsetX: 0, offsetY: 0 }))

    const widePixels = Array.from({ length: 32 }, (_, index) => (index % 8 < 4 ? [255, 0, 0, 255] : [0, 0, 255, 255]))
    const wide = await canvasPngPixels(page, 8, 4, widePixels)
    await page.getByTestId('crop-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: wide })
    await page.getByTestId('crop-process').click()
    await expect(page.getByTestId('crop-result')).toContainText('wide-circle.png')
    await expect(page.getByTestId('crop-summary')).toContainText('Circle · 0,0 · 50%')
    await expect(page.getByTestId('crop-preview')).toBeVisible()
    const circle = await downloadBytes(page, 'crop-download', /^wide-circle\.png$/)
    expect(circle.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(circle.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(circle.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    expect((await sampleImagePixel(page, circle.bytes, 'image/png', 0, 0))[3]).toBe(0)
    expect(await sampleImagePixel(page, circle.bytes, 'image/png', 2, 2)).toEqual([255, 0, 0, 255])

    await page.evaluate(() => window.memejpgCircleCrop!.v1.configure({ shape: 'rounded', radius: 0, offsetX: 100, offsetY: 0 }))
    const roundedStart = await page.evaluate(() => window.memejpgCircleCrop!.v1.process())
    expect(roundedStart.ok).toBe(true)
    if (!roundedStart.ok) return
    const roundedJob = await waitForJob(page, 'memejpgCircleCrop', roundedStart.value.jobId)
    expect(roundedJob?.results?.[0]).toMatchObject({
      name: 'wide-rounded.png',
      shape: 'rounded',
      radius: 0,
      offsetX: 4,
      offsetY: 0,
      side: 4,
      transparentPixels: 0,
      partialPixels: 0,
      totalPixels: 16,
    })
    const rounded = await downloadBytes(page, 'crop-download', /^wide-rounded\.png$/)
    expect(await sampleImagePixel(page, rounded.bytes, 'image/png', 0, 0)).toEqual([0, 0, 255, 255])
    expect(await sampleImagePixel(page, rounded.bytes, 'image/png', 3, 3)).toEqual([0, 0, 255, 255])

    await page.getByTestId('crop-clear-files').click()
    const square = await canvasPng(page, 8, 8, '#123456')
    await page.getByTestId('crop-file-input').setInputFiles({ name: 'square.png', mimeType: 'image/png', buffer: square })
    await page.evaluate(() => window.memejpgCircleCrop!.v1.configure({ shape: 'rounded', radius: 25, offsetX: 0, offsetY: 0 }))
    const cornerStart = await page.evaluate(() => window.memejpgCircleCrop!.v1.process())
    expect(cornerStart.ok).toBe(true)
    if (!cornerStart.ok) return
    const cornerJob = await waitForJob(page, 'memejpgCircleCrop', cornerStart.value.jobId)
    expect(cornerJob?.results?.[0]).toMatchObject({ name: 'square-rounded.png', shape: 'rounded', radius: 25, side: 8 })
    const corner = await downloadBytes(page, 'crop-download', /^square-rounded\.png$/)
    expect((await sampleImagePixel(page, corner.bytes, 'image/png', 0, 0))[3]).toBe(0)
    expect(await sampleImagePixel(page, corner.bytes, 'image/png', 4, 4)).toEqual([18, 52, 86, 255])

    await page.getByTestId('crop-clear-files').click()
    const cancelPng = await canvasPng(page, 2000, 2000, '#654321')
    await page.getByTestId('crop-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: cancelPng })
    const cancelRun = await page.evaluate(async () => {
      const api = window.memejpgCircleCrop!.v1
      const started = await api.process()
      if (!started.ok) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelRun.started.ok).toBe(true)
    if (!cancelRun.started.ok) return
    expect(cancelRun.cancelled).toEqual({ ok: true, value: { cancelled: true } })
    const cancelledJob = await waitForJob(page, 'memejpgCircleCrop', cancelRun.started.value.jobId, 'cancelled')
    expect(cancelledJob?.failures ?? []).toEqual([])

    await page.getByTestId('crop-clear-files').click()
    await page.getByTestId('crop-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgCircleCrop!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgCircleCrop', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgCircleCrop!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'CROP-1002' } },
    })
    await expect(page.getByTestId('crop-error')).toBeVisible()
  })

  test('threshold exports true binary pixels with manual threshold, explainable Otsu and explicit alpha handling', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/threshold?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgThreshold')
    await expect(page.locator('.toolkit-head h1')).toContainText('B&W Threshold')
    await expect(page.locator('.toolkit-head p')).toContainText(/Binary black\/white/i)
    expect(await page.evaluate(() => window.memejpgThreshold!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'threshold',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        modes: ['manual', 'otsu'],
        thresholdRange: [0, 255],
        binary: true,
        alphaPreserved: true,
      },
    })
    expect(await page.evaluate(() => window.memejpgThreshold!.v1.configure({ mode: 'adaptive', threshold: 999 }))).toMatchObject({
      ok: true,
      value: {
        config: { mode: 'manual', threshold: 255 },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'mode' }),
          expect.objectContaining({ field: 'threshold' }),
        ]),
      },
    })
    await page.evaluate(() => window.memejpgThreshold!.v1.configure({ mode: 'manual', threshold: 128 }))

    const levels = await canvasPngPixels(page, 6, 1, [
      [0, 0, 0, 255],
      [128, 128, 128, 255],
      [129, 129, 129, 255],
      [255, 255, 255, 255],
      [200, 200, 200, 128],
      [10, 20, 30, 0],
    ])
    await page.getByTestId('threshold-file-input').setInputFiles({ name: 'levels.png', mimeType: 'image/png', buffer: levels })
    await page.getByTestId('threshold-process').click()
    await expect(page.getByTestId('threshold-result')).toContainText('levels-threshold.png')
    await expect(page.getByTestId('threshold-summary')).toContainText('Threshold 128')
    await expect(page.getByTestId('threshold-preview')).toBeVisible()
    const manual = await downloadBytes(page, 'threshold-download', /^levels-threshold\.png$/)
    expect(manual.bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(manual.bytes.includes(Buffer.from('tEXt'))).toBe(false)
    expect(manual.bytes.includes(Buffer.from('eXIf'))).toBe(false)
    expect(await sampleImagePixel(page, manual.bytes, 'image/png', 0, 0)).toEqual([0, 0, 0, 255])
    expect(await sampleImagePixel(page, manual.bytes, 'image/png', 1, 0)).toEqual([0, 0, 0, 255])
    expect(await sampleImagePixel(page, manual.bytes, 'image/png', 2, 0)).toEqual([255, 255, 255, 255])
    expect(await sampleImagePixel(page, manual.bytes, 'image/png', 3, 0)).toEqual([255, 255, 255, 255])
    expect(await sampleImagePixel(page, manual.bytes, 'image/png', 4, 0)).toEqual([255, 255, 255, 128])
    expect(await sampleImagePixel(page, manual.bytes, 'image/png', 5, 0)).toEqual([0, 0, 0, 0])

    await page.getByTestId('threshold-clear-files').click()
    const bimodal = await canvasPngPixels(page, 7, 1, [
      [10, 10, 10, 255], [10, 10, 10, 255], [10, 10, 10, 255],
      [200, 200, 200, 255], [200, 200, 200, 255], [200, 200, 200, 255],
      [0, 0, 0, 0],
    ])
    await page.getByTestId('threshold-file-input').setInputFiles({ name: 'bimodal.png', mimeType: 'image/png', buffer: bimodal })
    await page.evaluate(() => window.memejpgThreshold!.v1.configure({ mode: 'otsu', threshold: 1 }))
    const otsuStart = await page.evaluate(() => window.memejpgThreshold!.v1.process())
    expect(otsuStart.ok).toBe(true)
    if (!otsuStart.ok) return
    const otsuJob = await waitForJob(page, 'memejpgThreshold', otsuStart.value.jobId)
    expect(otsuJob?.results?.[0]).toMatchObject({
      name: 'bimodal-threshold.png',
      mode: 'otsu',
      threshold: 10,
      blackPixels: 3,
      whitePixels: 3,
      transparentPixels: 1,
      partialPixels: 0,
      totalPixels: 7,
    })
    const otsu = await downloadBytes(page, 'threshold-download', /^bimodal-threshold\.png$/)
    expect(await sampleImagePixel(page, otsu.bytes, 'image/png', 0, 0)).toEqual([0, 0, 0, 255])
    expect(await sampleImagePixel(page, otsu.bytes, 'image/png', 3, 0)).toEqual([255, 255, 255, 255])
    expect(await sampleImagePixel(page, otsu.bytes, 'image/png', 6, 0)).toEqual([0, 0, 0, 0])

    await page.getByTestId('threshold-clear-files').click()
    const cancelPng = await canvasPng(page, 2000, 2000, '#654321')
    await page.getByTestId('threshold-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: cancelPng })
    const cancelRun = await page.evaluate(async () => {
      const api = window.memejpgThreshold!.v1
      const started = await api.process()
      if (!started.ok) return { started, cancelled: null }
      return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
    })
    expect(cancelRun.started.ok).toBe(true)
    if (!cancelRun.started.ok) return
    expect(cancelRun.cancelled).toEqual({ ok: true, value: { cancelled: true } })
    const cancelledJob = await waitForJob(page, 'memejpgThreshold', cancelRun.started.value.jobId, 'cancelled')
    expect(cancelledJob?.failures ?? []).toEqual([])

    await page.getByTestId('threshold-clear-files').click()
    await page.getByTestId('threshold-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgThreshold!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, 'memejpgThreshold', badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgThreshold!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'THRESH-1002' } },
    })
    await expect(page.getByTestId('threshold-error')).toBeVisible()
  })

  test('colour picker samples two colours, composites transparency on a backdrop, computes WCAG sRGB contrast and copies values', async ({ page }) => {
    test.setTimeout(120_000)
    await page.addInitScript(() => {
      const copied: string[] = []
      Object.defineProperty(window, '__copied', { value: copied, configurable: true })
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (value: string) => { copied.push(value) } },
        configurable: true,
      })
    })
    await page.goto('/tools/color-picker-contrast?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgColorPickerContrast')
    await expect(page.locator('.toolkit-head h1')).toContainText('Colour Contrast')
    await expect(page.locator('.toolkit-head p')).toContainText(/Sample two colours/i)
    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'color-picker-contrast',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['text/plain'] },
        sampling: 'click',
        thresholds: { normalAA: 4.5, normalAAA: 7, largeAA: 3, largeAAA: 4.5 },
      },
    })
    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.configure({ backdrop: 'white', text: '#123', background: '#456', active: 'other' }))).toMatchObject({
      ok: true,
      value: {
        config: { backdrop: '#ffffff', text: '#000000', background: '#ffffff', active: 'text' },
        warnings: expect.arrayContaining([
          expect.objectContaining({ field: 'backdrop' }),
          expect.objectContaining({ field: 'text' }),
          expect.objectContaining({ field: 'background' }),
          expect.objectContaining({ field: 'active' }),
        ]),
      },
    })

    const swatchPixels = Array.from({ length: 1600 }, (_, index) => {
      const x = index % 40
      const y = Math.floor(index / 40)
      if (x < 20 && y < 20) return [0, 0, 0, 255]
      if (x >= 20 && y < 20) return [255, 255, 255, 255]
      if (x < 20 && y >= 20) return [255, 0, 0, 128]
      return [0, 0, 0, 0]
    })
    const swatch = await canvasPngPixels(page, 40, 40, swatchPixels)
    await page.getByTestId('contrast-file-input').setInputFiles({ name: 'swatch.png', mimeType: 'image/png', buffer: swatch })
    await expect(page.getByTestId('contrast-image')).toBeVisible()
    await clickImagePixel(page, 10, 10, 40, 40)
    await page.getByTestId('contrast-target-background').click()
    await clickImagePixel(page, 30, 10, 40, 40)
    await expect(page.getByTestId('contrast-text-hex')).toHaveText('#000000')
    await expect(page.getByTestId('contrast-background-hex')).toHaveText('#ffffff')
    await expect(page.getByTestId('contrast-ratio')).toHaveText('21.00:1')
    await expect(page.getByTestId('contrast-normal-aa')).toContainText('Pass')
    await expect(page.getByTestId('contrast-normal-aaa')).toContainText('Pass')
    await expect(page.getByTestId('contrast-large-aa')).toContainText('Pass')
    await expect(page.getByTestId('contrast-large-aaa')).toContainText('Pass')

    await page.getByTestId('contrast-backdrop').evaluate((element) => {
      const input = element as HTMLInputElement
      input.value = '#123456'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await page.getByTestId('contrast-target-text').click()
    await clickImagePixel(page, 10, 30, 40, 40)
    await expect(page.getByTestId('contrast-text-hex')).toHaveText('#891a2b')
    await expect(page.getByTestId('contrast-text-alpha')).toContainText('a=128')
    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.inspect())).toMatchObject({
      ok: true,
      value: { backdrop: '#123456', text: { hex: '#891a2b', alpha: 128 } },
    })
    await clickImagePixel(page, 30, 30, 40, 40)
    await expect(page.getByTestId('contrast-text-hex')).toHaveText('#123456')
    await expect(page.getByTestId('contrast-text-alpha')).toContainText('a=0')
    await page.getByTestId('contrast-target-background').click()
    await clickImagePixel(page, 30, 30, 40, 40)
    await expect(page.getByTestId('contrast-background-hex')).toHaveText('#123456')
    await expect(page.getByTestId('contrast-background-alpha')).toContainText('a=0')
    await expect(page.getByTestId('contrast-ratio')).toHaveText('1.00:1')
    await expect(page.getByTestId('contrast-normal-aa')).toContainText('Fail')
    await expect(page.getByTestId('contrast-normal-aaa')).toContainText('Fail')
    await expect(page.getByTestId('contrast-large-aa')).toContainText('Fail')
    await expect(page.getByTestId('contrast-large-aaa')).toContainText('Fail')

    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.inspect())).toMatchObject({
      ok: true,
      value: {
        tool: 'color-picker-contrast',
        backdrop: '#123456',
        text: { hex: '#123456', alpha: 0 },
        background: { hex: '#123456', alpha: 0 },
        ratio: 1,
        thresholds: { normalAA: false, normalAAA: false, largeAA: false, largeAAA: false },
      },
    })
    await page.getByTestId('contrast-copy-text').click()
    await page.getByTestId('contrast-copy-background').click()
    await page.getByTestId('contrast-copy-ratio').click()
    expect(await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)).toEqual(['#123456', '#123456', '1.00:1'])

    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.configure({ backdrop: '#000000', text: '#ffffff', background: '#000000', active: 'background' }))).toMatchObject({
      ok: true,
      value: { config: { backdrop: '#000000', text: '#ffffff', background: '#000000', active: 'background' }, warnings: [] },
    })
    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.inspect())).toMatchObject({
      ok: true,
      value: { ratio: 21, thresholds: { normalAA: true, normalAAA: true, largeAA: true, largeAAA: true } },
    })
    const started = await page.evaluate(() => window.memejpgColorPickerContrast!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const job = await waitForJob(page, 'memejpgColorPickerContrast', started.value.jobId)
    expect(job?.results?.[0]).toMatchObject({ tool: 'color-picker-contrast', ratio: 21 })

    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.configure('bad'))).toMatchObject({ ok: false, error: { code: 'CONTRAST-1001' } })
    await page.getByTestId('contrast-clear-files').click()
    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.process())).toMatchObject({ ok: false, error: { code: 'CONTRAST-1006' } })
    await page.getByTestId('contrast-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    await expect(page.getByTestId('contrast-error')).toBeVisible()
    expect(await page.evaluate(() => window.memejpgColorPickerContrast!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'CONTRAST-1002' } },
    })
  })

  test('B9 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['circle-crop', 'Circle Crop', 'memejpgCircleCrop', 'crop', 'CROP'],
      ['threshold', 'B&W Threshold', 'memejpgThreshold', 'threshold', 'THRESH'],
      ['color-picker-contrast', 'Colour Contrast', 'memejpgColorPickerContrast', 'contrast', 'CONTRAST'],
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
          const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown; cancel(x: unknown): unknown } }>)[name].v1
          return { configure: api.configure('bad'), job: api.getJob({}), cancel: api.cancel({ jobId: 'nope' }) }
        }, namespace),
      ).toMatchObject({
        configure: { ok: false, error: { code: `${codePrefix}-1001` } },
        job: { ok: false, error: { code: `${codePrefix}-1001` } },
        cancel: { ok: false, error: { code: `${codePrefix}-1001` } },
      })
      expect(
        await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace),
      ).toMatchObject({ ok: false, error: { code: `${codePrefix}-1006` } })
      await page.getByTestId(`${prefix}-automation-open`).click()
      await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const title of ['Circle Crop', 'B&W Threshold', 'Colour Contrast']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['circle-crop', 'threshold', 'color-picker-contrast']) {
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

  test('B9 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['circle-crop', 'memejpgCircleCrop'],
      ['threshold', 'memejpgThreshold'],
      ['color-picker-contrast', 'memejpgColorPickerContrast'],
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
    await page.goto('/tools/circle-crop?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('圆形/圆角裁切')
    await page.goto('/tools/threshold?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('黑白阈值化')
    await page.goto('/tools/color-picker-contrast?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('取色对比度')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
