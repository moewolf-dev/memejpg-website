import type { ConfigWarning } from './exif'

export type HistogramConfig = Record<string, never>
export const DEFAULT_HISTOGRAM_CONFIG: HistogramConfig = {}
export const MAX_HISTOGRAM_SAMPLES = 1_000_000
export const CLIP_HIGH = 250
export const CLIP_LOW = 5

export function normalizeHistogramConfig(
  input: unknown,
  base: HistogramConfig = DEFAULT_HISTOGRAM_CONFIG,
): { config: HistogramConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: { ...base }, warnings }
}

export interface HistogramResult {
  red: number[]
  green: number[]
  blue: number[]
  luminance: number[]
  width: number
  height: number
  totalPixels: number
  includedPixels: number
  sampled: boolean
  meanLuma: number
  clippedHighlights: number
  clippedShadows: number
}

/** Builds 256-bin RGB/luminance histograms (Rec.709 luma); fully transparent pixels are skipped. */
export function computeHistogram(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  maxSamples = MAX_HISTOGRAM_SAMPLES,
): HistogramResult {
  const totalPixels = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < totalPixels * 4) {
    throw new Error('invalid pixel buffer for histogram')
  }
  const step = Math.max(1, Math.ceil(totalPixels / Math.max(1, maxSamples)))
  const red = new Array<number>(256).fill(0)
  const green = new Array<number>(256).fill(0)
  const blue = new Array<number>(256).fill(0)
  const luminance = new Array<number>(256).fill(0)
  let includedPixels = 0
  let clippedHighlights = 0
  let clippedShadows = 0
  let lumaSum = 0
  for (let index = 0; index < totalPixels; index += step) {
    const at = index * 4
    const alpha = data[at + 3]
    if (alpha === 0) continue
    const r = data[at]
    const g = data[at + 1]
    const b = data[at + 2]
    const luma = Math.max(0, Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)))
    red[r] += 1
    green[g] += 1
    blue[b] += 1
    luminance[luma] += 1
    includedPixels += 1
    lumaSum += luma
    const high = Math.max(r, g, b)
    if (high >= CLIP_HIGH) clippedHighlights += 1
    if (high <= CLIP_LOW) clippedShadows += 1
  }
  return {
    red,
    green,
    blue,
    luminance,
    width,
    height,
    totalPixels,
    includedPixels,
    sampled: step > 1,
    meanLuma: includedPixels > 0 ? Number((lumaSum / includedPixels).toFixed(2)) : 0,
    clippedHighlights,
    clippedShadows,
  }
}
