import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const GIFEDIT_API = 'memejpgGifEdit'
const TRACE_API = 'memejpgVectorTrace'
const THASH_API = 'memejpgThumbhash'

// ---------------------------------------------------------------------------
// Independent PNG encoder/decoder helpers (test-only)
// ---------------------------------------------------------------------------
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}
function pngChunk(type: string, data: Buffer): Buffer {
  const typeBytes = Buffer.from(type, 'ascii')
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  typeBytes.copy(out, 4)
  data.copy(out, 8)
  out.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 8 + data.length)
  return out
}
function ihdr(width: number, height: number, colorType = 6): Buffer {
  const out = Buffer.alloc(13)
  out.writeUInt32BE(width, 0)
  out.writeUInt32BE(height, 4)
  out[8] = 8
  out[9] = colorType
  return out
}
function pngFromRaw(width: number, height: number, rgba: Buffer, level = 6): Buffer {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr(width, height, 6)),
    pngChunk('IDAT', deflateSync(raw, { level })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}
function pngFromPixels(width: number, height: number, pixels: number[][], level = 6): Buffer {
  if (pixels.length !== width * height) throw new Error('pixel count mismatch')
  const rgba = Buffer.alloc(width * height * 4)
  pixels.forEach((pixel, index) => rgba.set(pixel, index * 4))
  return pngFromRaw(width, height, rgba, level)
}
function solidPng(width: number, height: number, rgba: number[], level = 1): Buffer {
  const pixels = Buffer.alloc(width * height * 4)
  for (let index = 0; index < width * height; index += 1) pixels.set(rgba, index * 4)
  return pngFromRaw(width, height, pixels, level)
}
function stripesPng(width: number, height: number, stripeWidth: number, colors: number): Buffer {
  const rgba = Buffer.alloc(width * height * 4)
  const palette = Array.from({ length: colors }, (_, index) => [(index * 17) % 256, (index * 53) % 256, (index * 97) % 256, 255])
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const color = palette[Math.floor(x / stripeWidth) % colors]
      rgba.set(color, (y * width + x) * 4)
    }
  }
  return pngFromRaw(width, height, rgba, 1)
}

interface DecodedPng {
  width: number
  height: number
  bitDepth: number
  colorType: number
  channels: number
  pixels: number[]
}
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}
function decodePng(bytes: Buffer): DecodedPng {
  expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
  const chunks: Array<{ type: string; data: Buffer }> = []
  let offset = 8
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    expect(bytes.readUInt32BE(offset + 8 + length), `${type} CRC`).toBe(crc32(bytes.subarray(offset + 4, offset + 8 + length)))
    chunks.push({ type, data })
    offset += 12 + length
  }
  const header = chunks.find((chunk) => chunk.type === 'IHDR')!.data
  const width = header.readUInt32BE(0)
  const height = header.readUInt32BE(4)
  const bitDepth = header[8]
  const colorType = header[9]
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 1
  const stride = width * channels
  const idat = Buffer.concat(chunks.filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.data))
  const raw = inflateSync(idat)
  const pixels = new Array<number>(width * height * channels).fill(0)
  let previous = new Uint8Array(stride)
  for (let y = 0; y < height; y += 1) {
    const row = y * (stride + 1)
    const filter = raw[row]
    const current = new Uint8Array(stride)
    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? current[x - channels] : 0
      const up = previous[x]
      const upLeft = x >= channels ? previous[x - channels] : 0
      const predictor = filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? up : filter === 3 ? (left + up) >> 1 : paeth(left, up, upLeft)
      current[x] = (raw[row + 1 + x] + predictor) & 255
    }
    for (let x = 0; x < stride; x += 1) pixels[y * stride + x] = current[x]
    previous = current
  }
  return { width, height, bitDepth, colorType, channels, pixels }
}
function rgbaAt(image: DecodedPng, x: number, y: number): number[] {
  const at = (y * image.width + x) * image.channels
  return image.pixels.slice(at, at + image.channels)
}

