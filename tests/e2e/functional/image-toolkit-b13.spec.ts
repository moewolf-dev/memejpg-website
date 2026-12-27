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

async function setControl(page: Page, testId: string, value: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = next
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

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

function checkerboard(size: number, alpha = 255): number[][] {
  const pixels: number[][] = []
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const v = (x + y) % 2 === 0 ? 0 : 255
      pixels.push([v, v, v, alpha])
    }
  }
  return pixels
}

function boxBlurRgb(pixels: number[][], size: number, passes: number): number[][] {
  let current = pixels.map((pixel) => [...pixel])
  for (let pass = 0; pass < passes; pass += 1) {
    const next = current.map((pixel) => [...pixel])
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let sum = 0
        let count = 0
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx
            const ny = y + dy
            if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue
            sum += current[ny * size + nx][0]
            count += 1
          }
        }
        const value = Math.round(sum / count)
        next[y * size + x] = [value, value, value, current[y * size + x][3]]
      }
    }
    current = next
  }
  return current
}

test.describe('B13 image toolkit', () => {
  test('blend-modes exports exact multiply/screen/overlay pixels, base-coordinate alignment and premultiplied alpha', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/blend-modes?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgBlendModes')
    await expect(page.locator('.toolkit-head h1')).toContainText('Two-Image Blend Modes')
    await expect(page.locator('.toolkit-head p')).toContainText(/Blend two local images with multiply, screen or overlay in base coordinates/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not collage or watermark/i)
    expect(await page.evaluate(() => window.memejpgBlendModes!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'blend-modes',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 2, maxFileBytes: 67_108_864 },
        output: { formats: ['image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        modes: ['multiply', 'screen', 'overlay'],
        aligns: ['center', 'top-left', 'bottom-right'],
      },
    })
    expect(await page.evaluate(() => window.memejpgBlendModes!.v1.configure({ mode: 'add', align: 'left' }))).toMatchObject({
      ok: true,
      value: {
        config: { mode: 'multiply', align: 'center' },
        warnings: [expect.objectContaining({ field: 'mode' }), expect.objectContaining({ field: 'align' })],
      },
    })

    const basePixels: number[][] = []
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 4; x += 1) basePixels.push([10 + x * 30 + y * 10, 20 + x * 30 + y * 10, 30 + x * 30 + y * 10, 255])
    }
    const base = await canvasPngPixels(page, 4, 2, basePixels)
    const black2 = await canvasPngPixels(page, 2, 2, Array.from({ length: 4 }, () => [0, 0, 0, 255]))
    await page.getByTestId('blend-file-input').setInputFiles([
      { name: 'base.png', mimeType: 'image/png', buffer: base },
      { name: 'top.png', mimeType: 'image/png', buffer: black2 },
    ])
    await page.getByTestId('blend-mode').selectOption('multiply')
    await page.getByTestId('blend-align').selectOption('center')
    await page.getByTestId('blend-process').click()
    await expect(page.getByTestId('blend-result')).toContainText('base-blended.png')
    await expect(page.getByTestId('blend-summary')).toContainText('multiply · center · (1,0)')
    await expect(page.getByTestId('blend-preview')).toBeVisible()
    const centeredBytes = (await downloadBytes(page, 'blend-download', /^base-blended\.png$/)).bytes
    expect(centeredBytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    const centered = pngPixels(centeredBytes)
    expect([centered.width, centered.height]).toEqual([4, 2])
    expect(pixelAt(centered, 0, 0)).toEqual([10, 20, 30, 255])
    expect(pixelAt(centered, 1, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(centered, 2, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(centered, 3, 0)).toEqual([100, 110, 120, 255])
    expect(pixelAt(centered, 1, 1)).toEqual([0, 0, 0, 255])
    expect(pixelAt(centered, 3, 1)).toEqual([110, 120, 130, 255])

    // Bottom-right alignment on base coordinates: top covers only base columns 2-3.
    await page.evaluate(() => window.memejpgBlendModes!.v1.configure({ align: 'bottom-right' }))
    const shiftedStart = await page.evaluate(() => window.memejpgBlendModes!.v1.process())
    expect(shiftedStart.ok).toBe(true)
    if (!shiftedStart.ok) return
    await waitForJob(page, 'memejpgBlendModes', shiftedStart.value.jobId)
    await expect(page.getByTestId('blend-summary')).toContainText('multiply · bottom-right · (2,0)')
    const shifted = pngPixels((await downloadBytes(page, 'blend-download', /^base-blended\.png$/)).bytes)
    expect(pixelAt(shifted, 1, 0)).toEqual([40, 50, 60, 255])
    expect(pixelAt(shifted, 2, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(shifted, 3, 0)).toEqual([0, 0, 0, 255])

    // Exact opaque formulas on a 1x1 base/top pair.
    const modeBase = await canvasPngPixels(page, 1, 1, [[200, 100, 50, 255]])
    const modeTop = await canvasPngPixels(page, 1, 1, [[100, 200, 255, 255]])
    const expected: Array<[string, number[]]> = [
      ['multiply', [78, 78, 50, 255]],
      ['screen', [222, 222, 255, 255]],
      ['overlay', [188, 157, 100, 255]],
    ]
    for (const [mode, rgba] of expected) {
      await page.getByTestId('blend-clear-files').click()
      await page.getByTestId('blend-file-input').setInputFiles([
        { name: 'mode-base.png', mimeType: 'image/png', buffer: modeBase },
        { name: 'mode-top.png', mimeType: 'image/png', buffer: modeTop },
      ])
      await page.evaluate((value) => window.memejpgBlendModes!.v1.configure({ mode: value, align: 'center' }), mode)
      const started = await page.evaluate(() => window.memejpgBlendModes!.v1.process())
      expect(started.ok).toBe(true)
      if (!started.ok) return
      await waitForJob(page, 'memejpgBlendModes', started.value.jobId)
      const png = pngPixels((await downloadBytes(page, 'blend-download', /^mode-base-blended\.png$/)).bytes)
      expect(pixelAt(png, 0, 0), mode).toEqual(rgba)
    }

    // Transparent backdrop takes top RGB unchanged (no dark halo); semi-transparent over semi-transparent is premultiplied.
    await page.getByTestId('blend-clear-files').click()
    await page.getByTestId('blend-file-input').setInputFiles([
      { name: 'empty.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 1, 1, [[0, 0, 0, 0]]) },
      { name: 'semi.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 1, 1, [[255, 0, 0, 128]]) },
    ])
    await page.evaluate(() => window.memejpgBlendModes!.v1.configure({ mode: 'multiply', align: 'center' }))
    const overEmpty = await page.evaluate(() => window.memejpgBlendModes!.v1.process())
    expect(overEmpty.ok).toBe(true)
    if (!overEmpty.ok) return
    await waitForJob(page, 'memejpgBlendModes', overEmpty.value.jobId)
    const overEmptyPng = pngPixels((await downloadBytes(page, 'blend-download', /^empty-blended\.png$/)).bytes)
    expect(pixelAt(overEmptyPng, 0, 0)).toEqual([255, 0, 0, 128])

    await page.getByTestId('blend-clear-files').click()
    await page.getByTestId('blend-file-input').setInputFiles([
      { name: 'semi-base.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 1, 1, [[255, 0, 0, 128]]) },
      { name: 'semi-top.png', mimeType: 'image/png', buffer: await canvasPngPixels(page, 1, 1, [[0, 255, 0, 128]]) },
    ])
    await page.evaluate(() => window.memejpgBlendModes!.v1.configure({ mode: 'screen', align: 'center' }))
    const bothSemi = await page.evaluate(() => window.memejpgBlendModes!.v1.process())
    expect(bothSemi.ok).toBe(true)
    if (!bothSemi.ok) return
    await waitForJob(page, 'memejpgBlendModes', bothSemi.value.jobId)
    const bothSemiPng = pngPixels((await downloadBytes(page, 'blend-download', /^semi-base-blended\.png$/)).bytes)
    expect(pixelAt(bothSemiPng, 0, 0)).toEqual([170, 170, 0, 192])

    await page.getByTestId('blend-clear-files').click()
    await page.getByTestId('blend-file-input').setInputFiles({ name: 'solo.png', mimeType: 'image/png', buffer: modeBase })
    expect(await page.evaluate(() => window.memejpgBlendModes!.v1.process())).toMatchObject({ ok: false, error: { code: 'BLEND-1006' } })
  })

  test('sprite-split extracts explicit non-grid JSON frames as exact PNG ZIP entries and rejects unsafe or out-of-bounds tables', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/sprite-split?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgSpriteSplit')
    await expect(page.locator('.toolkit-head h1')).toContainText('Sprite Sheet Frame Splitter')
    await expect(page.locator('.toolkit-head p')).toContainText(/strict JSON frame list/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/no grid or external URLs/i)
    expect(await page.evaluate(() => window.memejpgSpriteSplit!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'sprite-split',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: 67_108_864 },
        output: { formats: ['application/zip', 'image/png'], maxPixels: 16_777_216, maxEdge: 8192 },
        maxFrames: 128,
        validatesBoundsDuplicatesAndNames: true,
        externalUrls: false,
      },
    })
    expect(await page.evaluate(() => window.memejpgSpriteSplit!.v1.configure({ frames: [{ name: '../evil', x: 0, y: 0, w: 1, h: 1 }] }))).toMatchObject({
      ok: true,
      value: { config: { frames: [] }, warnings: [expect.objectContaining({ field: 'frames' })] },
    })

    const sheetPixels: number[][] = []
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) spriteSheetCell(sheetPixels, x, y)
    }
    const sheet = await canvasPngPixels(page, 4, 4, sheetPixels)
    await page.getByTestId('sprite-file-input').setInputFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: sheet })
    await page.getByTestId('sprite-json').fill(JSON.stringify({
      frames: [
        { name: 'hero', x: 1, y: 1, w: 2, h: 2 },
        { name: 'gem.png', x: 2, y: 0, w: 2, h: 2 },
      ],
    }))
    await page.getByTestId('sprite-process').click()
    await expect(page.getByTestId('sprite-result')).toContainText('sheet-sprites.zip')
    await expect(page.getByTestId('sprite-summary')).toContainText('2 PNG · 4×4')
    const zip = await downloadBytes(page, 'sprite-download', /^sheet-sprites\.zip$/)
    const entries = unzipSync(new Uint8Array(zip.bytes))
    expect(Object.keys(entries).sort()).toEqual(['gem.png', 'hero.png'])
    expect(Object.keys(entries).some((name) => name.includes('/') || name.endsWith('.ico') || name.endsWith('.json'))).toBe(false)
    const hero = pngPixels(Buffer.from(entries['hero.png']))
    expect([hero.width, hero.height]).toEqual([2, 2])
    expect(pixelAt(hero, 0, 0)).toEqual([30, 40, 30, 255])
    expect(pixelAt(hero, 1, 0)).toEqual([60, 40, 45, 255])
    expect(pixelAt(hero, 0, 1)).toEqual([30, 80, 45, 255])
    expect(pixelAt(hero, 1, 1)).toEqual([60, 80, 60, 255])
    const gem = pngPixels(Buffer.from(entries['gem.png']))
    expect([gem.width, gem.height]).toEqual([2, 2])
    expect(pixelAt(gem, 0, 0)).toEqual([60, 0, 30, 255])
    expect(pixelAt(gem, 1, 0)).toEqual([90, 0, 45, 255])
    expect(pixelAt(gem, 1, 1)).toEqual([0, 0, 0, 0])
    expect(Buffer.from(entries['hero.png']).includes(Buffer.from('tEXt'))).toBe(false)

    // Reject root URL fields, duplicate outputs and dangerous names via strict schema.
    for (const bad of [
      JSON.stringify({ frames: [{ name: 'idle', x: 0, y: 0, w: 1, h: 1 }], image: 'https://example.com/sheet.png' }),
      JSON.stringify({ frames: [{ name: 'a.png', x: 0, y: 0, w: 1, h: 1 }, { name: 'A', x: 1, y: 0, w: 1, h: 1 }] }),
      JSON.stringify({ frames: [{ name: '../evil', x: 0, y: 0, w: 1, h: 1 }] }),
      JSON.stringify({ frames: [{ name: 'idle', x: 0, y: 0, w: 1, h: 1, url: 'https://example.com/a.png' }] }),
    ]) {
      await page.getByTestId('sprite-json').fill(bad)
      const started = await page.evaluate(() => window.memejpgSpriteSplit!.v1.process())
      expect(started.ok).toBe(true)
      if (!started.ok) return
      await waitForJob(page, 'memejpgSpriteSplit', started.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgSpriteSplit!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SPRITE-1010' } } })
      await expect(page.getByTestId('sprite-error')).toBeVisible()
    }

    // Valid schema but a frame outside the 4x4 sheet.
    await page.getByTestId('sprite-json').fill(JSON.stringify({ frames: [{ name: 'edge', x: 3, y: 0, w: 2, h: 1 }] }))
    const outOfBounds = await page.evaluate(() => window.memejpgSpriteSplit!.v1.process())
    expect(outOfBounds.ok).toBe(true)
    if (!outOfBounds.ok) return
    await waitForJob(page, 'memejpgSpriteSplit', outOfBounds.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgSpriteSplit!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SPRITE-1009' } } })
    await expect(page.getByTestId('sprite-error')).toBeVisible()

    const job = await readJob(page, 'memejpgSpriteSplit', outOfBounds.value.jobId)
    expect(job?.failures?.[0]).toMatchObject({ code: 'SPRITE-1009' })
  })

  test('blur-detect ranks sharp vs blurred synthetic images, exposes transparent pixels and downloads sorted JSON report only', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/blur-detect?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgBlurDetect')
    await expect(page.locator('.toolkit-head h1')).toContainText('Batch Blur Detector')
    await expect(page.locator('.toolkit-head p')).toContainText(/Batch relative Laplacian-variance blur screening/i)
    await expect(page.locator('.toolkit-head p')).toContainText(/not a guarantee of perceived sharpness/i)
    expect(await page.evaluate(() => window.memejpgBlurDetect!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'blur-detect',
        input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 20, maxFileBytes: 67_108_864 },
        output: { formats: ['application/json'], maxPixels: 16_777_216, maxEdge: 8192 },
        thresholdRange: [0, 100000],
        sampleEdge: 256,
        algorithm: 'rec709-luma-4-neighbor-laplacian-variance',
        alphaSemantics: 'alpha=0 ignored; alpha>0 visible',
        exportsReport: 'blur-report.json',
      },
    })
    expect(await page.evaluate(() => window.memejpgBlurDetect!.v1.configure({ threshold: 999999 }))).toMatchObject({
      ok: true,
      value: { config: { threshold: 100000 }, warnings: [expect.objectContaining({ field: 'threshold' })] },
    })
    expect(await page.evaluate(() => window.memejpgBlurDetect!.v1.configure({ threshold: -5 }))).toMatchObject({
      ok: true,
      value: { config: { threshold: 0 }, warnings: [expect.objectContaining({ field: 'threshold' })] },
    })
    expect(await page.evaluate(() => window.memejpgBlurDetect!.v1.configure({ threshold: 'bad' }))).toMatchObject({
      ok: true,
      value: { config: { threshold: 0 }, warnings: [expect.objectContaining({ field: 'threshold' })] },
    })

    const sharpPixels = checkerboard(16)
    const sharp = await canvasPngPixels(page, 16, 16, sharpPixels)
    const blurred = await canvasPngPixels(page, 16, 16, boxBlurRgb(sharpPixels, 16, 2))
    const semi = await canvasPngPixels(page, 8, 8, checkerboard(8, 128))
    const transparent = await canvasPngPixels(page, 4, 4, Array.from({ length: 16 }, () => [0, 0, 0, 0]))
    await page.getByTestId('blur-file-input').setInputFiles([
      { name: 'sharp.png', mimeType: 'image/png', buffer: sharp },
      { name: 'blurred.png', mimeType: 'image/png', buffer: blurred },
      { name: 'semi.png', mimeType: 'image/png', buffer: semi },
      { name: 'transparent.png', mimeType: 'image/png', buffer: transparent },
    ])
    await setControl(page, 'blur-threshold', '1000')
    await page.getByTestId('blur-process').click()
    await expect(page.getByTestId('blur-summary')).toContainText('1 blurred · 2 sharp · 1 transparent · 0 failed')
    await expect(page.getByTestId('blur-row-0')).toContainText('transparent.png')
    await expect(page.getByTestId('blur-row-0')).toContainText('0.00')
    await expect(page.getByTestId('blur-row-1')).toContainText('blurred.png')
    await expect(page.getByTestId('blur-row-1')).toContainText('101.84')
    await expect(page.getByTestId('blur-row-2')).toContainText('sharp.png')
    await expect(page.getByTestId('blur-row-2')).toContainText('1040400.00')
    await expect(page.getByTestId('blur-row-3')).toContainText('semi.png')
    await expect(page.getByTestId('blur-row-3')).toContainText('Sharp')

    const report = JSON.parse((await downloadBytes(page, 'blur-download-report', /^blur-report\.json$/)).bytes.toString('utf8')) as {
      tool: string
      version: string
      threshold: number
      sampleEdge: number
      algorithm: string
      alphaSemantics: string
      notice: string
      summary: Record<string, number>
      files: Array<Record<string, unknown>>
      failures: Array<Record<string, unknown>>
    }
    expect(report).toMatchObject({
      tool: 'blur-detect',
      version: '1.0',
      threshold: 1000,
      sampleEdge: 256,
      algorithm: 'rec709-luma-4-neighbor-laplacian-variance',
      alphaSemantics: 'alpha=0 ignored; alpha>0 visible',
      summary: { processed: 4, blurred: 1, sharp: 2, transparent: 1, failed: 0 },
      failures: [],
    })
    expect(report.notice).toContain('does not guarantee human-perceived sharpness')
    expect(report.files.map((file) => [file.rank, file.file, file.score, file.kind])).toEqual([
      [1, 'transparent.png', 0, 'transparent'],
      [2, 'blurred.png', 101.8421, 'blurred'],
      [3, 'sharp.png', 1040400, 'sharp'],
      [4, 'semi.png', 1040400, 'sharp'],
    ])
    expect(report.files[0]).toMatchObject({ transparentPixels: 16, visiblePixels: 0, blurred: false, validNeighborhoods: 0 })
    expect(report.files[1]).toMatchObject({ validNeighborhoods: 196, sampleWidth: 16, sampleHeight: 16, blurred: true })
    expect(report.files[3]).toMatchObject({ partialPixels: 64, visiblePixels: 64 })

    // Reproducible threshold boundary on the same blurred image: 101.8421 < 1000 but >= 50.
    await page.getByTestId('blur-clear-files').click()
    await page.evaluate(() => window.memejpgBlurDetect!.v1.configure({ threshold: 50 }))
    await page.getByTestId('blur-file-input').setInputFiles({ name: 'blurred.png', mimeType: 'image/png', buffer: blurred })
    const boundaryStart = await page.evaluate(() => window.memejpgBlurDetect!.v1.process())
    expect(boundaryStart.ok).toBe(true)
    if (!boundaryStart.ok) return
    const boundaryJob = await waitForJob(page, 'memejpgBlurDetect', boundaryStart.value.jobId)
    expect(boundaryJob?.results?.[0]).toMatchObject({ name: 'blurred.png', score: 101.8421, threshold: 50, blurred: false, kind: 'sharp' })
    await expect(page.getByTestId('blur-summary')).toContainText('0 blurred · 1 sharp · 0 transparent · 0 failed')

    // Corrupt file becomes a failure row/report failure without touching sources.
    await page.getByTestId('blur-clear-files').click()
    await page.evaluate(() => window.memejpgBlurDetect!.v1.configure({ threshold: 1000 }))
    await page.getByTestId('blur-file-input').setInputFiles([
      { name: 'sharp.png', mimeType: 'image/png', buffer: sharp },
      { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') },
    ])
    await page.getByTestId('blur-process').click()
    await expect(page.getByTestId('blur-summary')).toContainText('0 blurred · 1 sharp · 0 transparent · 1 failed')
    await expect(page.getByTestId('blur-error')).toBeVisible()
    expect(await page.evaluate(() => window.memejpgBlurDetect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'FOCUS-1002' } } })
    await expect(page.getByTestId('blur-file-count')).toContainText('2')
    const failReport = JSON.parse((await downloadBytes(page, 'blur-download-report', /^blur-report\.json$/)).bytes.toString('utf8')) as {
      summary: Record<string, number>
      files: Array<{ file: string }>
      failures: Array<Record<string, unknown>>
    }
    expect(failReport.summary).toEqual({ processed: 1, blurred: 0, sharp: 1, transparent: 0, failed: 1 })
    expect(failReport.files.map((file) => file.file)).toEqual(['sharp.png'])
    expect(failReport.failures[0]).toMatchObject({ file: 'broken.png', code: 'FOCUS-1002' })
  })

  test('B13 tools reject oversized files and honour cancellation', async ({ page }) => {
    test.setTimeout(210_000)
    const oversized = Buffer.alloc(64 * 1024 * 1024 + 1, 0)
    const oversizedPng = join(tmpdir(), `b13-oversized-${process.pid}.png`)
    const smallTopPng = join(tmpdir(), `b13-top-${process.pid}.png`)
    writeFileSync(oversizedPng, oversized)
    try {
      await page.goto('/tools/blend-modes?lang=en', { waitUntil: 'domcontentloaded' })
      writeFileSync(smallTopPng, await canvasPng(page, 2, 2, '#000000'))
      await waitForApi(page, 'memejpgBlendModes')
      await page.getByTestId('blend-file-input').setInputFiles([oversizedPng, smallTopPng])
      const bigBlend = await page.evaluate(() => window.memejpgBlendModes!.v1.process())
      expect(bigBlend.ok).toBe(true)
      if (!bigBlend.ok) return
      await waitForJob(page, 'memejpgBlendModes', bigBlend.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgBlendModes!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'BLEND-1004' } } })
      await page.getByTestId('blend-clear-files').click()
      const largeBlend = await canvasPng(page, 1000, 1000, '#ff0000')
      await page.getByTestId('blend-file-input').setInputFiles([
        { name: 'base.png', mimeType: 'image/png', buffer: largeBlend },
        { name: 'top.png', mimeType: 'image/png', buffer: await canvasPng(page, 1000, 1000, '#0000ff') },
      ])
      const cancelBlend = await page.evaluate(async () => {
        const api = window.memejpgBlendModes!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelBlend).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelBlend.started.ok) return
      await waitForJob(page, 'memejpgBlendModes', cancelBlend.started.value.jobId, 'cancelled')

      await page.goto('/tools/sprite-split?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgSpriteSplit')
      await page.getByTestId('sprite-json').fill(JSON.stringify({ frames: [{ name: 'all', x: 0, y: 0, w: 2, h: 2 }] }))
      await page.getByTestId('sprite-file-input').setInputFiles(oversizedPng)
      const bigSprite = await page.evaluate(() => window.memejpgSpriteSplit!.v1.process())
      expect(bigSprite.ok).toBe(true)
      if (!bigSprite.ok) return
      await waitForJob(page, 'memejpgSpriteSplit', bigSprite.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgSpriteSplit!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SPRITE-1004' } } })
      await page.getByTestId('sprite-clear-files').click()
      await page.getByTestId('sprite-json').fill(JSON.stringify({ frames: [{ name: 'cancel', x: 0, y: 0, w: 1000, h: 1000 }] }))
      await page.getByTestId('sprite-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: largeBlend })
      const cancelSprite = await page.evaluate(async () => {
        const api = window.memejpgSpriteSplit!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelSprite).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelSprite.started.ok) return
      await waitForJob(page, 'memejpgSpriteSplit', cancelSprite.started.value.jobId, 'cancelled')

      await page.goto('/tools/blur-detect?lang=en', { waitUntil: 'domcontentloaded' })
      await waitForApi(page, 'memejpgBlurDetect')
      await page.getByTestId('blur-file-input').setInputFiles(oversizedPng)
      const bigBlur = await page.evaluate(() => window.memejpgBlurDetect!.v1.process())
      expect(bigBlur.ok).toBe(true)
      if (!bigBlur.ok) return
      await waitForJob(page, 'memejpgBlurDetect', bigBlur.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgBlurDetect!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'FOCUS-1004' } } })
      await page.getByTestId('blur-clear-files').click()
      await page.getByTestId('blur-file-input').setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: largeBlend })
      const cancelBlur = await page.evaluate(async () => {
        const api = window.memejpgBlurDetect!.v1
        const started = await api.process()
        if (!started.ok) return { started, cancelled: null }
        return { started, cancelled: api.cancel({ jobId: started.value.jobId }) }
      })
      expect(cancelBlur).toMatchObject({ started: { ok: true }, cancelled: { ok: true, value: { cancelled: true } } })
      if (!cancelBlur.started.ok) return
      await waitForJob(page, 'memejpgBlurDetect', cancelBlur.started.value.jobId, 'cancelled')
    } finally {
      unlinkSync(oversizedPng)
      unlinkSync(smallTopPng)
    }
  })

  test('B13 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['blend-modes', 'Two-Image Blend Modes', 'memejpgBlendModes', 'blend', 'BLEND'],
      ['sprite-split', 'Sprite Sheet Frame Splitter', 'memejpgSpriteSplit', 'sprite', 'SPRITE'],
      ['blur-detect', 'Batch Blur Detector', 'memejpgBlurDetect', 'blur', 'FOCUS'],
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
    for (const title of ['Two-Image Blend Modes', 'Sprite Sheet Frame Splitter', 'Batch Blur Detector']) {
      await expect(page.getByRole('link', { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['blend-modes', 'sprite-split', 'blur-detect']) {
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

  test('B13 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['blend-modes', 'memejpgBlendModes'],
      ['sprite-split', 'memejpgSpriteSplit'],
      ['blur-detect', 'memejpgBlurDetect'],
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
    await page.goto('/tools/blend-modes?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('两图混合模式')
    await page.goto('/tools/sprite-split?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('精灵表按帧表拆分')
    await page.goto('/tools/blur-detect?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('批量失焦筛选')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})

function spriteSheetCell(out: number[][], x: number, y: number): void {
  out.push(x === 3 && y === 1 ? [0, 0, 0, 0] : [x * 30, y * 40, (x + y) * 15, 255])
}
