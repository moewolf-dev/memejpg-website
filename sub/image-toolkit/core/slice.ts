import type { ConfigWarning } from './exif'

export type SliceFit = 'cover' | 'contain'
export type SliceFormat = 'png' | 'jpeg'

export interface SliceConfig {
  fit: SliceFit
  format: SliceFormat
}

export const DEFAULT_SLICE_CONFIG: SliceConfig = { fit: 'cover', format: 'png' }

export function normalizeSliceConfig(
  input: unknown,
  base: SliceConfig = DEFAULT_SLICE_CONFIG,
): { config: SliceConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.fit !== undefined) {
    if (patch.fit === 'cover' || patch.fit === 'contain') config.fit = patch.fit
    else warnings.push({ field: 'fit', reason: 'expected-cover-or-contain' })
  }
  if (patch.format !== undefined) {
    if (patch.format === 'png' || patch.format === 'jpeg') config.format = patch.format
    else warnings.push({ field: 'format', reason: 'expected-png-or-jpeg' })
  }
  return { config, warnings }
}

export interface SliceRect {
  x: number
  y: number
  width: number
  height: number
}

/** Centre square used by `fit: 'cover'` before splitting. */
export function centerSquareRect(width: number, height: number): SliceRect {
  const side = Math.min(width, height)
  return {
    x: Math.floor((width - side) / 2),
    y: Math.floor((height - side) / 2),
    width: side,
    height: side,
  }
}

/** Splits a rectangle into 3×3 row-major tiles; boundaries cover every pixel. */
export function sliceRects(width: number, height: number): SliceRect[] {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3) return []
  const rects: SliceRect[] = []
  for (let row = 0; row < 3; row += 1) {
    const y0 = Math.floor((row * height) / 3)
    const y1 = Math.floor(((row + 1) * height) / 3)
    for (let col = 0; col < 3; col += 1) {
      const x0 = Math.floor((col * width) / 3)
      const x1 = Math.floor(((col + 1) * width) / 3)
      rects.push({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 })
    }
  }
  return rects
}
