import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_SKETCH_EDGE = 4096
export const MAX_SKETCH_PIXELS = 4_000_000
export const MIN_SKETCH_RADIUS = 1
export const MAX_SKETCH_RADIUS = 16
export const MAX_SKETCH_OPERATIONS = 128_000_000
export const DEFAULT_SKETCH_CONFIG: SketchConfig = { radius: 4 }
export const SKETCH_SEMANTICS =
  'pencil sketch: grayscale=round(Rec.709 R,G,B) per visible pixel (alpha=0 treated as white 255 without reading hidden RGB); inverted=255-gray; separable Gaussian blur of inverted grayscale with radius r integer 1..16, kernel 2r+1, sigma=r/2, normalized weights, horizontal then vertical pass with replicate-border clamping; color-dodge composite out=min(255,round(gray*255/(255-blurredInverted))) with denominator clamped to >=1 (out=0 when gray=0); alpha byte preserved byte-for-byte for visible pixels, output alpha=0 clears RGB; transparent pixels contribute white paper 255 to blur; output is grayscale RGB with alpha, not edge detection and not binary; complexity=width*height*(2*(2r+1)+4) <=128,000,000'

export interface SketchConfig {
  radius: number
}

export interface SketchOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface SketchReport {
  width: number
  height: number
  radius: number
  sigma: number
  totalPixels: number
  operations: number
  visiblePixels: number
  transparentPixels: number
  minGray: number
  maxGray: number
  distinctGrayLevels: number
  semantics: string
}

export interface SketchResult extends SketchReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isRadius(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_SKETCH_RADIUS && value <= MAX_SKETCH_RADIUS
}

export function normalizeSketchConfig(input: unknown, base: SketchConfig = DEFAULT_SKETCH_CONFIG): { config: SketchConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.radius !== undefined) {
    const value = toNumber(patch.radius)
    if (isRadius(value)) config.radius = value
    else warnings.push({ field: 'radius', reason: `expected-integer-${MIN_SKETCH_RADIUS}-${MAX_SKETCH_RADIUS}` })
  }
  return { config, warnings }
}

export function parseSketchConfig(input: unknown): SketchConfig {
  if (input == null) return { ...DEFAULT_SKETCH_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('SKETCH-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: SketchConfig = { ...DEFAULT_SKETCH_CONFIG }
  if (patch.radius !== undefined) {
    const value = toNumber(patch.radius)
    if (!isRadius(value)) throw new E('SKETCH-1001', `radius must be an integer ${MIN_SKETCH_RADIUS}..${MAX_SKETCH_RADIUS}`)
    config.radius = value
  }
  return config
}

export function sketchGaussianWeights(radius: number): Float64Array {
  const sigma = radius / 2
  const weights = new Float64Array(radius * 2 + 1)
  let sum = 0
  for (let k = -radius; k <= radius; k += 1) {
    const weight = Math.exp(-(k * k) / (2 * sigma * sigma))
    weights[k + radius] = weight
    sum += weight
  }
  for (let i = 0; i < weights.length; i += 1) weights[i] /= sum
  return weights
}

function clampInt(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

/** Pencil sketch: grayscale, inverted Gaussian blur and color-dodge composite with preserved alpha. */
export async function sketchPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_SKETCH_CONFIG,
  options: SketchOptions = {},
): Promise<SketchResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('SKETCH-1001', 'invalid dimensions')
  if (width > MAX_SKETCH_EDGE || height > MAX_SKETCH_EDGE || width * height > MAX_SKETCH_PIXELS) throw new E('SKETCH-1004', 'pixel limit exceeded')
  if (data.length < width * height * 4) throw new E('SKETCH-1001', 'invalid pixel buffer')
  const config = parseSketchConfig(rawConfig)
  const radius = config.radius
  const sigma = radius / 2
  const totalPixels = width * height
  const operations = totalPixels * (2 * (2 * radius + 1) + 4)
  if (!Number.isFinite(operations) || operations > MAX_SKETCH_OPERATIONS) throw new E('SKETCH-1004', 'complexity limit exceeded')
  const weights = sketchGaussianWeights(radius)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('SKETCH-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const gray = new Uint8Array(totalPixels)
  const inverted = new Float64Array(totalPixels)
  const horizontal = new Float64Array(totalPixels)
  const blurred = new Float64Array(totalPixels)
  let visiblePixels = 0
  let transparentPixels = 0
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      const i = row + x
      const at = i * 4
      const alpha = data[at + 3]
      if (alpha === 0) {
        gray[i] = 255
        inverted[i] = 0
        transparentPixels += 1
        continue
      }
      visiblePixels += 1
      const value = clampInt(Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2]), 0, 255)
      gray[i] = value
      inverted[i] = 255 - value
    }
  }
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      let sum = 0
      for (let k = -radius; k <= radius; k += 1) {
        const sx = clampInt(x + k, 0, width - 1)
        sum += inverted[row + sx] * weights[k + radius]
      }
      horizontal[row + x] = sum
    }
  }
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      let sum = 0
      for (let k = -radius; k <= radius; k += 1) {
        const sy = clampInt(y + k, 0, height - 1)
        sum += horizontal[sy * width + x] * weights[k + radius]
      }
      blurred[row + x] = sum
    }
  }
  const output = new Uint8ClampedArray(totalPixels * 4)
  const levels = new Uint8Array(256)
  let minGray = 255
  let maxGray = 0
  let distinctGrayLevels = 0
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      const i = row + x
      const at = i * 4
      const alpha = data[at + 3]
      if (alpha === 0) continue
      const base = gray[i]
      const blend = clampInt(Math.round(blurred[i]), 0, 254)
      const value = base === 0 ? 0 : clampInt(Math.round((base * 255) / (255 - blend)), 0, 255)
      output[at] = value
      output[at + 1] = value
      output[at + 2] = value
      output[at + 3] = alpha
      if (!levels[value]) {
        levels[value] = 1
        distinctGrayLevels += 1
      }
      if (value < minGray) minGray = value
      if (value > maxGray) maxGray = value
    }
  }
  if (distinctGrayLevels === 0) {
    minGray = 0
    maxGray = 0
  }
  check()
  return {
    data: output,
    width,
    height,
    radius,
    sigma,
    totalPixels,
    operations,
    visiblePixels,
    transparentPixels,
    minGray,
    maxGray,
    distinctGrayLevels,
    semantics: SKETCH_SEMANTICS,
  }
}
