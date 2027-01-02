import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'
import { encodeGifLzwCodeBits } from './frames-to-gif'
import { parseGif, type GifAnimation, type GifFrame } from './gif'
import { quantizeRgbaPixels } from './quantize'

export const MIN_GIFEDIT_FRAMES = 2
export const MAX_GIFEDIT_FRAMES = 100
export const MAX_GIFEDIT_INPUT_BYTES = 32 * 1024 * 1024
export const MAX_GIFEDIT_EDGE = 2048
export const MAX_GIFEDIT_PIXELS_PER_FRAME = 1_000_000
export const MAX_GIFEDIT_TOTAL_PIXELS = 8_000_000
export const MAX_GIFEDIT_OPERATIONS = 128_000_000
export const MAX_GIFEDIT_OUTPUT_BYTES = 64 * 1024 * 1024
export const MIN_GIFEDIT_SPEED = 0.25
export const MAX_GIFEDIT_SPEED = 4
export const MIN_GIFEDIT_STEP = 1
export const MAX_GIFEDIT_STEP = 10
export const MIN_GIFEDIT_LOOP = 0
export const MAX_GIFEDIT_LOOP = 65_535
export const GIFEDIT_START_RANGE = [1, MAX_GIFEDIT_FRAMES] as const
export const GIFEDIT_END_RANGE = [0, MAX_GIFEDIT_FRAMES] as const
export const GIF_EDIT_SEMANTICS =
  'animated GIF timeline editor for real animated GIF input (GIF87a/GIF89a): local/global color tables, local frame rectangles, transparency, interlacing and disposal methods 0-3 are composited into complete full-canvas RGBA frames; edits apply deterministically: 1-based inclusive frame range startFrame..endFrame (endFrame=0 means the last frame), optional reverse, then frameStep decimation keeping indices 0,step,2*step,...; at least 2 output frames are required; speed multiplier scales each delay to delayCs=clamp(round(originalDelayMs/speed/10),1,65535) (reported delayMs=delayCs*10); loop 0..65535 is written as NETSCAPE2.0; output is a new GIF89a with full-canvas local-palette frames, disposal method 2, transparent index 0 when any composited pixel has alpha<128 (otherwise opaque), deterministic independent median-cut quantization to <=256 entries; not frame extraction/splitting and not static image sequence composition'

export interface GifEditConfig {
  startFrame: number
  endFrame: number
  reverse: boolean
  speed: number
  frameStep: number
  loop: number
}

export const DEFAULT_GIF_EDIT_CONFIG: GifEditConfig = {
  startFrame: 1,
  endFrame: 0,
  reverse: false,
  speed: 1,
  frameStep: 1,
  loop: 0,
}

export interface GifEditOptions {
  shouldCancel?: () => boolean
}

export interface GifEditReport {
  width: number
  height: number
  sourceFrames: number
  outputFrames: number
  startFrame: number
  endFrame: number
  reverse: boolean
  speed: number
  frameStep: number
  loop: number
  sourceLoop: number | null
  frameDelaysMs: number[]
  transparentFrames: number
  sourcePixels: number
  totalPixels: number
  operations: number
  outputBytes: number
  semantics: string
}

