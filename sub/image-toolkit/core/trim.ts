import { ToolkitError } from './errors'
import type { ConfigWarning } from './exif'

export type TrimMode = 'transparent' | 'color'
export type TrimFormat = 'auto' | 'png' | 'jpeg'

export interface TrimConfig {
  mode: TrimMode
  tolerance: number
  format: TrimFormat
}

export const DEFAULT_TRIM_CONFIG: TrimConfig = {
  mode: 'transparent',
  tolerance: 16,
  format: 'auto',
}

export function normalizeTrimConfig(input: unknown, base: TrimConfig = DEFAULT_TRIM_CONFIG): { config: TrimConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config: TrimConfig = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.mode !== undefined) {
    if (patch.mode === 'transparent' || patch.mode === 'color') config.mode = patch.mode
    else warnings.push({ field: 'mode', reason: 'expected-transparent-or-color' })
  }
  if (patch.format !== undefined) {
    if (patch.format === 'auto' || patch.format === 'png' || patch.format === 'jpeg') config.format = patch.format
    else warnings.push({ field: 'format', reason: 'expected-auto-png-or-jpeg' })
  }
  if (patch.tolerance !== undefined) {
    const value = Number(patch.tolerance)
    if (!Number.isFinite(value)) {
      warnings.push({ field: 'tolerance', reason: 'expected-number' })
    } else {
      const rounded = Math.round(value)
      const clamped = Math.min(255, Math.max(0, rounded))
      if (clamped !== value) warnings.push({ field: 'tolerance', reason: 'clamped-0-255' })
      config.tolerance = clamped
    }
  }
  return { config, warnings }
}

export interface TrimBounds {
  x: number
  y: number
  width: number
  height: number
  trimmed: boolean
  removed: { left: number; top: number; right: number; bottom: number }
}

/**
 * Finds the tight bounding box of the non-border pixels.
 *
 * - transparent: a pixel is content when alpha > tolerance.
 * - color: border color is sampled at (0,0); a pixel is content when any of
 *   RGBA differs by more than tolerance from that border color.
 */
export function trimBounds(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options: { mode: TrimMode; tolerance?: number },
): TrimBounds {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new ToolkitError('TRIM-1001', 'invalid image dimensions')
  }
  if (data.length < width * height * 4) {
    throw new ToolkitError('TRIM-1002', 'pixel buffer is smaller than width × height × 4')
  }
  const tolerance = Math.min(255, Math.max(0, Math.round(options.tolerance ?? 16)))
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  if (options.mode === 'transparent') {
    const alphaThreshold = tolerance === 0 ? 0 : tolerance
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (data[(y * width + x) * 4 + 3] > alphaThreshold) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }
  } else {
    const br = data[0]
    const bg = data[1]
    const bb = data[2]
    const ba = data[3]
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 4
        const differs =
          Math.abs(data[at] - br) > tolerance ||
          Math.abs(data[at + 1] - bg) > tolerance ||
          Math.abs(data[at + 2] - bb) > tolerance ||
          Math.abs(data[at + 3] - ba) > tolerance
        if (differs) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }
  }

  if (maxX < 0 || maxY < 0) {
    throw new ToolkitError('TRIM-1002', options.mode === 'transparent' ? 'no opaque pixels found' : 'image is a single solid color')
  }
  const x = minX
  const y = minY
  const outWidth = maxX - minX + 1
  const outHeight = maxY - minY + 1
  return {
    x,
    y,
    width: outWidth,
    height: outHeight,
    trimmed: x !== 0 || y !== 0 || outWidth !== width || outHeight !== height,
    removed: { left: x, top: y, right: width - (x + outWidth), bottom: height - (y + outHeight) },
  }
}

/** Copies a rectangle out of RGBA pixels into a new tightly sized buffer. */
export function cropRgba(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  bounds: Pick<TrimBounds, 'x' | 'y' | 'width' | 'height'>,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(bounds.width * bounds.height * 4)
  for (let row = 0; row < bounds.height; row += 1) {
    const srcStart = ((bounds.y + row) * width + bounds.x) * 4
    const srcEnd = srcStart + bounds.width * 4
    out.set(data.subarray(srcStart, srcEnd), row * bounds.width * 4)
  }
  return out
}