// ---------------------------------------------------------------------------
// Independent GIF writer/decoder helpers (test-only)
// ---------------------------------------------------------------------------
class GifWriter {
  bytes: number[] = []
  u8(value: number): void {
    this.bytes.push(value & 255)
  }
  u16(value: number): void {
    this.u8(value)
    this.u8(value >> 8)
  }
  ascii(text: string): void {
    for (const char of text) this.u8(char.charCodeAt(0))
  }
}
function lzwLiteral(indices: number[], minCodeSize: number): number[] {
  const clear = 1 << minCodeSize
  const end = clear + 1
  const size = minCodeSize + 1
  const codes: number[] = [clear]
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
function subBlocks(data: number[]): number[] {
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
function buildGif(width: number, height: number, frames: GifFrameSpec[], loop = 0): Uint8Array {
  const writer = new GifWriter()
  writer.ascii('GIF89a')
  writer.u16(width)
  writer.u16(height)
  writer.u8(0x81)
  writer.u8(0)
  writer.u8(0)
  for (const color of [0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]) writer.u8(color)
  writer.u8(0x21)
  writer.u8(0xff)
  writer.u8(11)
  writer.ascii('NETSCAPE2.0')
  writer.u8(3)
  writer.u8(1)
  writer.u16(loop)
  writer.u8(0)
  for (const frame of frames) {
    const transparent = frame.transparentIndex !== undefined
    writer.u8(0x21)
    writer.u8(0xf9)
    writer.u8(4)
    writer.u8((frame.disposal << 2) | (transparent ? 1 : 0))
    writer.u16(frame.delayCs)
    writer.u8(transparent ? frame.transparentIndex! : 0)
    writer.u8(0)
    writer.u8(0x2c)
    writer.u16(frame.left)
    writer.u16(frame.top)
    writer.u16(frame.width)
    writer.u16(frame.height)
    writer.u8(0)
    writer.u8(2)
    for (const byte of subBlocks(lzwLiteral(frame.indices, 2))) writer.u8(byte)
  }
  writer.u8(0x3b)
  return Uint8Array.from(writer.bytes)
}
interface DecodedGifFrame {
  data: Uint8ClampedArray
  delayMs: number
  disposal: number
  transparent: boolean
  localPalette: boolean
  left: number
  top: number
  width: number
  height: number
}
function readGifSubBlocks(bytes: Uint8Array, start: number): { data: Uint8Array; next: number } {
  const parts: Uint8Array[] = []
  let offset = start
  let total = 0
  for (;;) {
    if (offset >= bytes.length) throw new Error('truncated sub-blocks')
    const length = bytes[offset]
    offset += 1
    if (length === 0) break
    if (offset + length > bytes.length) throw new Error('truncated sub-block payload')
    parts.push(bytes.subarray(offset, offset + length))
    total += length
    offset += length
  }
  const data = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    data.set(part, cursor)
    cursor += part.length
  }
  return { data, next: offset }
}
function lzwDecode(minCodeSize: number, data: Uint8Array, expected: number): Uint8Array {
  const clear = 1 << minCodeSize
  const eoi = clear + 1
  const prefix = new Int16Array(4096)
  const suffix = new Uint8Array(4096)
  const stack = new Uint8Array(4096)
  const output = new Uint8Array(expected)
  let codeSize = minCodeSize + 1
  let nextCode = eoi + 1
  let oldCode = -1
  let firstChar = 0
  let accumulator = 0
  let bits = 0
  let byteOffset = 0
  let outOffset = 0
  while (outOffset < expected) {
    while (bits < codeSize) {
      if (byteOffset >= data.length) throw new Error('truncated LZW stream')
      accumulator |= data[byteOffset] << bits
      bits += 8
      byteOffset += 1
    }
    const code = accumulator & ((1 << codeSize) - 1)
    accumulator >>>= codeSize
    bits -= codeSize
    if (code === clear) {
      codeSize = minCodeSize + 1
      nextCode = eoi + 1
      oldCode = -1
      continue
    }
    if (code === eoi) break
    if (code > nextCode || (code === nextCode && oldCode < 0)) throw new Error('invalid LZW code')
    let inCode = code
    let stackSize = 0
    if (code === nextCode) {
      stack[stackSize++] = firstChar
      inCode = oldCode
    }
    while (inCode >= clear) {
      if (stackSize >= 4096 || inCode >= 4096) throw new Error('LZW dictionary overflow')
      stack[stackSize++] = suffix[inCode]
      inCode = prefix[inCode]
    }
    stack[stackSize++] = inCode & 255
    firstChar = inCode & 255
    while (stackSize > 0 && outOffset < expected) output[outOffset++] = stack[--stackSize]
    if (oldCode >= 0 && nextCode < 4096) {
      prefix[nextCode] = oldCode
      suffix[nextCode] = firstChar
      nextCode += 1
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
    }
    oldCode = code
  }
  return output
}
function u16le(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8)
}
function decodeGif(bytes: Uint8Array): { width: number; height: number; loop: number | null; frames: DecodedGifFrame[] } {
  const version = String.fromCharCode(...bytes.subarray(0, 6))
  if (version !== 'GIF89a' && version !== 'GIF87a') throw new Error('not a GIF')
  const width = u16le(bytes, 6)
  const height = u16le(bytes, 8)
  const packed = bytes[10]
  let offset = 13
  let globalPalette: Uint8Array | null = null
  if (packed & 0x80) {
    const size = 3 * (1 << ((packed & 7) + 1))
    globalPalette = bytes.subarray(offset, offset + size)
    offset += size
  }
  let loop: number | null = null
  let gce: { disposal: number; transparent: boolean; delayCs: number; transparentIndex: number } | null = null
  const canvas = new Uint8ClampedArray(width * height * 4)
  let previous: { disposal: number; left: number; top: number; width: number; height: number } | null = null
  let snapshotBefore: Uint8ClampedArray | null = null
  const frames: DecodedGifFrame[] = []
  let terminated = false
  while (offset < bytes.length) {
    const block = bytes[offset]
    offset += 1
    if (block === 0x3b) {
      terminated = true
      break
    }
    if (block === 0x21) {
      const label = bytes[offset]
      offset += 1
      if (label === 0xf9) {
        const size = bytes[offset]
        const flags = bytes[offset + 1]
        const delayCs = u16le(bytes, offset + 2)
        const transparentIndex = bytes[offset + 4]
        offset += 1 + size
        const skipped = readGifSubBlocks(bytes, offset)
        offset = skipped.next
        gce = { disposal: (flags >> 2) & 7, transparent: (flags & 1) === 1, delayCs, transparentIndex }
      } else if (label === 0xff) {
        const size = bytes[offset]
        const id = String.fromCharCode(...bytes.subarray(offset + 1, offset + 1 + size))
        offset += 1 + size
        const data = readGifSubBlocks(bytes, offset)
        offset = data.next
        if (id === 'NETSCAPE2.0' && data.data.length >= 3 && data.data[0] === 1) loop = u16le(data.data, 1)
      } else {
        const skipped = readGifSubBlocks(bytes, offset)
        offset = skipped.next
      }
      continue
    }
    if (block !== 0x2c) throw new Error(`unexpected block ${block}`)
    const left = u16le(bytes, offset)
    const top = u16le(bytes, offset + 2)
    const frameWidth = u16le(bytes, offset + 4)
    const frameHeight = u16le(bytes, offset + 6)
    const imageFlags = bytes[offset + 8]
    offset += 9
    let palette = globalPalette
    const localPalette = (imageFlags & 0x80) !== 0
    if (localPalette) {
      const size = 3 * (1 << ((imageFlags & 7) + 1))
      palette = bytes.subarray(offset, offset + size)
      offset += size
    }
    if (!palette) throw new Error('missing palette')
    const minCodeSize = bytes[offset]
    offset += 1
    const imageData = readGifSubBlocks(bytes, offset)
    offset = imageData.next
    if (previous) {
      if (previous.disposal === 2) {
        for (let y = 0; y < previous.height; y += 1) {
          for (let x = 0; x < previous.width; x += 1) {
            const at = ((previous.top + y) * width + previous.left + x) * 4
            canvas[at] = 0
            canvas[at + 1] = 0
            canvas[at + 2] = 0
            canvas[at + 3] = 0
          }
        }
      } else if (previous.disposal === 3 && snapshotBefore) canvas.set(snapshotBefore)
    }
    const currentSnapshot = gce?.disposal === 3 ? new Uint8ClampedArray(canvas) : null
    const indices = lzwDecode(minCodeSize, imageData.data, frameWidth * frameHeight)
    const transparentIndex = gce?.transparent ? gce.transparentIndex : -1
    for (let y = 0; y < frameHeight; y += 1) {
      for (let x = 0; x < frameWidth; x += 1) {
        const paletteIndex = indices[y * frameWidth + x]
        if (paletteIndex === transparentIndex) continue
        if (paletteIndex * 3 + 2 >= palette.length) throw new Error('palette index out of range')
        const at = ((top + y) * width + left + x) * 4
        canvas[at] = palette[paletteIndex * 3]
        canvas[at + 1] = palette[paletteIndex * 3 + 1]
        canvas[at + 2] = palette[paletteIndex * 3 + 2]
        canvas[at + 3] = 255
      }
    }
    frames.push({
      data: new Uint8ClampedArray(canvas),
      delayMs: (gce?.delayCs ?? 0) * 10,
      disposal: gce?.disposal ?? 0,
      transparent: gce?.transparent ?? false,
      localPalette,
      left,
      top,
      width: frameWidth,
      height: frameHeight,
    })
    previous = { disposal: gce?.disposal ?? 0, left, top, width: frameWidth, height: frameHeight }
    snapshotBefore = currentSnapshot
    gce = null
  }
  if (!terminated) throw new Error('missing trailer')
  return { width, height, loop, frames }
}
function gifRgbaAt(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.slice(at, at + 4))
}