export interface GifEditResult extends GifEditReport {
  bytes: Uint8Array
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isStart(value: number): boolean {
  return Number.isInteger(value) && value >= GIFEDIT_START_RANGE[0] && value <= GIFEDIT_START_RANGE[1]
}

function isEnd(value: number): boolean {
  return Number.isInteger(value) && value >= GIFEDIT_END_RANGE[0] && value <= GIFEDIT_END_RANGE[1]
}

function isSpeed(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_GIFEDIT_SPEED && value <= MAX_GIFEDIT_SPEED
}

function isStep(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_GIFEDIT_STEP && value <= MAX_GIFEDIT_STEP
}

function isLoop(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_GIFEDIT_LOOP && value <= MAX_GIFEDIT_LOOP
}

export function normalizeGifEditConfig(
  input: unknown,
  base: GifEditConfig = DEFAULT_GIF_EDIT_CONFIG,
): { config: GifEditConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.startFrame !== undefined) {
    const value = toNumber(patch.startFrame)
    if (isStart(value)) config.startFrame = value
    else warnings.push({ field: 'startFrame', reason: `expected-integer-${GIFEDIT_START_RANGE[0]}-${GIFEDIT_START_RANGE[1]}` })
  }
  if (patch.endFrame !== undefined) {
    const value = toNumber(patch.endFrame)
    if (isEnd(value)) config.endFrame = value
    else warnings.push({ field: 'endFrame', reason: `expected-integer-${GIFEDIT_END_RANGE[0]}-${GIFEDIT_END_RANGE[1]}` })
  }
  if (patch.reverse !== undefined) {
    if (typeof patch.reverse === 'boolean') config.reverse = patch.reverse
    else warnings.push({ field: 'reverse', reason: 'expected-boolean' })
  }
  if (patch.speed !== undefined) {
    const value = toNumber(patch.speed)
    if (isSpeed(value)) config.speed = value
    else warnings.push({ field: 'speed', reason: `expected-number-${MIN_GIFEDIT_SPEED}-${MAX_GIFEDIT_SPEED}` })
  }
  if (patch.frameStep !== undefined) {
    const value = toNumber(patch.frameStep)
    if (isStep(value)) config.frameStep = value
    else warnings.push({ field: 'frameStep', reason: `expected-integer-${MIN_GIFEDIT_STEP}-${MAX_GIFEDIT_STEP}` })
  }
  if (patch.loop !== undefined) {
    const value = toNumber(patch.loop)
    if (isLoop(value)) config.loop = value
    else warnings.push({ field: 'loop', reason: `expected-integer-${MIN_GIFEDIT_LOOP}-${MAX_GIFEDIT_LOOP}` })
  }
  return { config, warnings }
}

export function parseGifEditConfig(input: unknown): GifEditConfig {
  if (input == null) return { ...DEFAULT_GIF_EDIT_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('GIFEDIT-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: GifEditConfig = { ...DEFAULT_GIF_EDIT_CONFIG }
  if (patch.startFrame !== undefined) {
    const value = toNumber(patch.startFrame)
    if (!isStart(value)) throw new E('GIFEDIT-1001', `startFrame must be an integer ${GIFEDIT_START_RANGE[0]}..${GIFEDIT_START_RANGE[1]}`)
    config.startFrame = value
  }
  if (patch.endFrame !== undefined) {
    const value = toNumber(patch.endFrame)
    if (!isEnd(value)) throw new E('GIFEDIT-1001', `endFrame must be an integer ${GIFEDIT_END_RANGE[0]}..${GIFEDIT_END_RANGE[1]}`)
    config.endFrame = value
  }
  if (patch.reverse !== undefined) {
    if (typeof patch.reverse !== 'boolean') throw new E('GIFEDIT-1001', 'reverse must be a boolean')
    config.reverse = patch.reverse
  }
  if (patch.speed !== undefined) {
    const value = toNumber(patch.speed)
    if (!isSpeed(value)) throw new E('GIFEDIT-1001', `speed must be a number ${MIN_GIFEDIT_SPEED}..${MAX_GIFEDIT_SPEED}`)
    config.speed = value
  }
  if (patch.frameStep !== undefined) {
    const value = toNumber(patch.frameStep)
    if (!isStep(value)) throw new E('GIFEDIT-1001', `frameStep must be an integer ${MIN_GIFEDIT_STEP}..${MAX_GIFEDIT_STEP}`)
    config.frameStep = value
  }
  if (patch.loop !== undefined) {
    const value = toNumber(patch.loop)
    if (!isLoop(value)) throw new E('GIFEDIT-1001', `loop must be an integer ${MIN_GIFEDIT_LOOP}..${MAX_GIFEDIT_LOOP}`)
    config.loop = value
  }
  return config
}

function u16le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8)
}

function pair16(value: number): [number, number] {
  return [value & 0xff, (value >> 8) & 0xff]
}

