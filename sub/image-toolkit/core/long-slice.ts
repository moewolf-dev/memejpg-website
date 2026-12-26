import type { ConfigWarning } from './exif'

export type LongSliceFormat = 'png' | 'jpeg'

export interface LongSliceConfig {
  height: number
  format: LongSliceFormat
}

export const DEFAULT_LONG_SLICE_CONFIG: LongSliceConfig = { height: 1024, format: 'png' }
export const MIN_LONG_SLICE_HEIGHT = 64
export const MAX_LONG_SLICE_HEIGHT = 4096
export const MAX_LONG_SLICES = 50
export const MAX_LONG_INPUT_EDGE = 16_384
export const MAX_LONG_INPUT_PIXELS = 24_000_000
export const MAX_LONG_OUTPUT_EDGE = 8192
export const MAX_LONG_OUTPUT_PIXELS = 16_777_216
export const MAX_LONG_FILE_BYTES = 64 * 1024 * 1024

export function normalizeLongSliceConfig(
  input: unknown,
  base: LongSliceConfig = DEFAULT_LONG_SLICE_CONFIG,
): { config: LongSliceConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.height !== undefined) {
    const number = Number(patch.height)
    if (!Number.isFinite(number)) {
      warnings.push({ field: 'height', reason: 'expected-number' })
    } else {
      const clamped = Math.round(Math.min(MAX_LONG_SLICE_HEIGHT, Math.max(MIN_LONG_SLICE_HEIGHT, number)))
      if (clamped !== number) warnings.push({ field: 'height', reason: `clamped-${MIN_LONG_SLICE_HEIGHT}-${MAX_LONG_SLICE_HEIGHT}` })
      config.height = clamped
    }
  }
  if (patch.format !== undefined) {
    if (patch.format === 'png' || patch.format === 'jpeg') config.format = patch.format
    else warnings.push({ field: 'format', reason: 'expected-png-or-jpeg' })
  }
  return { config, warnings }
}

export interface LongSliceRange {
  index: number
  y: number
  height: number
}

/** Continuous full-width row ranges; covers [0, height) exactly once with a real tail slice. */
export function longSliceRanges(height: number, sliceHeight: number): LongSliceRange[] {
  if (!Number.isInteger(height) || height < 1 || !Number.isInteger(sliceHeight) || sliceHeight < 1) return []
  const ranges: LongSliceRange[] = []
  let y = 0
  let index = 1
  while (y < height) {
    const nextHeight = Math.min(sliceHeight, height - y)
    ranges.push({ index, y, height: nextHeight })
    y += nextHeight
    index += 1
  }
  return ranges
}