// ---------------------------------------------------------------------------
// SVG structure parser (test-only)
// ---------------------------------------------------------------------------
interface ParsedLoop {
  points: Array<{ x: number; y: number }>
  doubleArea: number
  bbox: { minX: number; maxX: number; minY: number; maxY: number }
}
function parseTraceSvg(svg: string): Array<{ fill: string; loops: ParsedLoop[] }> {
  const paths: Array<{ fill: string; loops: ParsedLoop[] }> = []
  for (const match of svg.matchAll(/<path fill="#([0-9a-f]{6})" fill-rule="evenodd" d="([^"]+)"\/>/g)) {
    const loops: ParsedLoop[] = []
    for (const segment of match[2].matchAll(/M(\d+) (\d+) L([^Z]+)Z/g)) {
      const points = [{ x: Number(segment[1]), y: Number(segment[2]) }]
      for (const pair of segment[3].split(' L')) {
        const [x, y] = pair.split(' ').map(Number)
        points.push({ x, y })
      }
      let doubleArea = 0
      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity
      for (let index = 0; index < points.length; index += 1) {
        const point = points[index]
        const next = points[(index + 1) % points.length]
        doubleArea += point.x * next.y - next.x * point.y
        minX = Math.min(minX, point.x)
        maxX = Math.max(maxX, point.x)
        minY = Math.min(minY, point.y)
        maxY = Math.max(maxY, point.y)
      }
      loops.push({ points, doubleArea, bbox: { minX, maxX, minY, maxY } })
    }
    paths.push({ fill: match[1], loops })
  }
  return paths
}

