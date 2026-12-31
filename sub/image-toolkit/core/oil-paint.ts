import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_OIL_EDGE = 4096
export const MAX_OIL_PIXELS = 4_000_000
export const MAX_OIL_RADIUS = 8
export const MAX_OIL_INTENSITY = 64
export const MIN_OIL_INTENSITY = 2
export const MAX_OIL_OPERATIONS = 128_000_000
export const DEFAULT_OIL_CONFIG: OilConfig = { radius: 2, intensity: 20 }
export const OIL_SEMANTICS =
  'square neighborhood radius r (integer 1..8): luma=round(Rec.709 R,G,B) per opaque pixel, bucket=min(intensity-1,floor(luma*intensity/256)) for intensity 2..64; choose bucket with highest count, ties lowest bucket index; output RGB=rounded mean of pixels in dominant bucket; center alpha preserved byte-for-byte; alpha=0 pixels and out-of-bounds borders are excluded from buckets and hidden RGB is never read; output alpha=0 clears RGB; sanitized PNG; complexity=width*height*(2r+1)^2 <= 128,000,000'

export interface OilConfig {
  radius: number
  intensity: number
}

export interface OilOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface OilReport {
  width: number
  height: number
  radius: number
  intensity: number
  totalPixels: number
  operations: number
  alphaPreserved: boolean
  semantics: string
}

export interface OilResult extends OilReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isRadius(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAX_OIL_RADIUS
}

function isIntensity(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_OIL_INTENSITY && value <= MAX_OIL_INTENSITY
}

export function normalizeOilConfig(input: unknown, base: OilConfig = DEFAULT_OIL_CONFIG): { config: OilConfig; warnings: W[] } {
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
    else warnings.push({ field: 'radius', reason: `expected-integer-1-${MAX_OIL_RADIUS}` })
  }
  if (patch.intensity !== undefined) {
    const value = toNumber(patch.intensity)
    if (isIntensity(value)) config.intensity = value
    else warnings.push({ field: 'intensity', reason: `expected-integer-${MIN_OIL_INTENSITY}-${MAX_OIL_INTENSITY}` })
  }
  return { config, warnings }
}

export function parseOilConfig(input: unknown): OilConfig {
  if (input == null) return { ...DEFAULT_OIL_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('OIL-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: OilConfig = { ...DEFAULT_OIL_CONFIG }
  if (patch.radius !== undefined) {
    const value = toNumber(patch.radius)
    if (!isRadius(value)) throw new E('OIL-1001', `radius must be an integer 1..${MAX_OIL_RADIUS}`)
    config.radius = value
  }
  if (patch.intensity !== undefined) {
    const value = toNumber(patch.intensity)
    if (!isIntensity(value)) throw new E('OIL-1001', `intensity must be an integer ${MIN_OIL_INTENSITY}..${MAX_OIL_INTENSITY}`)
    config.intensity = value
  }
  return config
}

/** Oil paint: dominant luminance bucket mean in a square neighborhood, transparent/border pixels excluded. */
export async function oilPaintPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_OIL_CONFIG,
  options: OilOptions = {},
): Promise<OilResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('OIL-1001', 'invalid dimensions')
  if (width > MAX_OIL_EDGE || height > MAX_OIL_EDGE || width * height > MAX_OIL_PIXELS) throw new E('OIL-1004', 'limit exceeded')
  if (data.length < width * height * 4) throw new E('OIL-1001', 'invalid pixel buffer')
  const config = parseOilConfig(rawConfig)
  const totalPixels = width * height
  const side = config.radius * 2 + 1
  const operations = totalPixels * side * side
  if (!Number.isFinite(operations) || operations > MAX_OIL_OPERATIONS) throw new E('OIL-1004', 'complexity limit exceeded')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('OIL-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const out = new Uint8ClampedArray(totalPixels * 4)
  const counts = new Uint32Array(config.intensity)
  const sumR = new Uint32Array(config.intensity)
  const sumG = new Uint32Array(config.intensity)
  const sumB = new Uint32Array(config.intensity)
  await yieldPoint()
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const y0 = Math.max(0, y - config.radius)
    const y1 = Math.min(height - 1, y + config.radius)
    for (let x = 0; x < width; x += 1) {
      const centerAt = (y * width + x) * 4
      const centerAlpha = data[centerAt + 3]
      if (centerAlpha === 0) continue
      counts.fill(0)
      sumR.fill(0)
      sumG.fill(0)
      sumB.fill(0)
      const x0 = Math.max(0, x - config.radius)
      const x1 = Math.min(width - 1, x + config.radius)
      for (let ny = y0; ny <= y1; ny += 1) {
        for (let nx = x0; nx <= x1; nx += 1) {
          const at = (ny * width + nx) * 4
          const alpha = data[at + 3]
          if (alpha === 0) continue
          const r = data[at]
          const g = data[at + 1]
          const b = data[at + 2]
          const luma = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
          const bucket = Math.min(config.intensity - 1, Math.max(0, Math.floor((luma * config.intensity) / 256)))
          counts[bucket] += 1
          sumR[bucket] += r
          sumG[bucket] += g
          sumB[bucket] += b
        }
      }
      let bestBucket = 0
      for (let i = 1; i < config.intensity; i += 1) {
        if (counts[i] > counts[bestBucket]) bestBucket = i
      }
      const count = counts[bestBucket]
      if (count === 0) continue
      out[centerAt] = Math.round(sumR[bestBucket] / count)
      out[centerAt + 1] = Math.round(sumG[bestBucket] / count)
      out[centerAt + 2] = Math.round(sumB[bestBucket] / count)
      out[centerAt + 3] = centerAlpha
    }
  }
  check()
  return {
    data: out,
    width,
    height,
    radius: config.radius,
    intensity: config.intensity,
    totalPixels,
    operations,
    alphaPreserved: true,
    semantics: OIL_SEMANTICS,
  }
}
