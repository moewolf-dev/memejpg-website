import type { ConfigWarning } from './exif'

export type ThresholdMode = 'manual' | 'otsu'
export interface ThresholdConfig { mode: ThresholdMode; threshold: number }
export const DEFAULT_THRESHOLD_CONFIG: ThresholdConfig = { mode: 'manual', threshold: 128 }

export function normalizeThresholdConfig(input: unknown, base: ThresholdConfig = DEFAULT_THRESHOLD_CONFIG): { config: ThresholdConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.mode !== undefined) {
    if (patch.mode === 'manual' || patch.mode === 'otsu') config.mode = patch.mode
    else warnings.push({ field: 'mode', reason: 'expected-manual-or-otsu' })
  }
  if (patch.threshold !== undefined) {
    const value = Number(patch.threshold)
    if (!Number.isFinite(value)) warnings.push({ field: 'threshold', reason: 'expected-number' })
    else {
      const clamped = Math.round(Math.min(255, Math.max(0, value)))
      if (clamped !== value) warnings.push({ field: 'threshold', reason: 'clamped-0-255' })
      config.threshold = clamped
    }
  }
  return { config, warnings }
}

function luma(r: number, g: number, b: number): number {
  return Math.max(0, Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)))
}

/** Otsu threshold (0..255) maximizing between-class variance of Rec.709 luma; alpha 0 excluded. */
export function otsuThreshold(data: Uint8ClampedArray | Uint8Array, width: number, height: number): number {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for threshold')
  }
  const histogram = new Array<number>(256).fill(0)
  let count = 0
  let sum = 0
  for (let index = 0; index < total; index += 1) {
    const at = index * 4
    if (data[at + 3] === 0) continue
    const value = luma(data[at], data[at + 1], data[at + 2])
    histogram[value] += 1
    count += 1
    sum += value
  }
  if (count === 0) return 128
  let weightBackground = 0
  let sumBackground = 0
  let bestVariance = -1
  let bestThreshold = 0
  for (let t = 0; t < 256; t += 1) {
    weightBackground += histogram[t]
    if (weightBackground === 0) continue
    const weightForeground = count - weightBackground
    if (weightForeground === 0) break
    sumBackground += t * histogram[t]
    const meanBackground = sumBackground / weightBackground
    const meanForeground = (sum - sumBackground) / weightForeground
    const variance = weightBackground * weightForeground * (meanBackground - meanForeground) ** 2
    if (variance > bestVariance) {
      bestVariance = variance
      bestThreshold = t
    }
  }
  return bestThreshold
}

export interface ThresholdResult {
  data: Uint8ClampedArray
  width: number
  height: number
  mode: ThresholdMode
  threshold: number
  blackPixels: number
  whitePixels: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  totalPixels: number
}

/** Produces true binary black/white RGB pixels; alpha is preserved and alpha 0 stays transparent. */
export function thresholdPixels(data: Uint8ClampedArray | Uint8Array, width: number, height: number, rawConfig: ThresholdConfig): ThresholdResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for threshold')
  }
  const { config } = normalizeThresholdConfig(rawConfig)
  const threshold = config.mode === 'otsu' ? otsuThreshold(data, width, height) : config.threshold
  const output = new Uint8ClampedArray(total * 4)
  let blackPixels = 0
  let whitePixels = 0
  let transparentPixels = 0
  let partialPixels = 0
  let opaquePixels = 0
  for (let index = 0; index < total; index += 1) {
    const at = index * 4
    const alpha = data[at + 3]
    if (alpha === 0) {
      transparentPixels += 1
      continue
    }
    const value = luma(data[at], data[at + 1], data[at + 2]) <= threshold ? 0 : 255
    output[at] = value
    output[at + 1] = value
    output[at + 2] = value
    output[at + 3] = alpha
    if (value === 0) blackPixels += 1
    else whitePixels += 1
    if (alpha === 255) opaquePixels += 1
    else partialPixels += 1
  }
  return { data: output, width, height, mode: config.mode, threshold, blackPixels, whitePixels, transparentPixels, partialPixels, opaquePixels, totalPixels: total }
}
