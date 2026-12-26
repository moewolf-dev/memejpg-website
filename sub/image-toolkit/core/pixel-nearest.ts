import type { ConfigWarning } from './exif'

export interface PixelNearestConfig {
  factor: number
}

export const DEFAULT_PIXEL_NEAREST_CONFIG: PixelNearestConfig = { factor: 4 }
export const MIN_PIXEL_FACTOR = 2
export const MAX_PIXEL_FACTOR = 16
export const MAX_PIXEL_OUTPUT_EDGE = 8192
export const MAX_PIXEL_OUTPUT_PIXELS = 16_777_216

export function normalizePixelNearestConfig(
  input: unknown,
  base: PixelNearestConfig = DEFAULT_PIXEL_NEAREST_CONFIG,
): { config: PixelNearestConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.factor !== undefined) {
    const number = Number(patch.factor)
    if (!Number.isFinite(number)) {
      warnings.push({ field: 'factor', reason: 'expected-number' })
    } else {
      const clamped = Math.round(Math.min(MAX_PIXEL_FACTOR, Math.max(MIN_PIXEL_FACTOR, number)))
      if (clamped !== number) warnings.push({ field: 'factor', reason: `clamped-${MIN_PIXEL_FACTOR}-${MAX_PIXEL_FACTOR}` })
      config.factor = clamped
    }
  }
  return { config, warnings }
}

export interface PixelNearestResult {
  data: Uint8ClampedArray
  width: number
  height: number
}

/** Integer nearest-neighbor upscale: each source pixel becomes an exact factor×factor block. */
export function nearestUpscale(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  factor: number,
): PixelNearestResult {
  const totalPixels = width * height
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    !Number.isInteger(factor) ||
    factor < 1 ||
    data.length < totalPixels * 4
  ) {
    throw new Error('invalid pixel buffer for nearest-neighbor upscale')
  }
  const outWidth = width * factor
  const outHeight = height * factor
  const output = new Uint8ClampedArray(outWidth * outHeight * 4)
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * factor * outWidth * 4
    for (let x = 0; x < width; x += 1) {
      const src = (y * width + x) * 4
      for (let dx = 0; dx < factor; dx += 1) {
        const dst = rowStart + (x * factor + dx) * 4
        output[dst] = data[src]
        output[dst + 1] = data[src + 1]
        output[dst + 2] = data[src + 2]
        output[dst + 3] = data[src + 3]
      }
    }
    for (let dy = 1; dy < factor; dy += 1) {
      const dstRow = rowStart + dy * outWidth * 4
      output.copyWithin(dstRow, rowStart, rowStart + outWidth * 4)
    }
  }
  return { data: output, width: outWidth, height: outHeight }
}
