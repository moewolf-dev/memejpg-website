import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MIN_ADAPTIVE_BLOCK = 3
export const MAX_ADAPTIVE_BLOCK = 31
export const DEFAULT_ADAPTIVE_CONFIG: AdaptiveThresholdConfig = { blockSize: 11, offset: 2 }
export const MIN_ADAPTIVE_OFFSET = -20
export const MAX_ADAPTIVE_OFFSET = 20
export const MAX_ADAPTIVE_EDGE = 4096
export const MAX_ADAPTIVE_PIXELS = 4_000_000
export const MAX_ADAPTIVE_OPERATIONS = 128_000_000
export const ADAPTIVE_SEMANTICS =
  'local adaptive Gaussian threshold: source straight RGBA composited over white (alpha=0 treated as white 255 without reading hidden RGB), grayscale=round(Rec.709 R,G,B) of white-composited channels; blockSize odd integer 3..31, Gaussian sigma=0.3*((blockSize-1)*0.5-1)+0.8, normalized separable kernel with replicate-border clamping; localMean computed by horizontal then vertical Gaussian pass; threshold=localMean-offset with integer offset -20..20; output opaque 0/255 black/white PNG using OpenCV THRESH_BINARY rule gray>threshold => 255 else 0 (strict >); transparent source pixels become white background, output alpha always 255; global Otsu comparison reported (otsuThreshold and differing pixel count); complexity=width*height*(2*blockSize+6) <=128,000,000; not global manual/Otsu thresholding'

export interface AdaptiveThresholdConfig {
  blockSize: number
  offset: number
}

export interface AdaptiveThresholdOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface AdaptiveThresholdReport {
  width: number
  height: number
  blockSize: number
  offset: number
  sigma: number
  totalPixels: number
  operations: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  blackPixels: number
  whitePixels: number
  localThresholdMin: number
  localThresholdMax: number
  otsuThreshold: number
  otsuBlackPixels: number
  differenceFromOtsuPixels: number
  differentFromOtsu: boolean
  semantics: string
}

export interface AdaptiveThresholdResult extends AdaptiveThresholdReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isBlockSize(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_ADAPTIVE_BLOCK && value <= MAX_ADAPTIVE_BLOCK && value % 2 === 1
}

function isOffset(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_ADAPTIVE_OFFSET && value <= MAX_ADAPTIVE_OFFSET
}

export function normalizeAdaptiveThresholdConfig(
  input: unknown,
  base: AdaptiveThresholdConfig = DEFAULT_ADAPTIVE_CONFIG,
): { config: AdaptiveThresholdConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.blockSize !== undefined) {
    const value = toNumber(patch.blockSize)
    if (isBlockSize(value)) config.blockSize = value
    else warnings.push({ field: 'blockSize', reason: `expected-odd-integer-${MIN_ADAPTIVE_BLOCK}-${MAX_ADAPTIVE_BLOCK}` })
  }
  if (patch.offset !== undefined) {
    const value = toNumber(patch.offset)
    if (isOffset(value)) config.offset = value
    else warnings.push({ field: 'offset', reason: `expected-integer-${MIN_ADAPTIVE_OFFSET}-${MAX_ADAPTIVE_OFFSET}` })
  }
  return { config, warnings }
}