function decodeAnimatedInput(bytes: Uint8Array): GifAnimation {
  if (!(bytes instanceof Uint8Array)) throw new E('GIFEDIT-1001', 'GIF input must be a Uint8Array')
  if (bytes.length > MAX_GIFEDIT_INPUT_BYTES) throw new E('GIFEDIT-1004', 'input file byte limit exceeded')
  if (bytes.length < 13) throw new E('GIFEDIT-1002', 'not a GIF file')
  const magic = String.fromCharCode(...bytes.subarray(0, 6))
  if (magic !== 'GIF87a' && magic !== 'GIF89a') throw new E('GIFEDIT-1002', 'not a GIF file')
  const screenWidth = u16le(bytes, 6)
  const screenHeight = u16le(bytes, 8)
  if (screenWidth < 1 || screenHeight < 1) throw new E('GIFEDIT-1002', 'GIF has invalid dimensions')
  if (screenWidth > MAX_GIFEDIT_EDGE || screenHeight > MAX_GIFEDIT_EDGE || screenWidth * screenHeight > MAX_GIFEDIT_PIXELS_PER_FRAME) {
    throw new E('GIFEDIT-1004', 'GIF dimensions exceed limits')
  }
  try {
    return parseGif(bytes, {
      maxFrames: MAX_GIFEDIT_FRAMES,
      maxPixelsPerFrame: MAX_GIFEDIT_PIXELS_PER_FRAME,
      maxTotalPixels: MAX_GIFEDIT_TOTAL_PIXELS,
    })
  } catch (error) {
    if (error instanceof E) {
      const suffix = error.code.slice(error.code.lastIndexOf('-') + 1)
      if (suffix === '1004') throw new E('GIFEDIT-1004', error.message)
      throw new E('GIFEDIT-1002', error.message)
    }
    throw new E('GIFEDIT-1002', error instanceof Error ? error.message : String(error))
  }
}

function nextPowerOfTwo(value: number): number {
  let size = 2
  while (size < value) size <<= 1
  return Math.min(256, size)
}

function lzwSubBlocks(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const raw = encodeGifLzwCodeBits(indices, minCodeSize)
  const parts: Uint8Array[] = []
  let total = 0
  for (let offset = 0; offset < raw.length; offset += 255) {
    const length = Math.min(255, raw.length - offset)
    const block = new Uint8Array(1 + length)
    block[0] = length
    block.set(raw.subarray(offset, offset + length), 1)
    parts.push(block)
    total += block.length
  }
  parts.push(Uint8Array.from([0]))
  total += 1
  const out = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    out.set(part, cursor)
    cursor += part.length
  }
  return out
}

function selectFrames(frames: GifFrame[], config: GifEditConfig): { frames: GifFrame[]; start: number; end: number } {
  const start = config.startFrame - 1
  if (start < 0 || start >= frames.length) throw new E('GIFEDIT-1001', 'startFrame is outside the GIF frame range')
  const endExclusive = config.endFrame === 0 ? frames.length : config.endFrame
  if (endExclusive > frames.length) throw new E('GIFEDIT-1001', 'endFrame is outside the GIF frame range')
  if (endExclusive <= start) throw new E('GIFEDIT-1001', 'endFrame must be greater than or equal to startFrame')
  const trimmed = frames.slice(start, endExclusive)
  const ordered = config.reverse ? trimmed.slice().reverse() : trimmed
  const kept = ordered.filter((_, index) => index % config.frameStep === 0)
  if (kept.length < MIN_GIFEDIT_FRAMES) throw new E('GIFEDIT-1001', `edited timeline must keep at least ${MIN_GIFEDIT_FRAMES} frames`)
  return { frames: kept, start: start + 1, end: endExclusive }
}

