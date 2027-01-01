import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'
import { encodeRgbaPng } from './png-encode'

export const MIN_GRID_SCALE = 4
export const MAX_GRID_SCALE = 64
export const MIN_GRID_LABEL_EVERY = 1
export const MAX_GRID_LABEL_EVERY = 16
export const GRID_RULER_PX = 28
export const DEFAULT_PIXEL_GRID_CONFIG: PixelGridConfig = { scale: 16, labelEvery: 1 }
export const MAX_GRID_SOURCE_EDGE = 4096
export const MAX_GRID_SOURCE_PIXELS = 4_000_000
export const MAX_GRID_OUTPUT_EDGE = 4096
export const MAX_GRID_OUTPUT_PIXELS = 4_000_000
export const MAX_GRID_OPERATIONS = 128_000_000
export const MAX_GRID_OUTPUT_BYTES = 64 * 1024 * 1024
export const PIXEL_GRID_SEMANTICS =
  'pixel-grid PNG export: output size = (28 + sourceWidth*scale) x (28 + sourceHeight*scale), scale integer 4..64, labelEvery integer 1..16; 28px top/left rulers with bitmap digit labels at source coordinates x/y multiples of labelEvery; each source pixel becomes a scale x scale cell aligned at (28+x*scale, 28+y*scale), original straight RGBA inspected locally and composited over a deterministic light checkerboard cell background (alpha=0 hidden RGB never read), grid boundary lines at every cell and stronger major lines at labelEvery coordinates; output opaque RGBA PNG with no metadata; hard limits source/output edge/pixels/operations/output bytes; interactive preview reports original source x,y and RGBA; not simple upscale and not nine-grid slicing'

export interface PixelGridConfig {
  scale: number
  labelEvery: number
}

export interface PixelGridOptions {
  shouldCancel?: () => boolean
}

export interface PixelGridReport {
  sourceWidth: number
  sourceHeight: number
  scale: number
  labelEvery: number
  rulerPx: number
  outputWidth: number
  outputHeight: number
  sourcePixels: number
  transparentSourcePixels: number
  totalOutputPixels: number
  operations: number
  outputBytes: number
  semantics: string
}

export interface PixelGridResult extends PixelGridReport {
  bytes: Uint8Array
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isScale(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_GRID_SCALE && value <= MAX_GRID_SCALE
}

function isLabelEvery(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_GRID_LABEL_EVERY && value <= MAX_GRID_LABEL_EVERY
}

export function normalizePixelGridConfig(
  input: unknown,
  base: PixelGridConfig = DEFAULT_PIXEL_GRID_CONFIG,
): { config: PixelGridConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.scale !== undefined) {
    const value = toNumber(patch.scale)
    if (isScale(value)) config.scale = value
    else warnings.push({ field: 'scale', reason: `expected-integer-${MIN_GRID_SCALE}-${MAX_GRID_SCALE}` })
  }
  if (patch.labelEvery !== undefined) {
    const value = toNumber(patch.labelEvery)
    if (isLabelEvery(value)) config.labelEvery = value
    else warnings.push({ field: 'labelEvery', reason: `expected-integer-${MIN_GRID_LABEL_EVERY}-${MAX_GRID_LABEL_EVERY}` })
  }
  return { config, warnings }
}