// ---------------------------------------------------------------------------
// Browser/API interaction helpers
// ---------------------------------------------------------------------------
async function downloadBytes(page: Page, testId: string, namePattern: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(namePattern)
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
async function setControl(page: Page, testId: string, value: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = next
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}
async function clearFiles(page: Page, prefix: string): Promise<void> {
  await page.getByTestId(`${prefix}-clear-files`).click()
}

const BASE_GIF_FRAMES: GifFrameSpec[] = [
  { left: 0, top: 0, width: 4, height: 4, indices: Array(16).fill(1), delayCs: 5, disposal: 1 },
  { left: 1, top: 1, width: 2, height: 2, indices: [2, 2, 2, 0], delayCs: 12, disposal: 2, transparentIndex: 0 },
  { left: 2, top: 2, width: 2, height: 2, indices: [3, 3, 3, 3], delayCs: 8, disposal: 1 },
]
const BASE_GIF = buildGif(4, 4, BASE_GIF_FRAMES, 1)

function shapePixels(): number[][] {
  const pixels: number[][] = []
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      if (x >= 2 && x <= 3 && y >= 2 && y <= 3) pixels.push([0, 0, 255, 255])
      else if (x >= 1 && x <= 4 && y >= 1 && y <= 4) pixels.push([255, 0, 0, 255])
      else if (x >= 6 && x <= 7 && y >= 6 && y <= 7) pixels.push([0, 255, 0, 255])
      else pixels.push([0, 0, 0, 0])
    }
  }
  return pixels
}