function encodeEditedGif(
  animation: GifAnimation,
  frames: GifFrame[],
  delaysCs: number[],
  config: GifEditConfig,
  options: GifEditOptions,
): { bytes: Uint8Array; transparentFrames: number; operations: number } {
  const width = animation.width
  const height = animation.height
  const pixelCount = width * height
  const parts: Uint8Array[] = []
  let total = 0
  const append = (part: Uint8Array) => {
    parts.push(part)
    total += part.length
    if (!Number.isFinite(total) || total > MAX_GIFEDIT_OUTPUT_BYTES) throw new E('GIFEDIT-1004', 'output byte limit exceeded')
  }
  const pushBytes = (...values: number[]) => append(Uint8Array.from(values))
  const pushText = (text: string) => append(Uint8Array.from(text, (char) => char.charCodeAt(0)))
  pushText('GIF89a')
  pushBytes(...pair16(width), ...pair16(height), 0x70, 0, 0)
  pushBytes(0x21, 0xff, 0x0b)
  pushText('NETSCAPE2.0')
  pushBytes(0x03, 0x01, ...pair16(config.loop), 0x00)
  let transparentFrames = 0
  let operations = 0
  for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
    if (options.shouldCancel?.()) throw new E('GIFEDIT-9001', 'cancelled')
    const frame = frames[frameIndex]
    let hasTransparent = false
    for (let i = 0; i < pixelCount; i += 1) {
      if (frame.data[i * 4 + 3] < 128) {
        hasTransparent = true
        break
      }
    }
    if (hasTransparent) transparentFrames += 1
    const quantized = hasTransparent
      ? quantizeRgbaPixels(frame.data, pixelCount, 256, { reserveTransparent: true, binaryThreshold: 128 })
      : quantizeRgbaPixels(frame.data, pixelCount, 256)
    operations += pixelCount * (hasTransparent ? 8 : 6) + quantized.palette.length * 256
    if (!Number.isFinite(operations) || operations > MAX_GIFEDIT_OPERATIONS) throw new E('GIFEDIT-1004', 'operation limit exceeded')
    const palette = quantized.palette
    const tableSize = nextPowerOfTwo(palette.length)
    let tableBits = 1
    while ((1 << tableBits) < tableSize) tableBits += 1
    const minCodeSize = Math.max(2, tableBits)
    const table = new Uint8Array(tableSize * 3)
    for (let i = 0; i < palette.length; i += 1) {
      table[i * 3] = palette[i].r & 0xff
      table[i * 3 + 1] = palette[i].g & 0xff
      table[i * 3 + 2] = palette[i].b & 0xff
    }
    const delayCs = delaysCs[frameIndex]
    // Disposal method 2 (restore to background) plus optional transparent index 0.
    const packed = 0x08 | (hasTransparent ? 0x01 : 0x00)
    pushBytes(0x21, 0xf9, 0x04, packed, ...pair16(delayCs), 0x00, 0x00)
    pushBytes(0x2c, 0x00, 0x00, 0x00, 0x00, ...pair16(width), ...pair16(height), 0x80 | (tableBits - 1))
    append(table)
    pushBytes(minCodeSize)
    append(lzwSubBlocks(quantized.indices, minCodeSize))
  }
  pushBytes(0x3b)
  const bytes = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    bytes.set(part, cursor)
    cursor += part.length
  }
  return { bytes, transparentFrames, operations }
}

/** Edit a real animated GIF timeline: trim, reverse, decimate, adjust speed and loop, preserving composited frames. */
export function editGif(
  input: Uint8Array,
  rawConfig: unknown,
  options: GifEditOptions = {},
): GifEditResult {
  if (options.shouldCancel?.()) throw new E('GIFEDIT-9001', 'cancelled')
  const config = parseGifEditConfig(rawConfig)
  const animation = decodeAnimatedInput(input)
  if (animation.frames.length < MIN_GIFEDIT_FRAMES) {
    throw new E('GIFEDIT-1002', `GIF must contain at least ${MIN_GIFEDIT_FRAMES} frames`)
  }
  const sourcePixels = animation.width * animation.height * animation.frames.length
  if (sourcePixels > MAX_GIFEDIT_TOTAL_PIXELS) throw new E('GIFEDIT-1004', 'total frame pixel limit exceeded')
  if (options.shouldCancel?.()) throw new E('GIFEDIT-9001', 'cancelled')
  const selection = selectFrames(animation.frames, config)
  const delaysCs = selection.frames.map((frame) => {
    const sourceDelayMs = Math.max(0, Number.isFinite(frame.delayMs) ? frame.delayMs : 0)
    return Math.min(65535, Math.max(1, Math.round(sourceDelayMs / config.speed / 10)))
  })
  const encoded = encodeEditedGif(animation, selection.frames, delaysCs, config, options)
  if (options.shouldCancel?.()) throw new E('GIFEDIT-9001', 'cancelled')
  const totalPixels = animation.width * animation.height * selection.frames.length
  const operations = sourcePixels * 2 + encoded.operations
  if (!Number.isFinite(operations) || operations > MAX_GIFEDIT_OPERATIONS) throw new E('GIFEDIT-1004', 'operation limit exceeded')
  return {
    bytes: encoded.bytes,
    width: animation.width,
    height: animation.height,
    sourceFrames: animation.frames.length,
    outputFrames: selection.frames.length,
    startFrame: selection.start,
    endFrame: selection.end,
    reverse: config.reverse,
    speed: config.speed,
    frameStep: config.frameStep,
    loop: config.loop,
    sourceLoop: animation.loop,
    frameDelaysMs: delaysCs.map((cs) => cs * 10),
    transparentFrames: encoded.transparentFrames,
    sourcePixels,
    totalPixels,
    operations,
    outputBytes: encoded.bytes.length,
    semantics: GIF_EDIT_SEMANTICS,
  }
}
