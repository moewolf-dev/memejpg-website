import type { ConfigWarning } from './exif'

export const MAX_EXPOSURE_THRESHOLD = 255
export const EXPOSURE_LUMA = 'rec709'
export const EXPOSURE_ALPHA_SEMANTICS = 'alpha=0 ignored; alpha>0 visible'
export const EXPOSURE_HIGHLIGHT_HEX = '#ff0000'
export const EXPOSURE_SHADOW_HEX = '#0000ff'

export interface ExposureConfig {
  low: number
  high: number
}

export const DEFAULT_EXPOSURE_CONFIG: ExposureConfig = { low: 5, high: 250 }

function clampByte(value: number): number {
  return Math.round(Math.min(255, Math.max(0, value)))
}

export function normalizeExposureConfig(
  input: unknown,
  base: ExposureConfig = DEFAULT_EXPOSURE_CONFIG,
): { config: ExposureConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  if (input === undefined || input === null) return { config: { ...base }, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config: { ...base }, warnings }
  }
  const patch = input as Record<string, unknown>
  const candidate = { ...base }
  for (const field of ['low', 'high'] as const) {
    if (patch[field] === undefined) continue
    const value = Number(patch[field])
    if (!Number.isFinite(value)) warnings.push({ field, reason: 'expected-number' })
    else {
      const clamped = clampByte(value)
      if (clamped !== value) warnings.push({ field, reason: 'clamped-0-255' })
      candidate[field] = clamped
    }
  }
  if (candidate.low >= candidate.high) {
    warnings.push({ field: 'thresholds', reason: 'low-must-be-less-than-high' })
    return { config: { ...base }, warnings }
  }
  return { config: candidate, warnings }
}

export interface ExposureAnalysis {
  width: number
  height: number
  totalPixels: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  evaluatedPixels: number
  highlightPixels: number
  shadowPixels: number
  normalPixels: number
  highlightRatio: number
  shadowRatio: number
  low: number
  high: number
  luma: typeof EXPOSURE_LUMA
  alphaSemantics: string
  highlightMarker: string
  shadowMarker: string
}

export interface ExposureResult extends ExposureAnalysis {
  data: Uint8ClampedArray
}

/**
 * Marks visible pixels whose Rec.709 luma is >= high as opaque red (#ff0000) and
 * <= low as opaque blue (#0000ff); other pixels are copied unchanged. alpha=0
 * pixels are ignored for classification and copied transparent.
 */
export function analyzeExposurePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: ExposureConfig,
): ExposureResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for exposure detection')
  }
  const { config } = normalizeExposureConfig(rawConfig)
  const output = new Uint8ClampedArray(data)
  let transparentPixels = 0
  let partialPixels = 0
  let opaquePixels = 0
  let highlightPixels = 0
  let shadowPixels = 0
  let normalPixels = 0
  for (let at = 0; at < total * 4; at += 4) {
    const alpha = data[at + 3]
    if (alpha === 0) {
      transparentPixels += 1
      continue
    }
    if (alpha === 255) opaquePixels += 1
    else partialPixels += 1
    const luma = Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])
    if (luma >= config.high) {
      highlightPixels += 1
      output.set([255, 0, 0, 255], at)
    } else if (luma <= config.low) {
      shadowPixels += 1
      output.set([0, 0, 255, 255], at)
    } else {
      normalPixels += 1
    }
  }
  const evaluatedPixels = partialPixels + opaquePixels
  return {
    data: output,
    width,
    height,
    totalPixels: total,
    transparentPixels,
    partialPixels,
    opaquePixels,
    evaluatedPixels,
    highlightPixels,
    shadowPixels,
    normalPixels,
    highlightRatio: evaluatedPixels > 0 ? Math.round((highlightPixels / evaluatedPixels) * 10000) / 10000 : 0,
    shadowRatio: evaluatedPixels > 0 ? Math.round((shadowPixels / evaluatedPixels) * 10000) / 10000 : 0,
    low: config.low,
    high: config.high,
    luma: EXPOSURE_LUMA,
    alphaSemantics: EXPOSURE_ALPHA_SEMANTICS,
    highlightMarker: EXPOSURE_HIGHLIGHT_HEX,
    shadowMarker: EXPOSURE_SHADOW_HEX,
  }
}
