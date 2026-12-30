import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_LEVELS_EDGE = 4096
export const MAX_LEVELS_PIXELS = 4_000_000
export const MAX_LEVELS_OPERATIONS = 16_000_000
export const LEVELS_GAMMA_MIN = 0.1
export const LEVELS_GAMMA_MAX = 10
export const LEVELS_SEMANTICS =
  'per-channel 8-bit levels: clamp(v,inputMin,inputMax); t=(clamped-inputMin)/(inputMax-inputMin); norm=t^(1/gamma); out=clamp(round(outputMin+norm*(outputMax-outputMin)),0,255); alpha unchanged; alpha=0 clears RGB to (0,0,0,0)'

export interface LevelsConfig {
  inputMin: number
  inputMax: number
  outputMin: number
  outputMax: number
  gamma: number
}

export const DEFAULT_LEVELS_CONFIG: LevelsConfig = {
  inputMin: 0,
  inputMax: 255,
  outputMin: 0,
  outputMax: 255,
  gamma: 1,
}

export interface LevelsOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface LevelsReport {
  width: number
  height: number
  totalPixels: number
  transparentPixels: number
  partialAlphaPixels: number
  modifiedPixels: number
  clearedHiddenPixels: number
  operations: number
  config: LevelsConfig
  semantics: string
}

export interface LevelsResult extends LevelsReport {
  data: Uint8ClampedArray
}

function toFiniteNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isByte(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 255
}

/** Patch-oriented normalization for the versioned page API: invalid values are reported and ignored. */
export function normalizeLevelsConfig(
  input: unknown,
  base: LevelsConfig = DEFAULT_LEVELS_CONFIG,
): { config: LevelsConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const key of ['inputMin', 'inputMax', 'outputMin', 'outputMax'] as const) {
    if (patch[key] === undefined) continue
    const value = toFiniteNumber(patch[key])
    if (!isByte(value)) warnings.push({ field: key, reason: 'expected-integer-0-255' })
    else config[key] = value
  }
  if (patch.gamma !== undefined) {
    const value = toFiniteNumber(patch.gamma)
    if (!Number.isFinite(value) || value < LEVELS_GAMMA_MIN || value > LEVELS_GAMMA_MAX) {
      warnings.push({ field: 'gamma', reason: `expected-${LEVELS_GAMMA_MIN}-${LEVELS_GAMMA_MAX}` })
    } else config.gamma = value
  }
  if (config.inputMin >= config.inputMax) {
    warnings.push({ field: 'inputRange', reason: 'expected-inputMin-lt-inputMax' })
    config.inputMin = base.inputMin
    config.inputMax = base.inputMax
  }
  if (config.outputMin > config.outputMax) {
    warnings.push({ field: 'outputRange', reason: 'expected-outputMin-lte-outputMax' })
    config.outputMin = base.outputMin
    config.outputMax = base.outputMax
  }
  return { config, warnings }
}

/** Strict validation for processing: illegal ranges and out-of-range endpoints throw LEVELS-1001. */
export function parseLevelsConfig(input: unknown): LevelsConfig {
  if (input == null) return { ...DEFAULT_LEVELS_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('LEVELS-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: LevelsConfig = { ...DEFAULT_LEVELS_CONFIG }
  for (const key of ['inputMin', 'inputMax', 'outputMin', 'outputMax'] as const) {
    if (patch[key] === undefined) continue
    const value = toFiniteNumber(patch[key])
    if (!isByte(value)) throw new E('LEVELS-1001', `${key} must be an integer 0..255`)
    config[key] = value
  }
  if (patch.gamma !== undefined) {
    const value = toFiniteNumber(patch.gamma)
    if (!Number.isFinite(value) || value < LEVELS_GAMMA_MIN || value > LEVELS_GAMMA_MAX) {
      throw new E('LEVELS-1001', `gamma must be a finite number ${LEVELS_GAMMA_MIN}..${LEVELS_GAMMA_MAX}`)
    }
    config.gamma = value
  }
  if (config.inputMin >= config.inputMax) throw new E('LEVELS-1001', 'inputMin must be less than inputMax')
  if (config.outputMin > config.outputMax) throw new E('LEVELS-1001', 'outputMin must not exceed outputMax')
  return config
}

/** 256-entry channel LUT using the documented formula and round-to-nearest 8-bit quantization. */
export function levelsLut(config: LevelsConfig): Uint8Array {
  const lut = new Uint8Array(256)
  const span = config.inputMax - config.inputMin
  const outSpan = config.outputMax - config.outputMin
  for (let value = 0; value < 256; value += 1) {
    const clamped = Math.max(config.inputMin, Math.min(config.inputMax, value))
    const ratio = (clamped - config.inputMin) / span
    const normalized = Math.pow(ratio, 1 / config.gamma)
    const mapped = config.outputMin + normalized * outSpan
    lut[value] = Math.max(0, Math.min(255, Math.round(mapped)))
  }
  return lut
}

/**
 * Manual 8-bit levels mapping for RGB channels; alpha is preserved byte-for-byte.
 * Values below inputMin map to outputMin, values above inputMax map to outputMax;
 * fully transparent pixels clear hidden RGB to (0,0,0,0).
 */
export async function levelsPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_LEVELS_CONFIG,
  options: LevelsOptions = {},
): Promise<LevelsResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('LEVELS-1001', 'invalid')
  const totalPixels = width * height
  if (width > MAX_LEVELS_EDGE || height > MAX_LEVELS_EDGE || totalPixels > MAX_LEVELS_PIXELS) throw new E('LEVELS-1004', 'limit')
  if (data.length < totalPixels * 4) throw new E('LEVELS-1001', 'invalid')
  const config = parseLevelsConfig(rawConfig)
  const operations = totalPixels * 4
  if (operations > MAX_LEVELS_OPERATIONS || !Number.isFinite(operations)) throw new E('LEVELS-1004', 'limit')
  const lut = levelsLut(config)
  const out = new Uint8ClampedArray(totalPixels * 4)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('LEVELS-9001', 'cancelled')
  }
  const tick = async (row: number) => {
    if (row && row % 16 === 0) {
      check()
      await yieldEvery()
    }
    check()
  }
  let transparentPixels = 0
  let partialAlphaPixels = 0
  let modifiedPixels = 0
  let clearedHiddenPixels = 0
  await tick(0)
  for (let row = 0; row < height; row += 1) {
    await tick(row)
    for (let x = 0; x < width; x += 1) {
      const at = (row * width + x) * 4
      const alpha = data[at + 3]
      if (alpha === 0) {
        transparentPixels += 1
        if (data[at] !== 0 || data[at + 1] !== 0 || data[at + 2] !== 0) clearedHiddenPixels += 1
        continue
      }
      if (alpha < 255) partialAlphaPixels += 1
      const r = lut[data[at]]
      const g = lut[data[at + 1]]
      const b = lut[data[at + 2]]
      out[at] = r
      out[at + 1] = g
      out[at + 2] = b
      out[at + 3] = alpha
      if (r !== data[at] || g !== data[at + 1] || b !== data[at + 2]) modifiedPixels += 1
    }
  }
  check()
  return {
    data: out,
    width,
    height,
    totalPixels,
    transparentPixels,
    partialAlphaPixels,
    modifiedPixels,
    clearedHiddenPixels,
    operations,
    config,
    semantics: LEVELS_SEMANTICS,
  }
}
