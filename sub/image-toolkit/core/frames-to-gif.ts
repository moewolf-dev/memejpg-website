import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'
import { quantizeRgbaPixels } from './quantize'

export const MIN_GIF_FRAMES = 2
export const MAX_GIF_FRAMES = 60
export const MAX_GIF_EDGE = 2048
export const MAX_GIF_FRAME_PIXELS = 1_000_000
export const MAX_GIF_TOTAL_PIXELS = 8_000_000
export const MAX_GIF_OPERATIONS = 128_000_000
export const MAX_GIF_OUTPUT_BYTES = 64 * 1024 * 1024
export const MIN_GIF_DELAY_MS = 10
export const MAX_GIF_DELAY_MS = 10_000
export const MIN_GIF_LOOP = 0
export const MAX_GIF_LOOP = 65_535
export const DEFAULT_FRAMES_TO_GIF_CONFIG: FramesToGifConfig = {
  delayMs: 100,
  loop: 0,
  transparent: false,
  background: '#ffffff',
}
export const FRAMES_TO_GIF_SEMANTICS =
  'animated GIF89a with local color tables per frame, full-canvas frames in picker selection order, equal dimensions required, disposal method 2 (restore to background) every frame to avoid ghosting; per-frame deterministic independent median-cut palette <=256 entries (reserved transparent index 0 when transparent=true; alpha<128 transparent, alpha>=128 opaque RGB straight); transparent=false composites every frame over explicit #rrggbb background and writes opaque frames; GCE delay = round(delayMs/10) centiseconds with minimum 1 cs (reported actual ms), NETSCAPE2.0 loop extension with loop 0..65535 (0=infinite); pure TypeScript LZW encoder with clear/EOI and sub-blocks <=255; limits frames/edge/pixels/operations/output bytes; no metadata, scripts, links or external dependencies; not GIF splitting/frame extraction'

export interface FramesToGifConfig {
  delayMs: number
  loop: number
  transparent: boolean
  background: string
}

export interface GifFrameInput {
  data: Uint8Array | Uint8ClampedArray
  width: number
  height: number
}

export interface FramesToGifOptions {
  shouldCancel?: () => boolean
}

export interface FramesToGifReport {
  width: number
  height: number
  frames: number
  delayMs: number
  requestedDelayMs: number
  loop: number
  transparent: boolean
  background: string
  framePaletteEntries: number[]
  totalPixels: number
  outputBytes: number
  operations: number
  semantics: string
}

export interface FramesToGifResult extends FramesToGifReport {
  bytes: Uint8Array
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isDelay(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_GIF_DELAY_MS && value <= MAX_GIF_DELAY_MS
}

function isLoop(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_GIF_LOOP && value <= MAX_GIF_LOOP
}

function isHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

export function normalizeFramesToGifConfig(
  input: unknown,
  base: FramesToGifConfig = DEFAULT_FRAMES_TO_GIF_CONFIG,
): { config: FramesToGifConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.delayMs !== undefined) {
    const value = toNumber(patch.delayMs)
    if (isDelay(value)) config.delayMs = value
    else warnings.push({ field: 'delayMs', reason: `expected-integer-${MIN_GIF_DELAY_MS}-${MAX_GIF_DELAY_MS}` })
  }
  if (patch.loop !== undefined) {
    const value = toNumber(patch.loop)
    if (isLoop(value)) config.loop = value
    else warnings.push({ field: 'loop', reason: `expected-integer-${MIN_GIF_LOOP}-${MAX_GIF_LOOP}` })
  }
  if (patch.transparent !== undefined) {
    if (typeof patch.transparent === 'boolean') config.transparent = patch.transparent
    else warnings.push({ field: 'transparent', reason: 'expected-boolean' })
  }
  if (patch.background !== undefined) {
    if (isHex(patch.background)) config.background = patch.background.toLowerCase()
    else warnings.push({ field: 'background', reason: 'expected-hex-rrggbb' })
  }
  return { config, warnings }
}

