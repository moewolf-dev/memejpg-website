import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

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
    .poll(async () => page.evaluate((name) => Boolean((window as unknown as Record<string, { v1?: unknown }>)[name]?.v1), apiName), {
      timeout: 10_000,
    })
    .toBe(true)
}

async function canvasPng(page: Page, width: number, height: number, kind = 'red'): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, kind }: { width: number; height: number; kind: string }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = kind === 'blue' ? '#0000ff' : '#ff0000'
      ctx.fillRect(0, 0, width, height)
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

// ------------------------------------------------------------------ synthetic ICC/containers

function u16be(value: number): number[] {
  return [(value >>> 8) & 255, value & 255]
}
function u16le(value: number): number[] {
  return [value & 255, (value >>> 8) & 255]
}
function u32be(value: number): number[] {
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]
}
function u32le(value: number): number[] {
  return [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255]
}
function ascii(text: string): number[] {
  return Array.from(text).map((char) => char.charCodeAt(0))
}
function fixed(value: number): number[] {
  return u32be(Math.round(value * 65536) >>> 0)
}
function pngChunk(type: string, data: number[]): number[] {
  return [...u32be(data.length), ...ascii(type), ...data, 0, 0, 0, 0]
}

function buildIcc(description: string, options: { declaredSize?: number; copyright?: string } = {}): Buffer {
  const descText = [...ascii('desc'), ...u32be(0), ...u32be(description.length + 1), ...ascii(description), 0]
  const cprtText = [...ascii('desc'), ...u32be(0), ...u32be((options.copyright ?? 'Copyright 2026').length + 1), ...ascii(options.copyright ?? 'Copyright 2026'), 0]
  const wtpt = [...ascii('XYZ '), ...u32be(0), ...fixed(0.9505), ...fixed(1), ...fixed(1.089)]
  const tags = [
    { sig: 'desc', data: descText },
    { sig: 'cprt', data: cprtText },
    { sig: 'wtpt', data: wtpt },
  ]
  const header = new Uint8Array(128)
  let offset = 128 + 4 + tags.length * 12
  const table: number[] = [...u32be(tags.length)]
  const payload: number[] = []
  for (const tag of tags) {
    table.push(...ascii(tag.sig), ...u32be(offset), ...u32be(tag.data.length))
    payload.push(...tag.data)
    offset += tag.data.length
  }
  header.set(u32be(options.declaredSize ?? offset), 0)
  header[8] = 4
  header[9] = 3 << 4
  header.set(ascii('mntr'), 12)
  header.set(ascii('RGB '), 16)
  header.set(ascii('XYZ '), 20)
  header.set(u16be(2026), 24)
  header.set(u16be(12), 26)
  header.set(u16be(26), 28)
  header.set(u16be(10), 30)
  header.set(u16be(20), 32)
  header.set(u16be(30), 34)
  header.set(ascii('acsp'), 36)
  header.set(ascii('APPL'), 40)
  header.set(u32be(1), 64)
  return Buffer.from([...header, ...table, ...payload])
}

function jpegWithIcc(profile: Buffer, chunkSize = 24, marker = ''): Buffer {
  const chunks: number[] = []
  let offset = 0
  let seq = 1
  const total = Math.ceil(profile.length / chunkSize)
  while (offset < profile.length) {
    const part = profile.subarray(offset, offset + chunkSize)
    const payload = [...ascii('ICC_PROFILE\0'), seq, total, ...part]
    chunks.push(0xff, 0xe2, ...u16be(payload.length + 2), ...payload)
    offset += chunkSize
    seq += 1
  }
  return Buffer.from([0xff, 0xd8, ...chunks, ...(marker ? [...ascii(marker)] : []), 0xff, 0xd9])
}

function pngWithIcc(png: Buffer, profile: Buffer): Buffer {
  const compressed = [...deflateSync(profile)]
  const iccp = pngChunk('iCCP', [...ascii('Test Profile'), 0, 0, ...compressed])
  const iend = png.lastIndexOf(Buffer.from('IEND')) - 4
  return Buffer.concat([png.subarray(0, iend), Buffer.from(iccp), png.subarray(iend)])
}