export function parseAdaptiveThresholdConfig(input: unknown): AdaptiveThresholdConfig {
  if (input == null) return { ...DEFAULT_ADAPTIVE_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('ADAPTIVE-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: AdaptiveThresholdConfig = { ...DEFAULT_ADAPTIVE_CONFIG }
  if (patch.blockSize !== undefined) {
    const value = toNumber(patch.blockSize)
    if (!isBlockSize(value)) throw new E('ADAPTIVE-1001', `blockSize must be an odd integer ${MIN_ADAPTIVE_BLOCK}..${MAX_ADAPTIVE_BLOCK}`)
    config.blockSize = value
  }
  if (patch.offset !== undefined) {
    const value = toNumber(patch.offset)
    if (!isOffset(value)) throw new E('ADAPTIVE-1001', `offset must be an integer ${MIN_ADAPTIVE_OFFSET}..${MAX_ADAPTIVE_OFFSET}`)
    config.offset = value
  }
  return config
}

export function adaptiveGaussianWeights(blockSize: number): { radius: number; sigma: number; weights: Float64Array } {
  if (!isBlockSize(blockSize)) throw new Error('blockSize must be an odd integer 3..31')
  const radius = (blockSize - 1) / 2
  const sigma = 0.3 * ((blockSize - 1) * 0.5 - 1) + 0.8
  const weights = new Float64Array(blockSize)
  let sum = 0
  for (let k = -radius; k <= radius; k += 1) {
    const weight = Math.exp(-(k * k) / (2 * sigma * sigma))
    weights[k + radius] = weight
    sum += weight
  }
  for (let i = 0; i < weights.length; i += 1) weights[i] /= sum
  return { radius, sigma, weights }
}

export function otsuThresholdFromGray(gray: Uint8Array): number {
  const histogram = new Array<number>(256).fill(0)
  let count = 0
  let sum = 0
  for (let i = 0; i < gray.length; i += 1) {
    const value = gray[i]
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

function clampInt(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

/** Gaussian-weighted local adaptive binarization with explicit white transparency and Otsu comparison. */
export async function adaptiveThresholdPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_ADAPTIVE_CONFIG,
  options: AdaptiveThresholdOptions = {},
): Promise<AdaptiveThresholdResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('ADAPTIVE-1001', 'invalid dimensions')
  if (width > MAX_ADAPTIVE_EDGE || height > MAX_ADAPTIVE_EDGE || width * height > MAX_ADAPTIVE_PIXELS) throw new E('ADAPTIVE-1004', 'pixel limit exceeded')
  if (data.length < width * height * 4) throw new E('ADAPTIVE-1001', 'invalid pixel buffer')
  const config = parseAdaptiveThresholdConfig(rawConfig)
  const totalPixels = width * height
  const operations = totalPixels * (2 * config.blockSize + 6)
  if (!Number.isFinite(operations) || operations > MAX_ADAPTIVE_OPERATIONS) throw new E('ADAPTIVE-1004', 'complexity limit exceeded')
  const { radius, sigma, weights } = adaptiveGaussianWeights(config.blockSize)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('ADAPTIVE-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const gray = new Uint8Array(totalPixels)
  let transparentPixels = 0
  let partialPixels = 0
  let opaquePixels = 0
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      const i = row + x
      const at = i * 4
      const alpha = data[at + 3]
      if (alpha === 0) {
        gray[i] = 255
        transparentPixels += 1
        continue
      }
      if (alpha === 255) opaquePixels += 1
      else partialPixels += 1
      const inverse = 255 - alpha
      const r = Math.round((data[at] * alpha + 255 * inverse) / 255)
      const g = Math.round((data[at + 1] * alpha + 255 * inverse) / 255)
      const b = Math.round((data[at + 2] * alpha + 255 * inverse) / 255)
      gray[i] = Math.max(0, Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)))
    }
  }
  const otsuThreshold = otsuThresholdFromGray(gray)
  const horizontal = new Float64Array(totalPixels)
  const localMean = new Float64Array(totalPixels)
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      let sum = 0
      for (let k = -radius; k <= radius; k += 1) {
        const sx = clampInt(x + k, 0, width - 1)
        sum += gray[row + sx] * weights[k + radius]
      }
      horizontal[row + x] = sum
    }
  }
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      let sum = 0
      for (let k = -radius; k <= radius; k += 1) {
        const sy = clampInt(y + k, 0, height - 1)
        sum += horizontal[sy * width + x] * weights[k + radius]
      }
      localMean[row + x] = sum
    }
  }
  const output = new Uint8ClampedArray(totalPixels * 4)
  let blackPixels = 0
  let whitePixels = 0
  let otsuBlackPixels = 0
  let differenceFromOtsuPixels = 0
  let localThresholdMin = Number.POSITIVE_INFINITY
  let localThresholdMax = Number.NEGATIVE_INFINITY
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      const i = row + x
      const threshold = localMean[i] - config.offset
      if (threshold < localThresholdMin) localThresholdMin = threshold
      if (threshold > localThresholdMax) localThresholdMax = threshold
      const value = gray[i] > threshold ? 255 : 0
      const otsuValue = gray[i] > otsuThreshold ? 255 : 0
      if (otsuValue === 0) otsuBlackPixels += 1
      if (value !== otsuValue) differenceFromOtsuPixels += 1
      if (value === 0) blackPixels += 1
      else whitePixels += 1
      const at = i * 4
      output[at] = value
      output[at + 1] = value
      output[at + 2] = value
      output[at + 3] = 255
    }
  }
  check()
  return {
    data: output,
    width,
    height,
    blockSize: config.blockSize,
    offset: config.offset,
    sigma,
    totalPixels,
    operations,
    transparentPixels,
    partialPixels,
    opaquePixels,
    blackPixels,
    whitePixels,
    localThresholdMin: Math.round(localThresholdMin * 100) / 100,
    localThresholdMax: Math.round(localThresholdMax * 100) / 100,
    otsuThreshold,
    otsuBlackPixels,
    differenceFromOtsuPixels,
    differentFromOtsu: differenceFromOtsuPixels > 0,
    semantics: ADAPTIVE_SEMANTICS,
  }
}
