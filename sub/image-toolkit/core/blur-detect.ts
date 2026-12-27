import type { ConfigWarning } from './exif'

export const MAX_BLUR_THRESHOLD = 100_000
export const BLUR_SAMPLE_EDGE = 256
export const BLUR_ALGORITHM = 'rec709-luma-4-neighbor-laplacian-variance'
export const BLUR_ALPHA_SEMANTICS = 'alpha=0 ignored; alpha>0 visible'
export const BLUR_NOTICE = 'Relative indicator only; does not guarantee human-perceived sharpness.'

export interface BlurDetectConfig {
  threshold: number
}

export const DEFAULT_BLUR_DETECT_CONFIG: BlurDetectConfig = { threshold: 100 }

export function normalizeBlurDetectConfig(
  input: unknown,
  base: BlurDetectConfig = DEFAULT_BLUR_DETECT_CONFIG,
): { config: BlurDetectConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.threshold !== undefined) {
    const value = Number(patch.threshold)
    if (!Number.isFinite(value)) {
      warnings.push({ field: 'threshold', reason: 'expected-number' })
    } else {
      const clamped = Math.round(Math.min(MAX_BLUR_THRESHOLD, Math.max(0, value)))
      if (clamped !== value) warnings.push({ field: 'threshold', reason: `clamped-0-${MAX_BLUR_THRESHOLD}` })
      config.threshold = clamped
    }
  }
  return { config, warnings }
}

export type BlurKind = 'transparent' | 'blurred' | 'sharp'

export interface BlurAnalysis {
  width: number
  height: number
  totalPixels: number
  visiblePixels: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  sampleWidth: number
  sampleHeight: number
  sampleEdge: number
  validNeighborhoods: number
  score: number
  threshold: number
  blurred: boolean
  kind: BlurKind
}

/**
 * Deterministic sharpness indicator: Rec.709 luma is area-box sampled to fit a
 * 256 px longest edge, then the variance of the 4-neighbor discrete Laplacian is
 * measured only over visible (alpha>0) 3x3 neighbourhoods. Transparent pixels
 * (alpha=0) are ignored; an all-transparent image is kind "transparent".
 * The score is relative and is not a guarantee of human-perceived sharpness.
 */
export function analyzeBlurPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  threshold = DEFAULT_BLUR_DETECT_CONFIG.threshold,
): BlurAnalysis {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for blur detection')
  }
  let transparentPixels = 0
  let partialPixels = 0
  let opaquePixels = 0
  const scale = Math.min(1, BLUR_SAMPLE_EDGE / Math.max(width, height))
  const sampleWidth = Math.max(1, Math.round(width * scale))
  const sampleHeight = Math.max(1, Math.round(height * scale))
  const sampled = new Float32Array(sampleWidth * sampleHeight)
  const visible = new Uint8Array(sampleWidth * sampleHeight)
  for (let sy = 0; sy < sampleHeight; sy += 1) {
    const y0 = Math.floor((sy * height) / sampleHeight)
    const y1 = Math.max(y0 + 1, Math.floor(((sy + 1) * height) / sampleHeight))
    for (let sx = 0; sx < sampleWidth; sx += 1) {
      const x0 = Math.floor((sx * width) / sampleWidth)
      const x1 = Math.max(x0 + 1, Math.floor(((sx + 1) * width) / sampleWidth))
      let sum = 0
      let count = 0
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const at = (y * width + x) * 4
          const alpha = data[at + 3]
          if (alpha === 0) {
            transparentPixels += 1
            continue
          }
          if (alpha === 255) opaquePixels += 1
          else partialPixels += 1
          sum += 0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2]
          count += 1
        }
      }
      const sampleAt = sy * sampleWidth + sx
      if (count > 0) {
        sampled[sampleAt] = sum / count
        visible[sampleAt] = 1
      }
    }
  }
  let sum = 0
  let sumSq = 0
  let validNeighborhoods = 0
  for (let y = 1; y < sampleHeight - 1; y += 1) {
    for (let x = 1; x < sampleWidth - 1; x += 1) {
      const at = y * sampleWidth + x
      if (!visible[at] || !visible[at - 1] || !visible[at + 1] || !visible[at - sampleWidth] || !visible[at + sampleWidth]) continue
      const value = 4 * sampled[at] - sampled[at - 1] - sampled[at + 1] - sampled[at - sampleWidth] - sampled[at + sampleWidth]
      sum += value
      sumSq += value * value
      validNeighborhoods += 1
    }
  }
  const rawVariance = validNeighborhoods > 0 ? sumSq / validNeighborhoods - (sum / validNeighborhoods) ** 2 : 0
  const score = Math.round(Math.max(0, rawVariance) * 10000) / 10000
  const visiblePixels = partialPixels + opaquePixels
  const transparent = visiblePixels === 0
  const blurred = !transparent && score < threshold
  return {
    width,
    height,
    totalPixels: total,
    visiblePixels,
    transparentPixels,
    partialPixels,
    opaquePixels,
    sampleWidth,
    sampleHeight,
    sampleEdge: BLUR_SAMPLE_EDGE,
    validNeighborhoods,
    score,
    threshold,
    blurred,
    kind: transparent ? 'transparent' : blurred ? 'blurred' : 'sharp',
  }
}