function webpWithIcc(profile: Buffer): Buffer {
  const riffChunk = (type: string, data: number[]) => {
    const pad = data.length % 2 ? [0] : []
    return [...ascii(type), ...u32le(data.length), ...data, ...pad]
  }
  const body = [...ascii('WEBP'), ...riffChunk('VP8X', new Array(10).fill(0)), ...riffChunk('ICCP', Array.from(profile))]
  return Buffer.from([...ascii('RIFF'), ...u32le(body.length), ...body])
}

// ------------------------------------------------------------------ synthetic GIF/APNG

function lzwLiteral(indices: number[], minCodeSize: number): number[] {
  const clear = 1 << minCodeSize
  const end = clear + 1
  const size = minCodeSize + 1
  const codes = [clear]
  for (const value of indices) codes.push(value, clear)
  codes.push(end)
  const out: number[] = []
  let acc = 0
  let bits = 0
  for (const code of codes) {
    acc |= code << bits
    bits += size
    while (bits >= 8) {
      out.push(acc & 255)
      acc >>>= 8
      bits -= 8
    }
  }
  if (bits > 0) out.push(acc & 255)
  return out
}

function gifSubBlocks(data: number[]): number[] {
  const out: number[] = []
  for (let offset = 0; offset < data.length; offset += 255) {
    const part = data.slice(offset, offset + 255)
    out.push(part.length, ...part)
  }
  out.push(0)
  return out
}

interface GifFrameSpec {
  left: number
  top: number
  width: number
  height: number
  indices: number[]
  delayCs: number
  disposal: number
  transparentIndex?: number
}

/** 4-colour palette: 0 black, 1 red, 2 green, 3 blue. */
function buildGif(width: number, height: number, frames: GifFrameSpec[]): Buffer {
  const b: number[] = [...ascii('GIF89a'), ...u16le(width), ...u16le(height), 0x81, 0, 0, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]
  for (const frame of frames) {
    const transparent = frame.transparentIndex !== undefined
    b.push(
      0x21, 0xf9, 4, (frame.disposal << 2) | (transparent ? 1 : 0),
      ...u16le(frame.delayCs), transparent ? frame.transparentIndex! : 0, 0,
      0x2c, ...u16le(frame.left), ...u16le(frame.top), ...u16le(frame.width), ...u16le(frame.height), 0,
      2, ...gifSubBlocks(lzwLiteral(frame.indices, 2)),
    )
  }
  b.push(0x3b)
  return Buffer.from(b)
}

interface ApngFrameSpec {
  x: number
  y: number
  width: number
  height: number
  pixels: number[][]
  delayNum: number
  delayDen: number
  dispose: number
  blend: number
}

function rgbaScanlines(width: number, height: number, pixels: number[][]): number[] {
  const raw: number[] = []
  for (let y = 0; y < height; y += 1) {
    raw.push(0)
    for (let x = 0; x < width; x += 1) raw.push(...pixels[y * width + x])
  }
  return raw
}

function buildApng(width: number, height: number, frames: ApngFrameSpec[]): Buffer {
  let seq = 0
  const chunks: number[] = [
    ...pngChunk('IHDR', [...u32be(width), ...u32be(height), 8, 6, 0, 0, 0]),
    ...pngChunk('acTL', [...u32be(frames.length), ...u32be(1)]),
  ]
  let first = true
  for (const frame of frames) {
    chunks.push(
      ...pngChunk('fcTL', [
        ...u32be(seq++), ...u32be(frame.width), ...u32be(frame.height), ...u32be(frame.x), ...u32be(frame.y),
        ...u16be(frame.delayNum), ...u16be(frame.delayDen), frame.dispose, frame.blend,
      ]),
    )
    const compressed = Array.from(deflateSync(Buffer.from(rgbaScanlines(frame.width, frame.height, frame.pixels))))
    if (first) chunks.push(...pngChunk('IDAT', compressed))
    else chunks.push(...pngChunk('fdAT', [...u32be(seq++), ...compressed]))
    first = false
  }
  chunks.push(...pngChunk('IEND', []))
  return Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunks])
}

