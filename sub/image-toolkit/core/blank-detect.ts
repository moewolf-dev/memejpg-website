import type { ConfigWarning } from './exif'
import { rgbToHex } from './color-correct'

export const MAX_BLANK_TOLERANCE = 64

export interface BlankDetectConfig {
  tolerance: number
}

export const DEFAULT_BLANK_DETECT_CONFIG: BlankDetectConfig = { tolerance: 8 }

export function normalizeBlankDetectConfig(
  input: unknown,
  base: BlankDetectConfig = DEFAULT_BLANK_DETECT_CONFIG,
): { config: BlankDetectConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.tolerance !== undefined) {
    const value = Number(patch.tolerance)
    if (!Number.isFinite(value)) {
      warnings.push({ field: 'tolerance', reason: 'expected-number' })
    } else {
      const clamped = Math.round(Math.min(MAX_BLANK_TOLERANCE, Math.max(0, value)))
      if (clamped !== value) warnings.push({ field: 'tolerance', reason: `clamped-0-${MAX_BLANK_TOLERANCE}` })
      config.tolerance = clamped
    }
  }
  return { config, warnings }
}

export interface BlankAnalysis {
  width: number
  height: number
  blank: boolean
  kind: 'transparent' | 'uniform' | 'content'
  tolerance: number
  dominantColor: string
  meanRgb: [number, number, number]
  maxDeviation: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  visiblePixels: number
  totalPixels: number
  transparentRatio: number
}

/**
 * Fully transparent pixels (alpha=0) are ignored for colour uniformity; pixels
 * with alpha>0 are visible and compared with the rounded RGB mean of all visible
 * pixels. Blank when max channel deviation <= tolerance or no visible pixels.
 */
export function analyzeBlankPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  tolerance = DEFAULT_BLANK_DETECT_CONFIG.tolerance,
): BlankAnalysis {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for blank detection')
  }
  let transparentPixels = 0
  let partialPixels = 0
  let opaquePixels = 0
  let sumR = 0
  let sumG = 0
  let sumB = 0
  for (let index = 0; index < total; index += 1) {
    const at = index * 4
    const alpha = data[at + 3]
    if (alpha === 0) {
      transparentPixels += 1
      continue
    }
    if (alpha === 255) opaquePixels += 1
    else partialPixels += 1
    sumR += data[at]
    sumG += data[at + 1]
    sumB += data[at + 2]
  }
  const visiblePixels = partialPixels + opaquePixels
  const base = {
    width,
    height,
    tolerance,
    transparentPixels,
    partialPixels,
    opaquePixels,
    visiblePixels,
    totalPixels: total,
    transparentRatio: total > 0 ? Math.round((transparentPixels / total) * 10000) / 10000 : 0,
  }
  if (visiblePixels === 0) {
    return { ...base, blank: true, kind: 'transparent', dominantColor: '#000000', meanRgb: [0, 0, 0], maxDeviation: 0 }
  }
  const meanRgb: [number, number, number] = [Math.round(sumR / visiblePixels), Math.round(sumG / visiblePixels), Math.round(sumB / visiblePixels)]
  let maxDeviation = 0
  for (let index = 0; index < total; index += 1) {
    const at = index * 4
    if (data[at + 3] === 0) continue
    const deviation = Math.max(
      Math.abs(data[at] - meanRgb[0]),
      Math.abs(data[at + 1] - meanRgb[1]),
      Math.abs(data[at + 2] - meanRgb[2]),
    )
    if (deviation > maxDeviation) maxDeviation = deviation
  }
  const blank = maxDeviation <= tolerance
  return {
    ...base,
    blank,
    kind: blank ? 'uniform' : 'content',
    dominantColor: rgbToHex(meanRgb[0], meanRgb[1], meanRgb[2]),
    meanRgb,
    maxDeviation,
  }
}