export function parsePixelGridConfig(input: unknown): PixelGridConfig {
  if (input == null) return { ...DEFAULT_PIXEL_GRID_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('PGRID-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: PixelGridConfig = { ...DEFAULT_PIXEL_GRID_CONFIG }
  if (patch.scale !== undefined) {
    const value = toNumber(patch.scale)
    if (!isScale(value)) throw new E('PGRID-1001', `scale must be an integer ${MIN_GRID_SCALE}..${MAX_GRID_SCALE}`)
    config.scale = value
  }
  if (patch.labelEvery !== undefined) {
    const value = toNumber(patch.labelEvery)
    if (!isLabelEvery(value)) throw new E('PGRID-1001', `labelEvery must be an integer ${MIN_GRID_LABEL_EVERY}..${MAX_GRID_LABEL_EVERY}`)
    config.labelEvery = value
  }
  return config
}

const DIGITS: Record<string, string[]> = {
  '0': ['11111', '10001', '10001', '10001', '10001', '10001', '11111'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['11111', '00001', '00001', '11111', '10000', '10000', '11111'],
  '3': ['11111', '00001', '00001', '01111', '00001', '00001', '11111'],
  '4': ['10001', '10001', '10001', '11111', '00001', '00001', '00001'],
  '5': ['11111', '10000', '10000', '11111', '00001', '00001', '11111'],
  '6': ['11111', '10000', '10000', '11111', '10001', '10001', '11111'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['11111', '10001', '10001', '11111', '10001', '10001', '11111'],
  '9': ['11111', '10001', '10001', '11111', '00001', '00001', '11111'],
}

function setPixel(buffer: Uint8ClampedArray, width: number, height: number, x: number, y: number, r: number, g: number, b: number): void {
  if (x < 0 || x >= width || y < 0 || y >= height) return
  const at = (y * width + x) * 4
  buffer[at] = r
  buffer[at + 1] = g
  buffer[at + 2] = b
  buffer[at + 3] = 255
}

function drawText(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  text: string,
  startX: number,
  startY: number,
  r: number,
  g: number,
  b: number,
): void {
  let x = startX
  for (const char of text) {
    const glyph = DIGITS[char]
    if (!glyph) continue
    for (let gy = 0; gy < glyph.length; gy += 1) {
      for (let gx = 0; gx < glyph[gy].length; gx += 1) {
        if (glyph[gy][gx] === '1') setPixel(buffer, width, height, x + gx, startY + gy, r, g, b)
      }
    }
    x += 6
  }
}

/** Render a ruler-aligned pixel grid PNG with original-pixel checkerboard compositing. */
export function renderPixelGrid(
  data: Uint8Array | Uint8ClampedArray,
  sourceWidth: number,
  sourceHeight: number,
  rawConfig: unknown,
  options: PixelGridOptions = {},
): PixelGridResult {
  if (!Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) throw new E('PGRID-1001', 'invalid dimensions')
  if (sourceWidth > MAX_GRID_SOURCE_EDGE || sourceHeight > MAX_GRID_SOURCE_EDGE || sourceWidth * sourceHeight > MAX_GRID_SOURCE_PIXELS) throw new E('PGRID-1004', 'source pixel limit exceeded')
  if (data.length < sourceWidth * sourceHeight * 4) throw new E('PGRID-1001', 'invalid pixel buffer')
  const config = parsePixelGridConfig(rawConfig)
  const outputWidth = GRID_RULER_PX + sourceWidth * config.scale
  const outputHeight = GRID_RULER_PX + sourceHeight * config.scale
  if (outputWidth > MAX_GRID_OUTPUT_EDGE || outputHeight > MAX_GRID_OUTPUT_EDGE) throw new E('PGRID-1004', 'output edge limit exceeded')
  const totalOutputPixels = outputWidth * outputHeight
  if (totalOutputPixels > MAX_GRID_OUTPUT_PIXELS) throw new E('PGRID-1004', 'output pixel limit exceeded')
  const operations = totalOutputPixels * 4
  if (!Number.isFinite(operations) || operations > MAX_GRID_OPERATIONS) throw new E('PGRID-1004', 'operation limit exceeded')
  const output = new Uint8ClampedArray(totalOutputPixels * 4)
  // Opaque ruler background.
  for (let i = 0; i < totalOutputPixels; i += 1) {
    const at = i * 4
    output[at] = 247
    output[at + 1] = 248
    output[at + 2] = 250
    output[at + 3] = 255
  }
  let transparentSourcePixels = 0
  for (let y = 0; y < sourceHeight; y += 1) {
    if (options.shouldCancel?.()) throw new E('PGRID-9001', 'cancelled')
    for (let x = 0; x < sourceWidth; x += 1) {
      const at = (y * sourceWidth + x) * 4
      const alpha = data[at + 3]
      if (alpha === 0) transparentSourcePixels += 1
      const checker = (x + y) % 2 === 0 ? 230 : 255
      const r = alpha === 0 ? checker : Math.round((data[at] * alpha + checker * (255 - alpha)) / 255)
      const g = alpha === 0 ? checker : Math.round((data[at + 1] * alpha + checker * (255 - alpha)) / 255)
      const b = alpha === 0 ? checker : Math.round((data[at + 2] * alpha + checker * (255 - alpha)) / 255)
      const startX = GRID_RULER_PX + x * config.scale
      const startY = GRID_RULER_PX + y * config.scale
      for (let dy = 0; dy < config.scale; dy += 1) {
        let cursor = ((startY + dy) * outputWidth + startX) * 4
        for (let dx = 0; dx < config.scale; dx += 1) {
          output[cursor] = r
          output[cursor + 1] = g
          output[cursor + 2] = b
          output[cursor + 3] = 255
          cursor += 4
        }
      }
    }
  }
  // Grid lines aligned exactly on cell boundaries (major lines every labelEvery cells).
  for (let x = 0; x <= sourceWidth; x += 1) {
    if (x % config.labelEvery !== 0 && x !== sourceWidth) {
      const color = [190, 198, 212]
      for (let y = GRID_RULER_PX; y < outputHeight; y += 1) {
        setPixel(output, outputWidth, outputHeight, GRID_RULER_PX + x * config.scale, y, color[0], color[1], color[2])
      }
    } else {
      for (let y = GRID_RULER_PX; y < outputHeight; y += 1) {
        setPixel(output, outputWidth, outputHeight, GRID_RULER_PX + x * config.scale, y, 59, 91, 219)
      }
    }
  }
  for (let y = 0; y <= sourceHeight; y += 1) {
    if (y % config.labelEvery !== 0 && y !== sourceHeight) {
      const color = [190, 198, 212]
      for (let x = GRID_RULER_PX; x < outputWidth; x += 1) {
        setPixel(output, outputWidth, outputHeight, x, GRID_RULER_PX + y * config.scale, color[0], color[1], color[2])
      }
    } else {
      for (let x = GRID_RULER_PX; x < outputWidth; x += 1) {
        setPixel(output, outputWidth, outputHeight, x, GRID_RULER_PX + y * config.scale, 59, 91, 219)
      }
    }
  }
  // Ruler tick marks and coordinate labels.
  for (let x = 0; x < sourceWidth; x += config.labelEvery) {
    const outX = GRID_RULER_PX + x * config.scale
    for (let y = GRID_RULER_PX - 4; y < GRID_RULER_PX; y += 1) setPixel(output, outputWidth, outputHeight, outX, y, 59, 91, 219)
    drawText(output, outputWidth, outputHeight, String(x), outX + 1, 3, 17, 24, 39)
  }
  for (let y = 0; y < sourceHeight; y += config.labelEvery) {
    const outY = GRID_RULER_PX + y * config.scale
    for (let x = GRID_RULER_PX - 4; x < GRID_RULER_PX; x += 1) setPixel(output, outputWidth, outputHeight, x, outY, 59, 91, 219)
    drawText(output, outputWidth, outputHeight, String(y), 2, outY + 1, 17, 24, 39)
  }
  // Ruler separators.
  for (let x = 0; x < outputWidth; x += 1) setPixel(output, outputWidth, outputHeight, x, GRID_RULER_PX - 1, 120, 132, 150)
  for (let y = 0; y < outputHeight; y += 1) setPixel(output, outputWidth, outputHeight, GRID_RULER_PX - 1, y, 120, 132, 150)
  if (options.shouldCancel?.()) throw new E('PGRID-9001', 'cancelled')
  const bytes = encodeRgbaPng(outputWidth, outputHeight, output)
  if (bytes.length > MAX_GRID_OUTPUT_BYTES) throw new E('PGRID-1004', 'output byte limit exceeded')
  return {
    bytes,
    sourceWidth,
    sourceHeight,
    scale: config.scale,
    labelEvery: config.labelEvery,
    rulerPx: GRID_RULER_PX,
    outputWidth,
    outputHeight,
    sourcePixels: sourceWidth * sourceHeight,
    transparentSourcePixels,
    totalOutputPixels,
    operations,
    outputBytes: bytes.length,
    semantics: PIXEL_GRID_SEMANTICS,
  }
}