test.describe('B4 image toolkit', () => {
  test('ICC viewer inspects JPEG/PNG/WebP profiles, reports truncation and limits, and downloads JSON read-only reports', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/tools/icc-viewer?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgIccViewer')
    await expect(page.locator('.toolkit-head h1')).toContainText('ICC Profile Viewer')
    await expect(page.locator('.tk-note')).toContainText(/read-only/i)
    await expect(page.locator('.tk-note')).toContainText(/no gamut/i)
    expect(await page.evaluate(() => window.memejpgIccViewer!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'icc-viewer',
        readOnly: true,
        input: { formats: ['JPEG', 'PNG', 'WebP'], maxFiles: 1, maxProfileBytes: 1048576 },
        output: { formats: ['application/json'] },
      },
    })

    // JPEG with a multi-segment ICC profile.
    const profile = buildIcc('Studio Display', { copyright: 'Copyright 2026' })
    const jpeg = jpegWithIcc(profile, 24)
    await page.getByTestId('icc-file-input').setInputFiles({ name: 'display.jpg', mimeType: 'image/jpeg', buffer: jpeg })
    await expect(page.getByTestId('icc-file-count')).toContainText('1')
    await page.getByTestId('icc-process').click()
    await expect(page.getByTestId('icc-result')).toContainText('JPEG · profile found')
    await expect(page.getByTestId('icc-profile-table')).toContainText('Studio Display')
    await expect(page.getByTestId('icc-profile-table')).toContainText('Copyright 2026')
    await expect(page.getByTestId('icc-profile-table')).toContainText('4.3.0')
    await expect(page.getByTestId('icc-profile-table')).toContainText('mntr')
    await expect(page.getByTestId('icc-profile-table')).toContainText('RGB')
    await expect(page.getByTestId('icc-profile-table')).toContainText('XYZ')
    await expect(page.getByTestId('icc-profile-table')).toContainText('Relative colorimetric')
    const jpegReport = await downloadBytes(page, 'icc-download', /^display-icc\.json$/)
    const parsedJpeg = JSON.parse(jpegReport.bytes.toString('utf8'))
    expect(parsedJpeg).toMatchObject({
      tool: 'icc-viewer',
      readOnly: true,
      inputFormat: 'jpeg',
      hasProfile: true,
      warnings: [],
      profile: {
        description: 'Studio Display',
        copyright: 'Copyright 2026',
        version: '4.3.0',
        deviceClass: 'mntr',
        colorSpace: 'RGB',
        pcs: 'XYZ',
        platform: 'APPL',
        renderingIntent: 1,
        truncated: false,
      },
    })
    expect(parsedJpeg.profile.tags.map((tag: { signature: string }) => tag.signature).sort()).toEqual(['cprt', 'desc', 'wtpt'])

    // PNG iCCP requires zlib inflation in the browser.
    const plainPng = await canvasPng(page, 8, 8)
    const pngProfile = buildIcc('PNG Profile')
    const png = pngWithIcc(plainPng, pngProfile)
    await page.getByTestId('icc-file-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png })
    const started = await page.evaluate(() => window.memejpgIccViewer!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgIccViewer!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({
        ok: true,
        value: {
          status: 'succeeded',
          failed: 0,
          results: [
            {
              name: 'photo-icc.json',
              mime: 'application/json',
              inputFormat: 'png',
              hasProfile: true,
              description: 'PNG Profile',
              truncated: false,
            },
          ],
        },
      })
    await expect(page.getByTestId('icc-result')).toContainText('PNG · profile found')
    await expect(page.getByTestId('icc-profile-table')).toContainText('PNG Profile')
    const pngReport = await downloadBytes(page, 'icc-download', /^photo-icc\.json$/)
    expect(JSON.parse(pngReport.bytes.toString('utf8'))).toMatchObject({ inputFormat: 'png', profile: { description: 'PNG Profile' } })

    // WebP ICCP container.
    const webp = webpWithIcc(buildIcc('WebP Profile'))
    await page.getByTestId('icc-file-input').setInputFiles({ name: 'photo.webp', mimeType: 'image/webp', buffer: webp })
    await page.getByTestId('icc-process').click()
    await expect(page.getByTestId('icc-result')).toContainText('WEBP · profile found')
    await expect(page.getByTestId('icc-profile-table')).toContainText('WebP Profile')

    // Truncated profile: declared size larger than actual bytes, parsed leniently.
    const truncatedJpeg = jpegWithIcc(buildIcc('Truncated Profile', { declaredSize: 4096 }), 24)
    await page.getByTestId('icc-file-input').setInputFiles({ name: 'cut.jpg', mimeType: 'image/jpeg', buffer: truncatedJpeg })
    await page.getByTestId('icc-process').click()
    await expect(page.getByTestId('icc-profile-table')).toContainText('Truncated Profile')
    await expect(page.getByTestId('icc-profile-table')).toContainText('Yes')
    await expect(page.getByTestId('icc-warnings')).toContainText('truncated-profile')
    const cutReport = await downloadBytes(page, 'icc-download', /^cut-icc\.json$/)
    expect(JSON.parse(cutReport.bytes.toString('utf8'))).toMatchObject({
      hasProfile: true,
      profile: { declaredBytes: 4096, truncated: true },
      warnings: expect.arrayContaining(['truncated-profile']),
    })

    // File without an embedded ICC profile is reported honestly, not invented.
    await page.getByTestId('icc-file-input').setInputFiles({ name: 'plain.png', mimeType: 'image/png', buffer: plainPng })
    await page.getByTestId('icc-process').click()
    await expect(page.getByTestId('icc-result')).toContainText('PNG · no profile found')
    await expect(page.getByTestId('icc-no-profile')).toBeVisible()
    const plainReport = await downloadBytes(page, 'icc-download', /^plain-icc\.json$/)
    expect(JSON.parse(plainReport.bytes.toString('utf8'))).toMatchObject({ inputFormat: 'png', hasProfile: false, profile: null })

    // Profile length limit is enforced (1 MiB).
    const huge = Buffer.alloc(1024 * 1024 + 1, 1)
    huge.set(u32be(huge.length), 0)
    huge.set(ascii('acsp'), 36)
    const oversizedJpeg = jpegWithIcc(huge, 60000)
    await page.getByTestId('icc-file-input').setInputFiles({ name: 'huge.jpg', mimeType: 'image/jpeg', buffer: oversizedJpeg })
    const oversizeStart = await page.evaluate(() => window.memejpgIccViewer!.v1.process())
    expect(oversizeStart.ok).toBe(true)
    if (!oversizeStart.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgIccViewer!.v1.getJob({ jobId }), oversizeStart.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'failed', failures: [{ code: 'ICC-1004' }] } })
    await expect(page.getByTestId('icc-error')).toBeVisible()
  })

  test('color replace honours sRGB tolerance, preserves alpha, skips transparent pixels and downloads PNG', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/color-replace?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgColorReplace')
    await expect(page.locator('.toolkit-head h1')).toContainText('Replace Color with Tolerance')
    expect(await page.evaluate(() => window.memejpgColorReplace!.v1.capabilities())).toMatchObject({
      ok: true,
      value: { tool: 'color-replace', metric: 'euclidean-srgb', toleranceRange: [0, 100], output: { formats: ['image/png'] } },
    })

    const pixels = [
      [255, 0, 0, 255],
      [255, 0, 30, 255],
      [255, 0, 44, 255],
      [255, 0, 45, 255],
      [0, 0, 255, 255],
      [255, 0, 0, 128],
      [255, 0, 0, 0],
      [240, 20, 0, 255],
    ]
    const source = await canvasPngPixels(page, 8, 1, pixels)
    await page.getByTestId('replace-file-input').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: source })
    await expect(page.getByTestId('replace-file-count')).toContainText('1')
    expect(
      await page.evaluate(() =>
        window.memejpgColorReplace!.v1.configure({ target: '#ff0000', replacement: '#00ff00', tolerance: 10 }),
      ),
    ).toMatchObject({ ok: true, value: { config: { target: '#ff0000', replacement: '#00ff00', tolerance: 10 } } })
    await expect(page.getByTestId('replace-target')).toHaveValue('#ff0000')
    await expect(page.getByTestId('replace-replacement')).toHaveValue('#00ff00')
    await expect(page.getByTestId('replace-tolerance')).toHaveValue('10')

    await page.getByTestId('replace-process').click()
    await expect(page.getByTestId('replace-result')).toContainText('sample-replaced.png')
    await expect(page.getByTestId('replace-summary')).toContainText('5 of 8 pixels')
    await expect(page.getByTestId('replace-preview')).toBeVisible()
    const tenth = await downloadBytes(page, 'replace-download', /^sample-replaced\.png$/)
    expect(tenth.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    const expected10 = [
      [0, 255, 0, 255],
      [0, 255, 0, 255],
      [0, 255, 0, 255],
      [255, 0, 45, 255],
      [0, 0, 255, 255],
      [0, 255, 0, 128],
      [255, 0, 0, 0],
      [0, 255, 0, 255],
    ]
    for (let x = 0; x < expected10.length; x += 1) {
      if (x === 6) continue
      expect(await samplePngPixel(page, tenth.bytes, x, 0)).toEqual(expected10[x])
    }
    // Fully transparent source pixels stay transparent (canvas normalises their RGB to 0) and are never replaced.
    const transparentPixel = await samplePngPixel(page, tenth.bytes, 6, 0)
    expect(transparentPixel[3]).toBe(0)
    expect(transparentPixel.slice(0, 3)).not.toEqual([0, 255, 0])

    // Tolerance 0 replaces exact matches only; alpha is still preserved.
    expect(
      await page.evaluate(() =>
        window.memejpgColorReplace!.v1.configure({ target: '#ff0000', replacement: '#0000ff', tolerance: 0 }),
      ),
    ).toMatchObject({ ok: true, value: { config: { replacement: '#0000ff', tolerance: 0 } } })
    await expect(page.getByTestId('replace-tolerance')).toHaveValue('0')
    await page.getByTestId('replace-process').click()
    await expect(page.getByTestId('replace-summary')).toContainText('2 of 8 pixels')
    const exact = await downloadBytes(page, 'replace-download', /^sample-replaced\.png$/)
    expect(await samplePngPixel(page, exact.bytes, 0, 0)).toEqual([0, 0, 255, 255])
    expect(await samplePngPixel(page, exact.bytes, 1, 0)).toEqual([255, 0, 30, 255])
    expect(await samplePngPixel(page, exact.bytes, 5, 0)).toEqual([0, 0, 255, 128])
    expect((await samplePngPixel(page, exact.bytes, 6, 0))[3]).toBe(0)
  })

  test('animation frames composites GIF/APNG frames with delays, disposal, transparency and ZIP download', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/tools/animation-frames?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgAnimationFrames')
    await expect(page.locator('.toolkit-head h1')).toContainText('Animation Frame Extractor')
    expect(await page.evaluate(() => window.memejpgAnimationFrames!.v1.capabilities())).toMatchObject({
      ok: true,
      value: {
        tool: 'animation-frames',
        input: { formats: ['GIF', 'APNG'], maxFiles: 1 },
        output: { formats: ['image/png', 'application/zip'] },
        limits: { maxFrames: 100, maxPixelsPerFrame: 4_000_000, maxTotalPixels: 32_000_000 },
      },
    })

    // Synthetic GIF: red base, transparent-overlay green frame with disposal 2, then blue frame.
    const gif = buildGif(4, 4, [
      { left: 0, top: 0, width: 4, height: 4, indices: Array(16).fill(1), delayCs: 5, disposal: 1 },
      { left: 1, top: 1, width: 2, height: 2, indices: [2, 2, 2, 0], delayCs: 12, disposal: 2, transparentIndex: 0 },
      { left: 2, top: 2, width: 2, height: 2, indices: [3, 3, 3, 3], delayCs: 8, disposal: 1 },
    ])
    await page.getByTestId('frames-file-input').setInputFiles({ name: 'anim.gif', mimeType: 'image/gif', buffer: gif })
    await expect(page.getByTestId('frames-file-count')).toContainText('1')
    await page.getByTestId('frames-process').click()
    await expect(page.getByTestId('frames-result')).toContainText('GIF · 3 frames · 250 ms total')
    await expect(page.getByTestId('frames-row-0')).toContainText('frame-001.png')
    await expect(page.getByTestId('frames-row-0')).toContainText('50 ms')
    await expect(page.getByTestId('frames-row-1')).toContainText('120 ms')
    await expect(page.getByTestId('frames-row-1')).toContainText('transparent')
    await expect(page.getByTestId('frames-row-2')).toContainText('80 ms')
    await expect(page.getByTestId('frames-thumbnail')).toContainText('thumbnail.png')
    const gifPreview = page.getByTestId('frames-preview')
    await expect(gifPreview).toBeVisible()
    await expect.poll(async () => gifPreview.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0))).toBe(4)

    const gifZip = await downloadBytes(page, 'frames-download-zip', /^anim-frames\.zip$/)
    const gifEntries = unzipSync(new Uint8Array(gifZip.bytes))
    expect(Object.keys(gifEntries).sort()).toEqual(['frame-001.png', 'frame-002.png', 'frame-003.png', 'thumbnail.png'])
    const gifFrame1 = Buffer.from(gifEntries['frame-001.png'])
    const gifFrame2 = Buffer.from(gifEntries['frame-002.png'])
    const gifFrame3 = Buffer.from(gifEntries['frame-003.png'])
    const gifThumb = Buffer.from(gifEntries['thumbnail.png'])
    expect(await samplePngPixel(page, gifFrame1, 0, 0)).toEqual([255, 0, 0, 255])
    expect(await samplePngPixel(page, gifFrame2, 1, 1)).toEqual([0, 255, 0, 255])
    expect(await samplePngPixel(page, gifFrame2, 2, 2)).toEqual([255, 0, 0, 255]) // transparent index keeps underlying red
    expect(await samplePngPixel(page, gifFrame3, 0, 0)).toEqual([255, 0, 0, 255])
    expect(await samplePngPixel(page, gifFrame3, 1, 1)).toEqual([0, 0, 0, 0]) // disposal 2 cleared the rect
    expect(await samplePngPixel(page, gifFrame3, 2, 2)).toEqual([0, 0, 255, 255])
    expect(await samplePngPixel(page, gifThumb, 0, 0)).toEqual([255, 0, 0, 255])
    const single = await downloadBytes(page, 'frames-download-1', /^frame-002\.png$/)
    expect(await samplePngPixel(page, single.bytes, 1, 1)).toEqual([0, 255, 0, 255])
    const thumbDownload = await downloadBytes(page, 'frames-download-thumbnail', /^thumbnail\.png$/)
    expect(await samplePngPixel(page, thumbDownload.bytes, 0, 0)).toEqual([255, 0, 0, 255])

    // Synthetic APNG: source-over alpha blend, disposal 2 restore, offsets and delays.
    const red = [255, 0, 0, 255]
    const green = [0, 255, 0, 255]
    const halfGreen = [0, 255, 0, 128]
    const blue = [0, 0, 255, 255]
    const yellow = [255, 255, 0, 255]
    const transparent = [0, 0, 0, 0]
    const apng = buildApng(4, 4, [
      { x: 0, y: 0, width: 4, height: 4, pixels: Array(16).fill(red), delayNum: 1, delayDen: 10, dispose: 0, blend: 0 },
      { x: 1, y: 1, width: 2, height: 2, pixels: [green, halfGreen, transparent, blue], delayNum: 1, delayDen: 4, dispose: 2, blend: 1 },
      { x: 2, y: 2, width: 2, height: 2, pixels: Array(4).fill(yellow), delayNum: 3, delayDen: 20, dispose: 0, blend: 0 },
    ])
    await page.getByTestId('frames-file-input').setInputFiles({ name: 'anim.png', mimeType: 'image/png', buffer: apng })
    await page.getByTestId('frames-process').click()
    await expect(page.getByTestId('frames-result')).toContainText('APNG · 3 frames · 500 ms total')
    await expect(page.getByTestId('frames-row-0')).toContainText('100 ms')
    await expect(page.getByTestId('frames-row-1')).toContainText('250 ms')
    await expect(page.getByTestId('frames-row-2')).toContainText('150 ms')
    const apngZip = await downloadBytes(page, 'frames-download-zip', /^anim-frames\.zip$/)
    const apngEntries = unzipSync(new Uint8Array(apngZip.bytes))
    expect(Object.keys(apngEntries).sort()).toEqual(['frame-001.png', 'frame-002.png', 'frame-003.png', 'thumbnail.png'])
    const apng1 = Buffer.from(apngEntries['frame-001.png'])
    const apng2 = Buffer.from(apngEntries['frame-002.png'])
    const apng3 = Buffer.from(apngEntries['frame-003.png'])
    expect(await samplePngPixel(page, apng1, 0, 0)).toEqual(red)
    expect(await samplePngPixel(page, apng2, 1, 1)).toEqual(green)
    expect(await samplePngPixel(page, apng2, 2, 1)).toEqual([127, 128, 0, 255]) // half green over red
    expect(await samplePngPixel(page, apng2, 1, 2)).toEqual(red) // transparent source over red -> red
    expect(await samplePngPixel(page, apng2, 2, 2)).toEqual(blue)
    expect(await samplePngPixel(page, apng3, 0, 0)).toEqual(red)
    expect(await samplePngPixel(page, apng3, 1, 1)).toEqual(red) // disposal 2 restored pre-frame-2 red
    expect(await samplePngPixel(page, apng3, 2, 2)).toEqual(yellow)
    expect(await samplePngPixel(page, apng3, 3, 3)).toEqual(yellow)

    // Static PNG is honestly rejected, not silently treated as animation.
    const staticPng = await canvasPng(page, 4, 4)
    await page.getByTestId('frames-file-input').setInputFiles({ name: 'static.png', mimeType: 'image/png', buffer: staticPng })
    const rejected = await page.evaluate(() => window.memejpgAnimationFrames!.v1.process())
    expect(rejected.ok).toBe(true)
    if (!rejected.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgAnimationFrames!.v1.getJob({ jobId }), rejected.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'failed', failures: [{ code: 'FRAMES-1003' }] } })
    await expect(page.getByTestId('frames-error')).toBeVisible()
    await expect(page.getByTestId('frames-failures')).toContainText('static.png')
    expect(await page.evaluate(() => window.memejpgAnimationFrames!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'FRAMES-1003' } },
    })
  })

  test('B4 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['icc-viewer', 'ICC Profile Viewer', 'memejpgIccViewer', 'icc', 'ICC'],
      ['color-replace', 'Replace Color with Tolerance', 'memejpgColorReplace', 'replace', 'REPLACE'],
      ['animation-frames', 'Animation Frame Extractor', 'memejpgAnimationFrames', 'frames', 'FRAMES'],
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
          const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown } }>)[name].v1
          return { configure: api.configure('bad'), job: api.getJob({}) }
        }, namespace),
      ).toMatchObject({
        configure: { ok: false, error: { code: `${codePrefix}-1001` } },
        job: { ok: false, error: { code: `${codePrefix}-1001` } },
      })
      expect(
        await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace),
      ).toMatchObject({ ok: false, error: { code: `${codePrefix}-1006` } })
      await page.getByTestId(`${prefix}-automation-open`).click()
      await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const title of ['ICC Profile Viewer', 'Replace Color with Tolerance', 'Animation Frame Extractor']) {
      await expect(page.getByRole('link', { name: new RegExp(title, 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['icc-viewer', 'color-replace', 'animation-frames']) {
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

  test('B4 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    const routes = [
      ['icc-viewer', 'memejpgIccViewer'],
      ['color-replace', 'memejpgColorReplace'],
      ['animation-frames', 'memejpgAnimationFrames'],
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
    await page.goto('/tools/icc-viewer?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('ICC 色彩配置查看')
    await expect(page.locator('.tk-note')).toContainText('不推断色域覆盖')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
