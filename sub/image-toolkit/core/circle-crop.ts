import type { ConfigWarning } from './exif'

export type CircleCropShape = 'circle' | 'rounded'
export interface CircleCropConfig { shape: CircleCropShape; radius: number; offsetX: number; offsetY: number }
export const DEFAULT_CIRCLE_CROP_CONFIG: CircleCropConfig = { shape: 'circle', radius: 50, offsetX: 0, offsetY: 0 }

export function normalizeCircleCropConfig(input: unknown, base: CircleCropConfig = DEFAULT_CIRCLE_CROP_CONFIG): { config: CircleCropConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.shape !== undefined) {
    if (patch.shape === 'circle' || patch.shape === 'rounded') config.shape = patch.shape
    else warnings.push({ field: 'shape', reason: 'expected-circle-or-rounded' })
  }
  if (patch.radius !== undefined) {
    const value = Number(patch.radius)
    if (!Number.isFinite(value)) warnings.push({ field: 'radius', reason: 'expected-number' })
    else {
      const clamped = Math.round(Math.min(50, Math.max(0, value)))
      if (clamped !== value) warnings.push({ field: 'radius', reason: 'clamped-0-50' })
      config.radius = clamped
    }
  }
  for (const field of ['offsetX', 'offsetY'] as const) {
    if (patch[field] === undefined) continue
    const value = Number(patch[field])
    if (!Number.isFinite(value)) warnings.push({ field, reason: 'expected-number' })
    else {
      const clamped = Math.round(Math.min(100, Math.max(0, value)))
      if (clamped !== value) warnings.push({ field, reason: 'clamped-0-100' })
      config[field] = clamped
    }
  }
  return { config, warnings }
}

export interface CircleCropResult {
  data: Uint8ClampedArray
  width: number
  height: number
  side: number
  offsetX: number
  offsetY: number
  radiusPx: number
  transparentPixels: number
  opaquePixels: number
  partialPixels: number
  totalPixels: number
}

/** Crops a square region and applies a true transparent circle/rounded-rectangle mask. */
export function circleCropPixels(data: Uint8ClampedArray | Uint8Array, width: number, height: number, rawConfig: CircleCropConfig): CircleCropResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for circle crop')
  }
  const { config } = normalizeCircleCropConfig(rawConfig)
  const side = Math.min(width, height)
  const offsetX = Math.round(((width - side) * Math.min(100, Math.max(0, config.offsetX))) / 100)
  const offsetY = Math.round(((height - side) * Math.min(100, Math.max(0, config.offsetY))) / 100)
  const radius = (side * (config.shape === 'circle' ? 50 : Math.min(50, Math.max(0, config.radius)))) / 100
  const half = side / 2
  const inner = half - radius
  const output = new Uint8ClampedArray(side * side * 4)
  let transparentPixels = 0
  let opaquePixels = 0
  let partialPixels = 0
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      const dx = Math.abs(x + 0.5 - half) - inner
      const dy = Math.abs(y + 0.5 - half) - inner
      const inside = Math.max(dx, 0) ** 2 + Math.max(dy, 0) ** 2 <= radius * radius
      const src = ((offsetY + y) * width + offsetX + x) * 4
      const dst = (y * side + x) * 4
      const alpha = inside ? data[src + 3] : 0
      if (alpha === 0) transparentPixels += 1
      else {
        output[dst] = data[src]
        output[dst + 1] = data[src + 1]
        output[dst + 2] = data[src + 2]
        output[dst + 3] = alpha
        if (alpha === 255) opaquePixels += 1
        else partialPixels += 1
      }
    }
  }
  return { data: output, width: side, height: side, side, offsetX, offsetY, radiusPx: Math.round(radius), transparentPixels, opaquePixels, partialPixels, totalPixels: side * side }
}