test.describe('B36 image toolkit', () => {
  test('gif-edit edits real animated GIF input with composited frames, trim/reverse/speed/decimate/loop, validation and cancellation', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/gif-edit?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, GIFEDIT_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('GIF Animation Editor')
    await expect(page.locator('.tk-note')).toContainText('real animated GIF timeline')
    await expect(page.locator('.tk-note')).toContainText('not frame extraction or static sequence composition')
    await expect(page.getByTestId('gifedit-start')).toHaveValue('1')
    await expect(page.getByTestId('gifedit-end')).toHaveValue('0')
    await expect(page.getByTestId('gifedit-speed')).toHaveValue('1')
    await expect(page.getByTestId('gifedit-step')).toHaveValue('1')
    await expect(page.getByTestId('gifedit-loop')).toHaveValue('0')
    await expect(page.getByTestId('gifedit-reverse')).not.toBeChecked()

    await page.getByTestId('gifedit-file-input').setInputFiles({ name: 'anim.gif', mimeType: 'image/gif', buffer: Buffer.from(BASE_GIF) })
    await page.getByTestId('gifedit-reverse').check()
    await setControl(page, 'gifedit-speed', '2')
    await setControl(page, 'gifedit-loop', '3')
    await page.getByTestId('gifedit-process').click()
    await expect(page.getByTestId('gifedit-result')).toContainText('anim-edited.gif', { timeout: 30_000 })
    await expect(page.getByTestId('gifedit-summary')).toContainText('3 frames')
    await expect(page.getByTestId('gifedit-summary')).toContainText('×2')
    await expect(page.getByTestId('gifedit-summary')).toContainText('loop 3')
    await expect(page.getByTestId('gifedit-summary')).toContainText('4×4')
    await expect(page.getByTestId('gifedit-details')).toContainText('delays 40,60,30 ms')
    await expect(page.getByTestId('gifedit-details')).toContainText('transparent 1')

    const edited = decodeGif(new Uint8Array((await downloadBytes(page, 'gifedit-download', /^anim-edited\.gif$/)).bytes))
    expect([edited.width, edited.height]).toEqual([4, 4])
    expect(edited.loop).toBe(3)
    expect(edited.frames).toHaveLength(3)
    expect(edited.frames.map((frame) => frame.delayMs)).toEqual([40, 60, 30])
    expect(edited.frames.every((frame) => frame.disposal === 2 && frame.localPalette)).toBe(true)
    expect(edited.frames.every((frame) => frame.left === 0 && frame.top === 0 && frame.width === 4 && frame.height === 4)).toBe(true)
    expect(edited.frames.map((frame) => frame.transparent)).toEqual([true, false, false])
    expect(gifRgbaAt(edited.frames[0].data, 4, 0, 0)).toEqual([255, 0, 0, 255])
    expect(gifRgbaAt(edited.frames[0].data, 4, 1, 1)).toEqual([0, 0, 0, 0])
    expect(gifRgbaAt(edited.frames[0].data, 4, 2, 2)).toEqual([0, 0, 255, 255])
    expect(gifRgbaAt(edited.frames[1].data, 4, 1, 1)).toEqual([0, 255, 0, 255])
    expect(gifRgbaAt(edited.frames[1].data, 4, 2, 2)).toEqual([255, 0, 0, 255])
    expect(gifRgbaAt(edited.frames[2].data, 4, 3, 3)).toEqual([255, 0, 0, 255])

    const apiChecks = await page.evaluate(async () => {
      const api = window.memejpgGifEdit!.v1
      const bad = api.configure({ startFrame: 0, endFrame: 101, reverse: 'yes', speed: 9, frameStep: 11, loop: -1 })
      return {
        caps: api.capabilities(),
        bad,
        invalidObject: api.configure('bad'),
        noFile: await api.process(),
      }
    })
    expect(apiChecks.caps).toMatchObject({ ok: true, value: { tool: 'gif-edit', input: { formats: ['GIF'], animatedOnly: true }, output: { formats: ['image/gif'] } } })
    expect(apiChecks.bad).toMatchObject({
      ok: true,
      value: {
        warnings: [
          { field: 'startFrame', reason: 'expected-integer-1-100' },
          { field: 'endFrame', reason: 'expected-integer-0-100' },
          { field: 'reverse', reason: 'expected-boolean' },
          { field: 'speed', reason: 'expected-number-0.25-4' },
          { field: 'frameStep', reason: 'expected-integer-1-10' },
          { field: 'loop', reason: 'expected-integer-0-65535' },
        ],
      },
    })
    expect(apiChecks.invalidObject).toMatchObject({ ok: false, error: { code: 'GIFEDIT-1001' } })

    await clearFiles(page, 'gifedit')
    await page.getByTestId('gifedit-file-input').setInputFiles({ name: 'anim.gif', mimeType: 'image/gif', buffer: Buffer.from(BASE_GIF) })
    await page.getByTestId('gifedit-reverse').uncheck()
    await setControl(page, 'gifedit-speed', '1')
    await setControl(page, 'gifedit-step', '2')
    await setControl(page, 'gifedit-loop', '7')
    await page.getByTestId('gifedit-process').click()
    await expect(page.getByTestId('gifedit-result')).toContainText('anim-edited.gif', { timeout: 30_000 })
    await expect(page.getByTestId('gifedit-summary')).toContainText('2 frames')
    await expect(page.getByTestId('gifedit-summary')).toContainText('loop 7')
    const decimated = decodeGif(new Uint8Array((await downloadBytes(page, 'gifedit-download', /^anim-edited\.gif$/)).bytes))
    expect(decimated.loop).toBe(7)
    expect(decimated.frames.map((frame) => frame.delayMs)).toEqual([50, 80])
    expect(gifRgbaAt(decimated.frames[0].data, 4, 1, 1)).toEqual([255, 0, 0, 255])
    expect(gifRgbaAt(decimated.frames[1].data, 4, 1, 1)).toEqual([0, 0, 0, 0])
    expect(gifRgbaAt(decimated.frames[1].data, 4, 2, 2)).toEqual([0, 0, 255, 255])

    await setControl(page, 'gifedit-start', '9')
    await page.getByTestId('gifedit-process').click()
    await expect(page.getByTestId('gifedit-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgGifEdit!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'GIFEDIT-1001' } } })

    await clearFiles(page, 'gifedit')
    await page.getByTestId('gifedit-file-input').setInputFiles({ name: 'bad.gif', mimeType: 'image/gif', buffer: Buffer.from('not a gif file') })
    await setControl(page, 'gifedit-start', '1')
    await page.getByTestId('gifedit-process').click()
    await expect(page.getByTestId('gifedit-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgGifEdit!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'GIFEDIT-1002' } } })

    await clearFiles(page, 'gifedit')
    const heavyFrames: GifFrameSpec[] = Array.from({ length: 80 }, (_, index) => ({
      left: 0,
      top: 0,
      width: 128,
      height: 128,
      indices: Array(128 * 128).fill((index % 3) + 1),
      delayCs: 4,
      disposal: 1,
    }))
    const heavyGif = buildGif(128, 128, heavyFrames, 0)
    await page.getByTestId('gifedit-file-input').setInputFiles({ name: 'cancel-gifedit.gif', mimeType: 'image/gif', buffer: Buffer.from(heavyGif) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgGifEdit!.v1
      const startedJob = await api.process()
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, GIFEDIT_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('vector-trace produces safe integer SVG paths with real contours, holes and complexity guards, validation and cancellation', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/vector-trace?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, TRACE_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('Raster to SVG Vector Trace')
    await expect(page.locator('.tk-note')).toContainText('Traces a real raster into SVG vectors')
    await expect(page.locator('.tk-note')).toContainText('no scripts, external links, embedded images, per-pixel rectangles, edge maps or metadata')
    await expect(page.getByTestId('vtrace-colors')).toHaveValue('8')
    await expect(page.getByTestId('vtrace-simplify')).toHaveValue('0.5')
    await expect(page.getByTestId('vtrace-minarea')).toHaveValue('1')

    const shapes = pngFromPixels(8, 8, shapePixels())
    await setControl(page, 'vtrace-colors', '3')
    await setControl(page, 'vtrace-simplify', '0')
    await setControl(page, 'vtrace-minarea', '1')
    await page.getByTestId('vtrace-file-input').setInputFiles({ name: 'shapes.png', mimeType: 'image/png', buffer: shapes })
    await page.getByTestId('vtrace-process').click()
    await expect(page.getByTestId('vtrace-result')).toContainText('shapes-vector.svg', { timeout: 30_000 })
    await expect(page.getByTestId('vtrace-summary')).toHaveText('3 paths · 4 loops · 16 nodes · 3 colors · 8×8')
    await expect(page.getByTestId('vtrace-details')).toContainText('Palette 3')
    await expect(page.getByTestId('vtrace-details')).toContainText('raw 40 → 16 nodes')

    const svgText = (await downloadBytes(page, 'vtrace-download', /^shapes-vector\.svg$/)).bytes.toString('utf8')
    expect(svgText.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8">')).toBe(true)
    expect(svgText).not.toMatch(/<script|<image|<foreignObject|<iframe|href|xlink|onload|onerror|javascript:|data:|<!DOCTYPE|<!ENTITY|style=/i)
    expect(svgText.replace('http://www.w3.org/2000/svg', '')).not.toMatch(/http:|https:|\/\//)
    expect(svgText).not.toMatch(/<rect|<circle|<polygon|<polyline/)
    expect((svgText.match(/<path /g) ?? []).length).toBe(3)
    const parsed = parseTraceSvg(svgText)
    expect(parsed.map((path) => path.fill).sort()).toEqual(['0000ff', '00ff00', 'ff0000'])
    const red = parsed.find((path) => path.fill === 'ff0000')!
    expect(red.loops).toHaveLength(2)
    expect(red.loops.map((loop) => loop.doubleArea).sort((a, b) => a - b)).toEqual([-8, 32])
    expect(red.loops[0].bbox).toEqual({ minX: 1, maxX: 5, minY: 1, maxY: 5 })
    expect(red.loops[1].bbox).toEqual({ minX: 2, maxX: 4, minY: 2, maxY: 4 })
    const blue = parsed.find((path) => path.fill === '0000ff')!
    expect(blue.loops).toHaveLength(1)
    expect(blue.loops[0].doubleArea).toBe(8)
    const green = parsed.find((path) => path.fill === '00ff00')!
    expect(green.loops[0].bbox).toEqual({ minX: 6, maxX: 8, minY: 6, maxY: 8 })
    for (const path of parsed) {
      for (const loop of path.loops) {
        for (const point of loop.points) {
          expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true)
          expect(point.x).toBeGreaterThanOrEqual(0)
          expect(point.x).toBeLessThanOrEqual(8)
          expect(point.y).toBeGreaterThanOrEqual(0)
          expect(point.y).toBeLessThanOrEqual(8)
        }
      }
    }

    const apiChecks = await page.evaluate(async () => {
      const api = window.memejpgVectorTrace!.v1
      const bad = api.configure({ colors: 1, simplify: 9, minArea: 2000 })
      return {
        caps: api.capabilities(),
        bad,
        invalidObject: api.configure('bad'),
        noFile: await api.process(),
      }
    })
    expect(apiChecks.caps).toMatchObject({ ok: true, value: { tool: 'vector-trace', output: { formats: ['image/svg+xml'] } } })
    expect(apiChecks.bad).toMatchObject({
      ok: true,
      value: {
        warnings: [
          { field: 'colors', reason: 'expected-integer-2-32' },
          { field: 'simplify', reason: 'expected-number-0-8' },
          { field: 'minArea', reason: 'expected-integer-0-1024' },
        ],
      },
    })
    expect(apiChecks.invalidObject).toMatchObject({ ok: false, error: { code: 'TRACE-1001' } })

    await clearFiles(page, 'vtrace')
    await page.getByTestId('vtrace-file-input').setInputFiles({ name: 'shapes.png', mimeType: 'image/png', buffer: shapes })
    await setControl(page, 'vtrace-colors', '2')
    await page.getByTestId('vtrace-process').click()
    await expect(page.getByTestId('vtrace-result')).toContainText('shapes-vector.svg', { timeout: 30_000 })
    await expect(page.getByTestId('vtrace-summary')).toContainText('2 colors')
    const limitedSvg = (await downloadBytes(page, 'vtrace-download', /^shapes-vector\.svg$/)).bytes.toString('utf8')
    expect(new Set(parseTraceSvg(limitedSvg).map((path) => path.fill)).size).toBeLessThanOrEqual(2)

    await clearFiles(page, 'vtrace')
    await page.getByTestId('vtrace-file-input').setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    await page.getByTestId('vtrace-process').click()
    await expect(page.getByTestId('vtrace-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgVectorTrace!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'TRACE-1002' } } })

    await clearFiles(page, 'vtrace')
    await page.getByTestId('vtrace-file-input').setInputFiles({
      name: 'cancel-vtrace.png',
      mimeType: 'image/png',
      buffer: stripesPng(900, 400, 2, 16),
    })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgVectorTrace!.v1
      await api.configure({ colors: 16, simplify: 0.5, minArea: 1 })
      const startedJob = await api.process()
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, TRACE_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('thumbhash matches official alpha vectors, samples <=100px, exports Base64/JSON/preview PNG, validates and cancels', async ({ page }) => {
    test.setTimeout(240_000)
    await page.goto('/tools/thumbhash?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, THASH_API)
    await expect(page.locator('.toolkit-head h1')).toContainText('ThumbHash Placeholder Generator')
    await expect(page.locator('.tk-note')).toContainText('Independent pure-TypeScript ThumbHash encoder and decoder')
    await expect(page.locator('.tk-note')).toContainText('Not a renamed BlurHash and everything stays local')

    const alphaPixels: number[][] = []
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        if (x === 0 && y === 0) alphaPixels.push([10, 20, 30, 0])
        else if (x === 1 && y === 0) alphaPixels.push([200, 100, 50, 255])
        else alphaPixels.push([0, 0, 255, 255])
      }
    }
    const alphaPng = pngFromPixels(4, 3, alphaPixels)
    const expectedBase64 = 'FhGCPIQeK3C/E5yFuPLLK78MQgcxNVR4DA=='
    const expectedHex = '1611823c841e2b70bf139c85b8f2cb2bbf0c4207313554780c'
    await page.getByTestId('thumbhash-file-input').setInputFiles({ name: 'alpha.png', mimeType: 'image/png', buffer: alphaPng })
    await page.getByTestId('thumbhash-process').click()
    await expect(page.getByTestId('thumbhash-result')).toContainText('alpha-thumbhash.png', { timeout: 30_000 })
    await expect(page.getByTestId('thumbhash-summary')).toHaveText('ThumbHash 25 B · sample 4×3 · source 4×3')
    await expect(page.getByTestId('thumbhash-details')).toContainText('25 B · preview 32×26 · mean alpha 0.933')
    await expect(page.getByTestId('thumbhash-value')).toHaveText(expectedBase64)

    const preview = decodePng((await downloadBytes(page, 'thumbhash-download', /^alpha-thumbhash\.png$/)).bytes)
    expect([preview.width, preview.height, preview.bitDepth, preview.colorType]).toEqual([32, 26, 8, 6])
    expect(rgbaAt(preview, 0, 0)).toEqual([81, 32, 152, 39])
    expect(rgbaAt(preview, 31, 25)).toEqual([0, 0, 255, 255])
    expect(preview.pixels.some((value, index) => index % 4 === 3 && value !== 255)).toBe(true)

    const base64Text = await downloadBytes(page, 'thumbhash-download-b64', /^alpha-thumbhash\.txt$/)
    expect(base64Text.bytes.toString('utf8')).toBe(expectedBase64)
    const jsonDownload = await downloadBytes(page, 'thumbhash-download-json', /^alpha-thumbhash\.json$/)
    const report = JSON.parse(jsonDownload.bytes.toString('utf8')) as Record<string, unknown>
    expect(report).toMatchObject({
      width: 4,
      height: 3,
      sampleWidth: 4,
      sampleHeight: 3,
      previewWidth: 32,
      previewHeight: 26,
      hashBytes: 25,
      hashBase64: expectedBase64,
      hashHex: expectedHex,
      hasAlpha: true,
    })
    const average = report.average as { r: number; g: number; b: number; a: number }
    expect(average.r).toBeCloseTo(0.08201058201058198, 8)
    expect(average.g).toBeCloseTo(0.034391534391534306, 8)
    expect(average.b).toBeCloseTo(0.9312169312169312, 8)
    expect(average.a).toBeCloseTo(0.9333333333333333, 8)
    expect(report.approximateAspectRatio).toBeCloseTo(1.25, 10)
    expect(String(report.semantics)).toContain('ThumbHash')

    const apiChecks = await page.evaluate(async () => {
      const api = window.memejpgThumbhash!.v1
      return {
        caps: api.capabilities(),
        configured: api.configure({}),
        invalidObject: api.configure('bad'),
      }
    })
    expect(apiChecks.caps).toMatchObject({ ok: true, value: { tool: 'thumbhash', output: { formats: ['image/png', 'text/plain', 'application/json'] } } })
    expect(apiChecks.configured).toMatchObject({ ok: true, value: { config: {}, warnings: [] } })
    expect(apiChecks.invalidObject).toMatchObject({ ok: false, error: { code: 'THASH-1001' } })

    await clearFiles(page, 'thumbhash')
    await page.getByTestId('thumbhash-file-input').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: solidPng(400, 200, [12, 34, 56, 255]) })
    await page.getByTestId('thumbhash-process').click()
    await expect(page.getByTestId('thumbhash-result')).toContainText('wide-thumbhash.png', { timeout: 30_000 })
    await expect(page.getByTestId('thumbhash-summary')).toHaveText(/ThumbHash \d+ B · sample 100×50 · source 400×200/)
    const wideJson = JSON.parse((await downloadBytes(page, 'thumbhash-download-json', /^wide-thumbhash\.json$/)).bytes.toString('utf8')) as Record<string, unknown>
    expect(wideJson).toMatchObject({ width: 400, height: 200, sampleWidth: 100, sampleHeight: 50, previewWidth: 32, previewHeight: 18, hasAlpha: false })

    await clearFiles(page, 'thumbhash')
    await page.getByTestId('thumbhash-file-input').setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    await page.getByTestId('thumbhash-process').click()
    await expect(page.getByTestId('thumbhash-error')).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => window.memejpgThumbhash!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'THASH-1002' } } })

    await clearFiles(page, 'thumbhash')
    await page.getByTestId('thumbhash-file-input').setInputFiles({ name: 'cancel-thumbhash.png', mimeType: 'image/png', buffer: solidPng(1024, 1024, [90, 120, 150, 255]) })
    const cancelled = await page.evaluate(async () => {
      const api = window.memejpgThumbhash!.v1
      const startedJob = await api.process()
      if (!startedJob.ok || !startedJob.value) return { startedJob, cancelled: null }
      return { startedJob, cancelled: api.cancel({ jobId: startedJob.value.jobId }) }
    })
    expect(cancelled.startedJob.ok).toBe(true)
    expect(cancelled.cancelled).toMatchObject({ ok: true, value: { cancelled: true } })
    if (cancelled.startedJob.ok && cancelled.startedJob.value) {
      await waitForJob(page, THASH_API, cancelled.startedJob.value.jobId, 'cancelled')
    }
  })

  test('B36 routes expose versioned API, isolated lazy view entries, SEO/canonical/JSON-LD/sitemap/docs/tool cards and translated mobile UI', async ({ page }) => {
    test.setTimeout(300_000)
    const routes = [
      { slug: 'gif-edit', api: GIFEDIT_API, prefix: 'gifedit', title: 'GIF Animation Editor', apiPrefix: 'GIFEDIT', zh: 'GIF 动画编辑器', entry: /GifEditView/, note: /gifedit\./ },
      { slug: 'vector-trace', api: TRACE_API, prefix: 'vtrace', title: 'Raster to SVG Vector Trace', apiPrefix: 'TRACE', zh: '图片转 SVG 矢量轮廓', entry: /VectorTraceView/, note: /vtrace\./ },
      { slug: 'thumbhash', api: THASH_API, prefix: 'thumbhash', title: 'ThumbHash Placeholder Generator', apiPrefix: 'THASH', zh: '生成 ThumbHash 占位符', entry: /ThumbhashView/, note: /thash\./ },
    ]
    for (const route of routes) {
      const requested: string[] = []
      const onRequest = (request: import('@playwright/test').Request) => requested.push(request.url())
      page.on('request', onRequest)
      await page.goto(`/tools/${route.slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, route.api)
      page.off('request', onRequest)
      const loadedResources = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name))
      const loaded = [...new Set([...requested, ...loadedResources])]
      expect(loaded.some((url) => route.entry.test(url)), `${route.slug} own view requested`).toBe(true)
      for (const other of routes.filter((item) => item.slug !== route.slug)) {
        expect(loaded.some((url) => other.entry.test(url)), `${route.slug} must not request ${other.slug} view`).toBe(false)
      }
      expect(loaded.some((url) => /toolkit-views/i.test(url)), 'no shared toolkit-views barrel').toBe(false)
      await expect(page.locator('.toolkit-head h1')).toContainText(route.title)
      expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe(`https://memejpg.com/tools/${route.slug}?lang=en`)
      expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBe(9)
      expect(await page.locator('link[rel="alternate"][hreflang="zh"]').getAttribute('href')).toContain(`/tools/${route.slug}?lang=zh`)
      expect(await page.locator('link[rel="alternate"][hreflang="x-default"]').getAttribute('href')).toBe(`https://memejpg.com/tools/${route.slug}`)
      expect(await page.title()).toContain(route.title)
      const jsonLd = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}'))
      expect(jsonLd).toMatchObject({ '@type': 'SoftwareApplication', url: `https://memejpg.com/tools/${route.slug}` })

      const apiChecks = await page.evaluate(async (name) => {
        const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown; cancel(x: unknown): unknown; getConfig(): unknown; schema(): unknown; capabilities(): unknown; process(): Promise<unknown> } }>)[name].v1
        return {
          configure: api.configure('bad'),
          job: api.getJob({}),
          cancel: api.cancel({ jobId: 'nope' }),
          config: api.getConfig(),
          schema: api.schema(),
          capabilities: api.capabilities(),
          process: await api.process(),
        }
      }, route.api)
      expect(apiChecks.configure).toMatchObject({ ok: false, error: { code: `${route.apiPrefix}-1001` } })
      expect(apiChecks.job).toMatchObject({ ok: false, error: { code: `${route.apiPrefix}-1001` } })
      expect(apiChecks.cancel).toMatchObject({ ok: false, error: { code: `${route.apiPrefix}-1001` } })
      expect(apiChecks.config).toMatchObject({ ok: true, value: expect.any(Object) })
      expect(apiChecks.schema).toMatchObject({ ok: true, value: { version: '1.0', methods: expect.any(Array) } })
      expect(apiChecks.capabilities).toMatchObject({ ok: true, value: { apiVersion: '1.0', tool: route.slug } })
      expect(apiChecks.process).toMatchObject({ ok: false, error: { code: `${route.apiPrefix}-1006` } })

      await page.getByTestId(`${route.prefix}-automation-open`).click()
      await expect(page.getByTestId(`${route.prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${route.prefix}-api-example`)).toContainText(`${route.api}.v1`)
      await expect(page.getByTestId(`${route.prefix}-api-example`)).toContainText(`${route.prefix}-file-input`)
      await page.keyboard.press('Escape')
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const route of routes) await expect(page.getByRole('link', { name: new RegExp(route.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first()).toBeVisible()
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const route of routes) await expect(page.getByTestId(`docs-guide-${route.slug}`)).toBeVisible()
    const sitemapResponse = await page.request.get('/sitemap.xml')
    expect(sitemapResponse.status()).toBe(200)
    const sitemap = await sitemapResponse.text()
    for (const route of routes) {
      expect(sitemap).toContain(`<loc>https://memejpg.com/tools/${route.slug}</loc>`)
      for (const locale of ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']) {
        expect(sitemap).toContain(`hreflang="${locale}" href="https://memejpg.com/tools/${route.slug}?lang=${locale}"`)
      }
    }

    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const route of routes) {
      for (const locale of locales) {
        await page.goto(`/tools/${route.slug}?lang=${locale}`, { waitUntil: 'domcontentloaded' })
        await waitForApi(page, route.api)
        const title = (await page.locator('.toolkit-head h1').innerText()).trim()
        const description = (await page.locator('.toolkit-head p').innerText()).trim()
        const note = (await page.locator('.tk-note').innerText()).trim()
        expect(title, `${route.slug} ${locale} title line`).not.toBe('')
        expect(title, `${route.slug} ${locale} raw title key`).not.toContain('tools.')
        expect(description, `${route.slug} ${locale} description line`).not.toBe('')
        expect(description, `${route.slug} ${locale} raw description key`).not.toContain('tools.')
        expect(note, `${route.slug} ${locale} note line`).not.toMatch(route.note)
        expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
      }
      await page.goto(`/tools/${route.slug}?lang=zh`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toHaveText(route.zh)
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`/tools/${route.slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      await expect(page.getByTestId(`${route.prefix}-process`)).toBeVisible()
      await expect(page.getByTestId(`${route.prefix}-file-input`)).toBeAttached()
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(width.scroll, `${route.slug} mobile overflow`).toBeLessThanOrEqual(width.client + 1)
      await page.setViewportSize({ width: 1280, height: 800 })
    }
  })
})
