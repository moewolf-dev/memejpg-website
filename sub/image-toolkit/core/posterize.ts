import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_POSTERIZE_EDGE = 4096
export const MAX_POSTERIZE_PIXELS = 4_000_000
export const MAX_POSTERIZE_OPERATIONS = 128_000_000
export const POSTERIZE_OPERATION_FACTOR = 16
export const POSTERIZE_MIN_LEVELS = 2
export const POSTERIZE_MAX_LEVELS = 8
export const DEFAULT_POSTERIZE_CONFIG: PosterizeConfig = { levels: 4 }
export const POSTERIZE_SEMANTICS =
  'independent per-channel posterization with 2..8 evenly spaced levels 0..255: q=round(round(C*(levels-1)/255)*255/(levels-1)); alpha byte unchanged; alpha=0 clears hidden RGB to (0,0,0,0) without reading it; RGBA PNG output; not duotone, threshold/binarization or dithering'

export interface PosterizeConfig {
  levels: number
}

export interface PosterizeOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface PosterizeReport {
  width: number
  height: number
  levels: number
  totalPixels: number
  operations: number
  semantics: string
}

export interface PosterizeResult extends PosterizeReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isLevels(value: number): boolean {
  return Number.isInteger(value) && value >= POSTERIZE_MIN_LEVELS && value <= POSTERIZE_MAX_LEVELS
}

export function normalizePosterizeConfig(
  input: unknown,
  base: PosterizeConfig = DEFAULT_POSTERIZE_CONFIG,
): { config: PosterizeConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.levels !== undefined) {
    const value = toNumber(patch.levels)
    if (isLevels(value)) config.levels = value
    else warnings.push({ field: 'levels', reason: `expected-integer-${POSTERIZE_MIN_LEVELS}-${POSTERIZE_MAX_LEVELS}` })
  }
  return { config, warnings }
}

export function parsePosterizeConfig(input: unknown): PosterizeConfig {
  if (input == null) return { ...DEFAULT_POSTERIZE_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('POSTERIZE-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: PosterizeConfig = { ...DEFAULT_POSTERIZE_CONFIG }
  if (patch.levels !== undefined) {
    const value = toNumber(patch.levels)
    if (!isLevels(value)) throw new E('POSTERIZE-1001', `levels must be an integer ${POSTERIZE_MIN_LEVELS}..${POSTERIZE_MAX_LEVELS}`)
    config.levels = value
  }
  return config
}

/** Snap one 0..255 channel to the nearest of `levels` evenly spaced levels (Jimp v2 nearest-level semantics). */
export function posterizeChannel(value: number, levels: number): number {
  if (!isLevels(levels)) throw new E('POSTERIZE-1001', `levels must be an integer ${POSTERIZE_MIN_LEVELS}..${POSTERIZE_MAX_LEVELS}`)
  const clamped = Math.max(0, Math.min(255, value))
  const level = Math.round((clamped * (levels - 1)) / 255)
  return Math.max(0, Math.min(255, Math.round((level * 255) / (levels - 1))))
}

/** Independent per-channel posterization; preserves real alpha and clears hidden RGB at alpha=0. */
export async function posterizePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_POSTERIZE_CONFIG,
  options: PosterizeOptions = {},
): Promise<PosterizeResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('POSTERIZE-1001', 'invalid dimensions')
  if (width > MAX_POSTERIZE_EDGE || height > MAX_POSTERIZE_EDGE || width * height > MAX_POSTERIZE_PIXELS) throw new E('POSTERIZE-1004', 'limit exceeded')
  if (data.length < width * height * 4) throw new E('POSTERIZE-1001', 'invalid pixel buffer')
  const totalPixels = width * height
  const operations = totalPixels * POSTERIZE_OPERATION_FACTOR
  if (!Number.isFinite(operations) || operations > MAX_POSTERIZE_OPERATIONS) throw new E('POSTERIZE-1004', 'operation limit exceeded')
  const config = parsePosterizeConfig(rawConfig)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('POSTERIZE-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const out = new Uint8ClampedArray(totalPixels * 4)
  // Precompute the 256-entry lookup per channel (same lookup for R/G/B).
  const lut = new Uint8Array(256)
  for (let value = 0; value < 256; value += 1) lut[value] = posterizeChannel(value, config.levels)
  await yieldPoint()
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      const alpha = data[at + 3]
      if (alpha === 0) continue
      out[at] = lut[data[at]]
      out[at + 1] = lut[data[at + 1]]
      out[at + 2] = lut[data[at + 2]]
      out[at + 3] = alpha
    }
  }
  check()
  return {
    data: out,
    width,
    height,
    levels: config.levels,
    totalPixels,
    operations,
    semantics: POSTERIZE_SEMANTICS,
  }
}
