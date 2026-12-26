import type { ConfigWarning } from './exif'

export type NormalBoundary = 'clamp' | 'wrap'
export type NormalGreen = 'opengl' | 'directx'

export interface NormalMapConfig {
  strength: number
  boundary: NormalBoundary
  green: NormalGreen
}

export const DEFAULT_NORMAL_MAP_CONFIG: NormalMapConfig = { strength: 5, boundary: 'clamp', green: 'opengl' }
export const MIN_NORMAL_STRENGTH = 1
export const MAX_NORMAL_STRENGTH = 20

export function normalizeNormalMapConfig(
  input: unknown,
  base: NormalMapConfig = DEFAULT_NORMAL_MAP_CONFIG,
): { config: NormalMapConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.strength !== undefined) {
    const value = Number(patch.strength)
    if (!Number.isFinite(value)) warnings.push({ field: 'strength', reason: 'expected-number' })
    else {
      const clamped = Math.round(Math.min(MAX_NORMAL_STRENGTH, Math.max(MIN_NORMAL_STRENGTH, value)))
      if (clamped !== value) warnings.push({ field: 'strength', reason: 'clamped-1-20' })
      config.strength = clamped
    }
  }
  if (patch.boundary !== undefined) {
    if (patch.boundary === 'clamp' || patch.boundary === 'wrap') config.boundary = patch.boundary
    else warnings.push({ field: 'boundary', reason: 'expected-clamp-or-wrap' })
  }
  if (patch.green !== undefined) {
    if (patch.green === 'opengl' || patch.green === 'directx') config.green = patch.green
    else warnings.push({ field: 'green', reason: 'expected-opengl-or-directx' })
  }
  return { config, warnings }
}

export interface NormalMapResult {
  data: Uint8ClampedArray
  width: number
  height: number
  strength: number
  boundary: NormalBoundary
  green: NormalGreen
  totalPixels: number
}

/** Builds a tangent-space normal map from a Rec.709 luma height field (alpha ignored). */
export function normalMapPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: NormalMapConfig,
): NormalMapResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for normal map')
  }
  const { config } = normalizeNormalMapConfig(rawConfig)
  const heights = new Float32Array(total)
  for (let index = 0; index < total; index += 1) {
    const at = index * 4
    heights[index] = (0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2]) / 255
  }
  const sample = (x: number, y: number): number => {
    if (config.boundary === 'wrap') {
      return heights[((y + height) % height) * width + ((x + width) % width)]
    }
    const cx = Math.min(width - 1, Math.max(0, x))
    const cy = Math.min(height - 1, Math.max(0, y))
    return heights[cy * width + cx]
  }
  const output = new Uint8ClampedArray(total * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * config.strength
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * config.strength
      const nx = -dx
      const ny = config.green === 'opengl' ? dy : -dy
      const length = Math.hypot(nx, ny, 1)
      const at = (y * width + x) * 4
      output[at] = Math.round(((nx / length) * 0.5 + 0.5) * 255)
      output[at + 1] = Math.round(((ny / length) * 0.5 + 0.5) * 255)
      output[at + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255)
      output[at + 3] = 255
    }
  }
  return { data: output, width, height, strength: config.strength, boundary: config.boundary, green: config.green, totalPixels: total }
}
