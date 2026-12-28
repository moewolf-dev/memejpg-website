import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export interface PercentCropConfig {
  x: number
  y: number
  width: number
  height: number
}

export const DEFAULT_PERCENT_CROP_CONFIG: PercentCropConfig = { x: 0, y: 0, width: 100, height: 100 }

export function normalizePercentCropConfig(
  input: unknown,
  base: PercentCropConfig = DEFAULT_PERCENT_CROP_CONFIG,
): { config: PercentCropConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const p = input as Record<string, unknown>
  for (const f of ['x', 'y'] as const) {
    if (p[f] === undefined) continue
    const v = Number(p[f])
    if (!Number.isFinite(v)) warnings.push({ field: f, reason: 'expected-number' })
    else {
      const c = Math.min(100, Math.max(0, v))
      if (c !== v) warnings.push({ field: f, reason: 'clamped-0-100' })
      config[f] = c
    }
  }
  for (const f of ['width', 'height'] as const) {
    if (p[f] === undefined) continue
    const v = Number(p[f])
    if (!Number.isFinite(v)) warnings.push({ field: f, reason: 'expected-number' })
    else if (v <= 0) {
      warnings.push({ field: f, reason: 'expected-positive' })
      config[f] = 0
    } else {
      const c = Math.min(100, v)
      if (c !== v) warnings.push({ field: f, reason: 'clamped-0-100' })
      config[f] = c
    }
  }
  return { config, warnings }
}

export interface PixelRect {
  x: number
  y: number
  width: number
  height: number
}

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))

/** Round both pixel edges with Math.round, clamp to the image and enforce a 1x1 px minimum. */
export function percentCropRect(config: PercentCropConfig, width: number, height: number): PixelRect {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new E('CROP-1001', 'invalid dimensions')
  }
  if (![config.x, config.y, config.width, config.height].every((v) => Number.isFinite(v)) || config.width <= 0 || config.height <= 0) {
    throw new E('CROP-1007', 'positive rectangle required')
  }
  const x = clamp(Math.round((config.x / 100) * width), 0, width - 1)
  const y = clamp(Math.round((config.y / 100) * height), 0, height - 1)
  let r = clamp(Math.round(((config.x + config.width) / 100) * width), 1, width)
  let b = clamp(Math.round(((config.y + config.height) / 100) * height), 1, height)
  if (r <= x) r = Math.min(width, x + 1)
  if (b <= y) b = Math.min(height, y + 1)
  return { x, y, width: r - x, height: b - y }
}

export interface PercentCropResult extends PixelRect {
  data: Uint8ClampedArray
  sourceWidth: number
  sourceHeight: number
}

export function cropPercentPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: PercentCropConfig,
): PercentCropResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < width * height * 4) {
    throw new E('CROP-1001', 'invalid pixels')
  }
  const { config } = normalizePercentCropConfig(rawConfig)
  const rect = percentCropRect(config, width, height)
  const out = new Uint8ClampedArray(rect.width * rect.height * 4)
  for (let row = 0; row < rect.height; row += 1) {
    const src = ((rect.y + row) * width + rect.x) * 4
    out.set(data.subarray(src, src + rect.width * 4), row * rect.width * 4)
  }
  return { ...rect, data: out, sourceWidth: width, sourceHeight: height }
}
