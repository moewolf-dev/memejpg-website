import { hexToRgb, normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export interface ReplaceConfig {
  target: string
  replacement: string
  tolerance: number
}

export const DEFAULT_REPLACE_CONFIG: ReplaceConfig = {
  target: '#ff0000',
  replacement: '#00ff00',
  tolerance: 10,
}

export function normalizeReplaceConfig(
  input: unknown,
  base: ReplaceConfig = DEFAULT_REPLACE_CONFIG,
): { config: ReplaceConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const key of ['target', 'replacement'] as const) {
    if (patch[key] === undefined) continue
    const color = normalizeHexColor(patch[key])
    if (color) config[key] = color
    else warnings.push({ field: key, reason: 'expected-hex-color' })
  }
  if (patch.tolerance !== undefined) {
    const value = Number(patch.tolerance)
    if (!Number.isFinite(value)) {
      warnings.push({ field: 'tolerance', reason: 'expected-number' })
    } else {
      const clamped = Math.min(100, Math.max(0, Math.round(value)))
      if (clamped !== value) warnings.push({ field: 'tolerance', reason: 'clamped-0-100' })
      config.tolerance = clamped
    }
  }
  return { config, warnings }
}

/** Euclidean sRGB distance threshold: tolerance 0–100% of the maximum RGB distance (√3 × 255). */
export function toleranceThreshold(tolerance: number): number {
  return (Math.max(0, Math.min(100, tolerance)) / 100) * Math.sqrt(3) * 255
}

export function colorDistance(r: number, g: number, b: number, target: [number, number, number]): number {
  const dr = r - target[0]
  const dg = g - target[1]
  const db = b - target[2]
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

export interface ReplaceResult {
  data: Uint8ClampedArray
  replaced: number
  total: number
}

/**
 * Replaces matching opaque/semi-opaque pixels with the target colour. Alpha is
 * preserved for every pixel; fully transparent pixels (alpha === 0) are skipped.
 */
export function replaceColorPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  config: ReplaceConfig,
): ReplaceResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for colour replacement')
  }
  const output = new Uint8ClampedArray(data)
  const target = hexToRgb(config.target)
  const replacement = hexToRgb(config.replacement)
  const threshold = toleranceThreshold(config.tolerance)
  let replaced = 0
  for (let index = 0; index < total; index += 1) {
    const at = index * 4
    if (output[at + 3] === 0) continue
    if (colorDistance(output[at], output[at + 1], output[at + 2], target) <= threshold + 1e-9) {
      output[at] = replacement[0]
      output[at + 1] = replacement[1]
      output[at + 2] = replacement[2]
      replaced += 1
    }
  }
  return { data: output, replaced, total }
}
