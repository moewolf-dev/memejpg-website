import { ANIMATION_LIMITS, assertAnimationLimits, type AnimationLimits } from './animation'
import { ToolkitError } from './errors'

export type InflateFn = (compressed: Uint8Array, maxBytes: number) => Promise<Uint8Array>

export interface ApngFrame {
  data: Uint8ClampedArray
  delayMs: number
  delayNum: number
  delayDen: number
  disposeOp: number
  blendOp: number
  xOffset: number
  yOffset: number
  width: number
  height: number
  transparent: boolean
}

export interface ApngAnimation {
  width: number
  height: number
  plays: number
  frames: ApngFrame[]
}

const u16be = (bytes: Uint8Array, offset: number): number => ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0)
const u32be = (bytes: Uint8Array, offset: number): number =>
  (((bytes[offset] ?? 0) << 24) | ((bytes[offset + 1] ?? 0) << 16) | ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0)) >>> 0

interface PngChunk {
  type: string
  data: Uint8Array
}

interface RawFrame {
  width: number
  height: number
  xOffset: number
  yOffset: number
  delayNum: number
  delayDen: number
  disposeOp: number
  blendOp: number
  parts: Uint8Array[]
}

function readChunks(bytes: Uint8Array): PngChunk[] {
  const chunks: PngChunk[] = []
  let offset = 8
  let ended = false
  while (offset + 12 <= bytes.length) {
    const length = u32be(bytes, offset)
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
    const start = offset + 8
    const end = start + length
    if (end + 4 > bytes.length) throw new ToolkitError('FRAMES-1003', 'truncated PNG/APNG chunk')
    chunks.push({ type, data: bytes.subarray(start, end) })
    offset = end + 4
    if (type === 'IEND') {
      ended = true
      break
    }
  }
  if (!ended) throw new ToolkitError('FRAMES-1003', 'truncated PNG/APNG file')
  return chunks
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

function unfilter(raw: Uint8Array, width: number, height: number, channels: number): Uint8Array {
  const rowBytes = width * channels
  const expected = (rowBytes + 1) * height
  if (raw.length < expected) throw new ToolkitError('FRAMES-1003', 'truncated APNG frame data')
  const output = new Uint8Array(rowBytes * height)
  let previous = new Uint8Array(rowBytes)
  for (let y = 0; y < height; y += 1) {
    const sourceStart = y * (rowBytes + 1)
    const filter = raw[sourceStart]
    const row = output.subarray(y * rowBytes, (y + 1) * rowBytes)
    for (let x = 0; x < rowBytes; x += 1) {
      const value = raw[sourceStart + 1 + x]
      const left = x >= channels ? row[x - channels] : 0
      const up = previous[x]
      const upLeft = x >= channels ? previous[x - channels] : 0
      if (filter === 0) row[x] = value
      else if (filter === 1) row[x] = (value + left) & 0xff
      else if (filter === 2) row[x] = (value + up) & 0xff
      else if (filter === 3) row[x] = (value + ((left + up) >> 1)) & 0xff
      else if (filter === 4) row[x] = (value + paeth(left, up, upLeft)) & 0xff
      else throw new ToolkitError('FRAMES-1003', 'unsupported PNG filter type')
    }
    previous = row
  }
  return output
}

function toRgba(
  pixels: Uint8Array,
  width: number,
  height: number,
  colorType: number,
  palette: Uint8Array | null,
  transparency: Uint8Array | null,
): Uint8ClampedArray {
  const count = width * height
  const output = new Uint8ClampedArray(count * 4)
  for (let index = 0; index < count; index += 1) {
    const to = index * 4
    if (colorType === 6) {
      output[to] = pixels[index * 4]
      output[to + 1] = pixels[index * 4 + 1]
      output[to + 2] = pixels[index * 4 + 2]
      output[to + 3] = pixels[index * 4 + 3]
    } else if (colorType === 2) {
      const r = pixels[index * 3]
      const g = pixels[index * 3 + 1]
      const b = pixels[index * 3 + 2]
      const transparent = transparency && transparency.length >= 6 && u16be(transparency, 0) === r && u16be(transparency, 2) === g && u16be(transparency, 4) === b
      output[to] = r
      output[to + 1] = g
      output[to + 2] = b
      output[to + 3] = transparent ? 0 : 255
    } else if (colorType === 0) {
      const g = pixels[index]
      const transparent = transparency && transparency.length >= 2 && u16be(transparency, 0) === g
      output[to] = g
      output[to + 1] = g
      output[to + 2] = g
      output[to + 3] = transparent ? 0 : 255
    } else if (colorType === 4) {
      const g = pixels[index * 2]
      output[to] = g
      output[to + 1] = g
      output[to + 2] = g
      output[to + 3] = pixels[index * 2 + 1]
    } else if (colorType === 3) {
      if (!palette) throw new ToolkitError('FRAMES-1003', 'indexed APNG frame has no palette')
      const entry = pixels[index]
      if (entry * 3 + 2 >= palette.length) throw new ToolkitError('FRAMES-1003', 'APNG palette index out of range')
      output[to] = palette[entry * 3]
      output[to + 1] = palette[entry * 3 + 1]
      output[to + 2] = palette[entry * 3 + 2]
      output[to + 3] = transparency && entry < transparency.length ? transparency[entry] : 255
    }
  }
  return output
}

function compositeOver(canvas: Uint8ClampedArray, pixels: Uint8ClampedArray, canvasWidth: number, frame: RawFrame): void {
  for (let y = 0; y < frame.height; y += 1) {
    for (let x = 0; x < frame.width; x += 1) {
      const source = (y * frame.width + x) * 4
      const target = ((frame.yOffset + y) * canvasWidth + frame.xOffset + x) * 4
      const sa = pixels[source + 3]
      if (frame.blendOp === 0) {
        canvas[target] = pixels[source]
        canvas[target + 1] = pixels[source + 1]
        canvas[target + 2] = pixels[source + 2]
        canvas[target + 3] = sa
      } else {
        if (sa === 0) continue
        const da = canvas[target + 3]
        if (sa === 255 || da === 0) {
          canvas[target] = pixels[source]
          canvas[target + 1] = pixels[source + 1]
          canvas[target + 2] = pixels[source + 2]
          canvas[target + 3] = sa
          continue
        }
        const s = sa / 255
        const d = da / 255
        const outA = s + d * (1 - s)
        canvas[target] = Math.round((pixels[source] * s + canvas[target] * d * (1 - s)) / outA)
        canvas[target + 1] = Math.round((pixels[source + 1] * s + canvas[target + 1] * d * (1 - s)) / outA)
        canvas[target + 2] = Math.round((pixels[source + 2] * s + canvas[target + 2] * d * (1 - s)) / outA)
        canvas[target + 3] = Math.round(outA * 255)
      }
    }
  }
}

function clearRect(canvas: Uint8ClampedArray, canvasWidth: number, frame: { xOffset: number; yOffset: number; width: number; height: number }): void {
  for (let y = 0; y < frame.height; y += 1) {
    for (let x = 0; x < frame.width; x += 1) {
      const at = ((frame.yOffset + y) * canvasWidth + frame.xOffset + x) * 4
      canvas[at] = 0
      canvas[at + 1] = 0
      canvas[at + 2] = 0
      canvas[at + 3] = 0
    }
  }
}

/** Parses APNG chunks and composites frames (8-bit non-interlaced RGBA/RGB/gray/indexed). */
export async function parseApng(
  bytes: Uint8Array,
  inflate: InflateFn,
  limits: AnimationLimits = ANIMATION_LIMITS,
): Promise<ApngAnimation> {
  if (bytes.length < 8 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) {
    throw new ToolkitError('FRAMES-1003', 'not a PNG/APNG file')
  }
  const chunks = readChunks(bytes)
  const ihdr = chunks.find((chunk) => chunk.type === 'IHDR')?.data
  if (!ihdr || ihdr.length < 13) throw new ToolkitError('FRAMES-1003', 'APNG has no valid IHDR')
  const width = u32be(ihdr, 0)
  const height = u32be(ihdr, 4)
  const bitDepth = ihdr[8]
  const colorType = ihdr[9]
  const interlace = ihdr[12]
  if (bitDepth !== 8 || !([0, 2, 3, 4, 6] as number[]).includes(colorType) || interlace !== 0) {
    throw new ToolkitError('FRAMES-1003', 'only 8-bit non-interlaced APNG frames are supported')
  }
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1
  let palette: Uint8Array | null = null
  let transparency: Uint8Array | null = null
  let frameCount = 0
  let plays = 0
  let sawControl = false
  const rawFrames: RawFrame[] = []
  const firstIdat = chunks.findIndex((chunk) => chunk.type === 'IDAT')
  const firstFctl = chunks.findIndex((chunk) => chunk.type === 'fcTL')
  if (firstFctl < 0 || firstIdat < 0 || firstFctl > firstIdat) {
    // A static PNG has no acTL/fcTL; an APNG must have its first fcTL before IDAT or fdAT frames.
    if (!chunks.some((chunk) => chunk.type === 'acTL')) throw new ToolkitError('FRAMES-1003', 'static PNG is not an APNG animation')
  }
  const defaultIsFrame = firstFctl >= 0 && firstIdat >= 0 && firstFctl < firstIdat

  for (const chunk of chunks) {
    if (chunk.type === 'PLTE') palette = chunk.data
    else if (chunk.type === 'tRNS') transparency = chunk.data
    else if (chunk.type === 'acTL') {
      if (chunk.data.length < 8) throw new ToolkitError('FRAMES-1003', 'invalid acTL chunk')
      frameCount = u32be(chunk.data, 0)
      plays = u32be(chunk.data, 4)
      sawControl = true
      if (frameCount < 1) throw new ToolkitError('FRAMES-1003', 'APNG declares no frames')
      assertAnimationLimits({ width, height, frameCount }, limits)
    } else if (chunk.type === 'fcTL') {
      if (chunk.data.length < 26) throw new ToolkitError('FRAMES-1003', 'invalid fcTL chunk')
      const frame: RawFrame = {
        width: u32be(chunk.data, 4),
        height: u32be(chunk.data, 8),
        xOffset: u32be(chunk.data, 12),
        yOffset: u32be(chunk.data, 16),
        delayNum: u16be(chunk.data, 20),
        delayDen: u16be(chunk.data, 22),
        disposeOp: chunk.data[24],
        blendOp: chunk.data[25],
        parts: [],
      }
      if (frame.width < 1 || frame.height < 1 || frame.xOffset + frame.width > width || frame.yOffset + frame.height > height) {
        throw new ToolkitError('FRAMES-1003', 'APNG frame outside canvas')
      }
      if (frame.disposeOp > 2 || frame.blendOp > 1) throw new ToolkitError('FRAMES-1003', 'invalid APNG frame control')
      rawFrames.push(frame)
      if (rawFrames.length > limits.maxFrames) throw new ToolkitError('FRAMES-1004', `animation has more than ${limits.maxFrames} frames`)
    } else if (chunk.type === 'IDAT') {
      if (defaultIsFrame && rawFrames.length === 1 && rawFrames[0].parts.length === 0) rawFrames[0].parts.push(chunk.data)
      else if (defaultIsFrame && rawFrames.length >= 1) rawFrames[0].parts.push(chunk.data)
    } else if (chunk.type === 'fdAT') {
      if (chunk.data.length < 4) throw new ToolkitError('FRAMES-1003', 'invalid fdAT chunk')
      if (rawFrames.length === 0) throw new ToolkitError('FRAMES-1003', 'fdAT before fcTL')
      rawFrames[rawFrames.length - 1].parts.push(chunk.data.subarray(4))
    }
  }
  if (!sawControl || rawFrames.length === 0 || rawFrames.length !== frameCount) {
    throw new ToolkitError('FRAMES-1003', 'APNG frame count mismatch')
  }
  for (const frame of rawFrames) {
    if (frame.parts.length === 0) throw new ToolkitError('FRAMES-1003', 'APNG frame has no image data')
  }
  assertAnimationLimits({ width, height, frameCount }, limits)

  const canvas = new Uint8ClampedArray(width * height * 4)
  let previous: RawFrame | null = null
  let previousSnapshot: Uint8ClampedArray | null = null
  const frames: ApngFrame[] = []
  for (const frame of rawFrames) {
    if (previous) {
      if (previous.disposeOp === 1) clearRect(canvas, width, previous)
      else if (previous.disposeOp === 2 && previousSnapshot) canvas.set(previousSnapshot)
    }
    const snapshotBefore = frame.disposeOp === 2 ? new Uint8ClampedArray(canvas) : null
    const compressed = new Uint8Array(frame.parts.reduce((sum, part) => sum + part.length, 0))
    let cursor = 0
    for (const part of frame.parts) {
      compressed.set(part, cursor)
      cursor += part.length
    }
    const expected = (frame.width * channels + 1) * frame.height
    let raw: Uint8Array
    try {
      raw = await inflate(compressed, expected)
    } catch (error) {
      if (error instanceof Error && error.message === 'inflate output exceeds limit') {
        throw new ToolkitError('FRAMES-1003', 'APNG frame data expands beyond expected size')
      }
      throw new ToolkitError('FRAMES-1003', 'APNG frame data could not be inflated')
    }
    const filtered = raw.length > expected ? raw.subarray(0, expected) : raw
    const pixels = unfilter(filtered, frame.width, frame.height, channels)
    const rgba = toRgba(pixels, frame.width, frame.height, colorType, palette, transparency)
    compositeOver(canvas, rgba, width, frame)
    const delayDen = frame.delayDen === 0 ? 100 : frame.delayDen
    frames.push({
      data: new Uint8ClampedArray(canvas),
      delayMs: Math.round((frame.delayNum * 1000) / delayDen),
      delayNum: frame.delayNum,
      delayDen,
      disposeOp: frame.disposeOp,
      blendOp: frame.blendOp,
      xOffset: frame.xOffset,
      yOffset: frame.yOffset,
      width: frame.width,
      height: frame.height,
      transparent: colorType === 4 || colorType === 6 || transparency !== null,
    })
    previous = frame
    previousSnapshot = snapshotBefore
  }
  return { width, height, plays, frames }
}