export function parseFramesToGifConfig(input: unknown): FramesToGifConfig {
  if (input == null) return { ...DEFAULT_FRAMES_TO_GIF_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('GIFSEQ-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: FramesToGifConfig = { ...DEFAULT_FRAMES_TO_GIF_CONFIG }
  if (patch.delayMs !== undefined) {
    const value = toNumber(patch.delayMs)
    if (!isDelay(value)) throw new E('GIFSEQ-1001', `delayMs must be an integer ${MIN_GIF_DELAY_MS}..${MAX_GIF_DELAY_MS}`)
    config.delayMs = value
  }
  if (patch.loop !== undefined) {
    const value = toNumber(patch.loop)
    if (!isLoop(value)) throw new E('GIFSEQ-1001', `loop must be an integer ${MIN_GIF_LOOP}..${MAX_GIF_LOOP}`)
    config.loop = value
  }
  if (patch.transparent !== undefined) {
    if (typeof patch.transparent !== 'boolean') throw new E('GIFSEQ-1001', 'transparent must be a boolean')
    config.transparent = patch.transparent
  }
  if (patch.background !== undefined) {
    if (!isHex(patch.background)) throw new E('GIFSEQ-1001', 'background must be #rrggbb')
    config.background = patch.background.toLowerCase()
  }
  return config
}

function hexRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function u16le(value: number): [number, number] {
  return [value & 0xff, (value >> 8) & 0xff]
}

/** Encode palette indices into raw GIF LZW code bytes (LSB-first, packed into bytes). Exported for bit-level unit tests. */
export function encodeGifLzwCodeBits(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clear = 1 << minCodeSize
  const eoi = clear + 1
  const bytes: number[] = []
  let bitBuffer = 0
  let bitCount = 0
  const writeCode = (code: number, codeSize: number) => {
    bitBuffer |= code << bitCount
    bitCount += codeSize
    while (bitCount >= 8) {
      bytes.push(bitBuffer & 0xff)
      bitBuffer >>>= 8
      bitCount -= 8
    }
  }
  let codeSize = minCodeSize + 1
  let nextCode = eoi + 1
  let dictionary = new Map<number, number>()
  writeCode(clear, codeSize)
  if (indices.length === 0) {
    writeCode(eoi, codeSize)
  } else {
    let prefix = indices[0]
    for (let i = 1; i < indices.length; i += 1) {
      const suffix = indices[i]
      const key = (prefix << 8) | suffix
      const existing = dictionary.get(key)
      if (existing !== undefined) {
        prefix = existing
        continue
      }
      writeCode(prefix, codeSize)
      if (nextCode < 4096) {
        dictionary.set(key, nextCode)
        nextCode += 1
        if (nextCode > 1 << codeSize && codeSize < 12) codeSize += 1
      } else {
        writeCode(clear, codeSize)
        dictionary = new Map<number, number>()
        codeSize = minCodeSize + 1
        nextCode = eoi + 1
      }
      prefix = suffix
    }
    writeCode(prefix, codeSize)
    // The decoder still adds one dictionary entry after reading the final
    // data prefix (oldCode >= 0, nextCode < 4096). If that entry lands exactly
    // on the current width boundary, the decoder widens its code size before
    // reading the next code, so EOI must be written at the widened width too
    // (maximum 12 bits). Without this, the bitstream can be one bit short
    // at EOI for sequences like 4 colors / 11 symbols.
    if (nextCode < 4096 && nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
    writeCode(eoi, codeSize)
  }
  if (bitCount > 0) bytes.push(bitBuffer & 0xff)
  return Uint8Array.from(bytes)
}

function lzwSubBlocks(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const data = encodeGifLzwCodeBits(indices, minCodeSize)
  const parts: Uint8Array[] = []
  let total = 0
  for (let offset = 0; offset < data.length; offset += 255) {
    const length = Math.min(255, data.length - offset)
    const block = new Uint8Array(1 + length)
    block[0] = length
    block.set(data.subarray(offset, offset + length), 1)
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

function nextPowerOfTwo(value: number): number {
  let size = 2
  while (size < value) size <<= 1
  return Math.min(256, size)
}

/** Compose equal-size frames into a real animated GIF89a with per-frame local palettes. */
export function encodeAnimatedGif(
  frames: GifFrameInput[],
  rawConfig: unknown,
  options: FramesToGifOptions = {},
): FramesToGifResult {
  if (!Array.isArray(frames) || frames.length < MIN_GIF_FRAMES) throw new E('GIFSEQ-1006', `need at least ${MIN_GIF_FRAMES} frame images`)
  if (frames.length > MAX_GIF_FRAMES) throw new E('GIFSEQ-1004', `at most ${MAX_GIF_FRAMES} frames`)
  const config = parseFramesToGifConfig(rawConfig)
  const width = frames[0].width
  const height = frames[0].height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('GIFSEQ-1001', 'invalid frame dimensions')
  if (width > MAX_GIF_EDGE || height > MAX_GIF_EDGE || width * height > MAX_GIF_FRAME_PIXELS) throw new E('GIFSEQ-1004', 'frame dimension limit exceeded')
  let totalPixels = 0
  for (const frame of frames) {
    if (frame.width !== width || frame.height !== height) throw new E('GIFSEQ-1005', 'all frames must have equal dimensions')
    if (frame.data.length < width * height * 4) throw new E('GIFSEQ-1001', 'invalid frame pixel buffer')
    totalPixels += width * height
  }
  if (totalPixels > MAX_GIF_TOTAL_PIXELS) throw new E('GIFSEQ-1004', 'total frame pixel/memory limit exceeded')
  const operations = totalPixels * 4 + frames.length * 4096 * 256
  if (!Number.isFinite(operations) || operations > MAX_GIF_OPERATIONS) throw new E('GIFSEQ-1004', 'operation limit exceeded')
  const delayCs = Math.max(1, Math.min(65535, Math.round(config.delayMs / 10)))
  const actualDelayMs = delayCs * 10
  const background = hexRgb(config.background)
  const parts: Uint8Array[] = []
  const push = (...bytes: number[]) => parts.push(Uint8Array.from(bytes))
  const pushString = (text: string) => parts.push(Uint8Array.from(text, (char) => char.charCodeAt(0)))
  pushString('GIF89a')
  push(...u16le(width), ...u16le(height), 0x70, 0, 0) // no global palette, 8-bit color resolution
  // NETSCAPE2.0 loop extension
  push(0x21, 0xff, 0x0b)
  pushString('NETSCAPE2.0')
  push(0x03, 0x01, ...u16le(config.loop), 0x00)
  const framePaletteEntries: number[] = []
  for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
    if (options.shouldCancel?.()) throw new E('GIFSEQ-9001', 'cancelled')
    const frame = frames[frameIndex]
    const pixels = width * height
    const quantized = config.transparent
      ? quantizeRgbaPixels(frame.data, pixels, 256, { reserveTransparent: true, binaryThreshold: 128 })
      : quantizeRgbaPixels(frame.data, pixels, 256, { flattenColor: background })
    const palette = quantized.palette
    const tableSize = nextPowerOfTwo(palette.length)
    let tableBits = 1
    while ((1 << tableBits) < tableSize) tableBits += 1
    const minCodeSize = Math.max(2, tableBits)
    const table = new Uint8Array(tableSize * 3)
    for (let i = 0; i < palette.length; i += 1) {
      table[i * 3] = palette[i].r
      table[i * 3 + 1] = palette[i].g
      table[i * 3 + 2] = palette[i].b
    }
    framePaletteEntries.push(palette.length)
    // Graphic Control Extension: disposal=2, delay in centiseconds, optional transparent index 0.
    const packed = 0x08 | (config.transparent ? 0x01 : 0x00)
    push(0x21, 0xf9, 0x04, packed, ...u16le(delayCs), 0x00, 0x00)
    // Image Descriptor with local color table.
    push(0x2c, 0x00, 0x00, 0x00, 0x00, ...u16le(width), ...u16le(height), 0x80 | (tableBits - 1))
    parts.push(table)
    push(minCodeSize)
    parts.push(lzwSubBlocks(quantized.indices, minCodeSize))
    let partialBytes = 0
    for (const part of parts) partialBytes += part.length
    if (!Number.isFinite(partialBytes) || partialBytes > MAX_GIF_OUTPUT_BYTES) throw new E('GIFSEQ-1004', 'output byte limit exceeded')
  }
  push(0x3b)
  let total = 0
  for (const part of parts) total += part.length
  if (total > MAX_GIF_OUTPUT_BYTES) throw new E('GIFSEQ-1004', 'output byte limit exceeded')
  const bytes = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    bytes.set(part, cursor)
    cursor += part.length
  }
  return {
    bytes,
    width,
    height,
    frames: frames.length,
    delayMs: actualDelayMs,
    requestedDelayMs: config.delayMs,
    loop: config.loop,
    transparent: config.transparent,
    background: config.background,
    framePaletteEntries,
    totalPixels,
    outputBytes: bytes.length,
    operations,
    semantics: FRAMES_TO_GIF_SEMANTICS,
  }
}
