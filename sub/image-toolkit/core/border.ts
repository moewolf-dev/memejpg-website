import { hexToRgb, normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export const MAX_BORDER_SIDE = 4096

export interface BorderConfig {
  top: number
  right: number
  bottom: number
  left: number
  color: string
  transparent: boolean
}

export const DEFAULT_BORDER_CONFIG: BorderConfig = {
  top: 16,
  right: 16,
  bottom: 16,
  left: 16,
  color: '#ffffff',
  transparent: false,
}

export function normalizeBorderConfig(
  input: unknown,
  base: BorderConfig = DEFAULT_BORDER_CONFIG,
): { config: BorderConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const field of ['top', 'right', 'bottom', 'left'] as const) {
    if (patch[field] === undefined) continue
    const value = Number(patch[field])
    if (!Number.isFinite(value)) {
      warnings.push({ field, reason: 'expected-number' })
    } else {
      const clamped = Math.round(Math.min(MAX_BORDER_SIDE, Math.max(0, value)))
      if (clamped !== value) warnings.push({ field, reason: `clamped-0-${MAX_BORDER_SIDE}` })
      config[field] = clamped
    }
  }
  if (patch.color !== undefined) {
    const color = normalizeHexColor(patch.color)
    if (color) config.color = color
    else warnings.push({ field: 'color', reason: 'expected-hex-color' })
  }
  if (patch.transparent !== undefined) {
    if (typeof patch.transparent === 'boolean') config.transparent = patch.transparent
    else warnings.push({ field: 'transparent', reason: 'expected-boolean' })
  }
  return { config, warnings }
}

export interface BorderResult {
  data: Uint8ClampedArray
  width: number
  height: number
  inputWidth: number
  inputHeight: number
  top: number
  right: number
  bottom: number
  left: number
  color: string
  transparent: boolean
  borderPixels: number
  totalPixels: number
}

/** Adds opaque or transparent borders around unchanged source pixels. */
export function addBorderPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: BorderConfig,
): BorderResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for border')
  }
  const { config } = normalizeBorderConfig(rawConfig)
  const { top, right, bottom, left, color, transparent } = config
  if (top + right + bottom + left === 0) throw new Error('at least one border side is required')
  const outWidth = width + left + right
  const outHeight = height + top + bottom
  const outTotal = outWidth * outHeight
  const output = new Uint8ClampedArray(outTotal * 4)
  if (!transparent) {
    const [r, g, b] = hexToRgb(color)
    for (let at = 0; at < output.length; at += 4) {
      output[at] = r
      output[at + 1] = g
      output[at + 2] = b
      output[at + 3] = 255
    }
  }
  for (let y = 0; y < height; y += 1) {
    const src = y * width * 4
    const dst = ((y + top) * outWidth + left) * 4
    output.set(data.subarray(src, src + width * 4), dst)
  }
  return {
    data: output,
    width: outWidth,
    height: outHeight,
    inputWidth: width,
    inputHeight: height,
    top,
    right,
    bottom,
    left,
    color,
    transparent,
    borderPixels: outTotal - total,
    totalPixels: outTotal,
  }
}
