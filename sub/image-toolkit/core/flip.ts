import type { ConfigWarning } from './exif'

export interface FlipConfig {
  horizontal: boolean
  vertical: boolean
}

export const DEFAULT_FLIP_CONFIG: FlipConfig = { horizontal: true, vertical: false }

export function normalizeFlipConfig(input: unknown, base: FlipConfig = DEFAULT_FLIP_CONFIG): { config: FlipConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const field of ['horizontal', 'vertical'] as const) {
    if (patch[field] === undefined) continue
    if (typeof patch[field] === 'boolean') config[field] = patch[field]
    else warnings.push({ field, reason: 'expected-boolean' })
  }
  return { config, warnings }
}

export interface FlipResult {
  data: Uint8ClampedArray
  width: number
  height: number
  horizontal: boolean
  vertical: boolean
  totalPixels: number
}

/** Mirrors RGBA pixels horizontally and/or vertically; alpha is copied unchanged. */
export function flipPixels(data: Uint8ClampedArray | Uint8Array, width: number, height: number, rawConfig: FlipConfig): FlipResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for flip')
  }
  const { config } = normalizeFlipConfig(rawConfig)
  if (!config.horizontal && !config.vertical) throw new Error('at least one flip direction is required')
  const output = new Uint8ClampedArray(total * 4)
  for (let y = 0; y < height; y += 1) {
    const dy = config.vertical ? height - 1 - y : y
    for (let x = 0; x < width; x += 1) {
      const dx = config.horizontal ? width - 1 - x : x
      const src = (y * width + x) * 4
      const dst = (dy * width + dx) * 4
      output[dst] = data[src]
      output[dst + 1] = data[src + 1]
      output[dst + 2] = data[src + 2]
      output[dst + 3] = data[src + 3]
    }
  }
  return { data: output, width, height, horizontal: config.horizontal, vertical: config.vertical, totalPixels: total }
}
