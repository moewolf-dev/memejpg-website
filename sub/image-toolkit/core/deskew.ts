import { normalizeHexColor, hexToRgb } from './color'
import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_DESKEW_EDGE = 4096
export const MAX_DESKEW_PIXELS = 4_000_000
export const MAX_DESKEW_OPERATIONS = 128_000_000
export const MAX_DESKEW_ANGLE = 45
export const DESKEW_AUTO_ANGLE_LIMIT = 20
export const DESKEW_ANGLE_STEP = 0.5
export const DESKEW_ANALYSIS_EDGE = 480
export const DESKEW_MIN_CONFIDENCE = 0.15
export const DESKEW_OPERATION_FACTOR = 16
export const DEFAULT_DESKEW_CONFIG: DeskewConfig = { auto: true, angle: 0, background: '#ffffff' }
export const DESKEW_SEMANTICS =
  'positive skewAngle means text baselines slope downward to the right (clockwise); auto mode estimates the angle by Otsu dark-ink thresholding, downsampled projection-profile variance over -20..+20 deg at 0.5 deg steps with parabolic refinement, and rejects blank/low-contrast/low-confidence/boundary results with DESKEW-1005; manual mode (auto=false) uses config.angle; correction is an expanded-canvas affine rotation by -skewAngle with bilinear sampling over the configured opaque background; source alpha is flattened over background and alpha=0 hidden RGB never read; not a perspective transform or arbitrary manual rotation UI'

export interface DeskewConfig {
  auto: boolean
  angle: number
  background: string
}

export interface DeskewOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface SkewEstimate {
  detected: boolean
  angle: number
  confidence: number
  reason: 'ok' | 'blank-or-low-contrast' | 'insufficient-text' | 'angle-out-of-range' | 'low-confidence'
  threshold: number
  inkRatio: number
  sampleWidth: number
  sampleHeight: number
  bestScore: number
  secondScore: number
}

export interface DeskewReport {
  sourceWidth: number
  sourceHeight: number
  width: number
  height: number
  skewAngle: number
  correctionAngle: number
  skewDirection: 'clockwise' | 'counter-clockwise' | 'none'
  correctionDirection: 'clockwise' | 'counter-clockwise' | 'none'
  confidence: number
  mode: 'auto' | 'manual'
  background: string
  threshold: number
  inkRatio: number
  sampleWidth: number
  sampleHeight: number
  analysisReason: string
  totalPixels: number
  operations: number
  semantics: string
}

export interface DeskewResult extends DeskewReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isAngle(value: number): boolean {
  return Number.isFinite(value) && value >= -MAX_DESKEW_ANGLE && value <= MAX_DESKEW_ANGLE
}

export function normalizeDeskewConfig(
  input: unknown,
  base: DeskewConfig = DEFAULT_DESKEW_CONFIG,
): { config: DeskewConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.auto !== undefined) {
    if (typeof patch.auto === 'boolean') config.auto = patch.auto
    else warnings.push({ field: 'auto', reason: 'expected-boolean' })
  }
  if (patch.angle !== undefined) {
    const value = toNumber(patch.angle)
    if (isAngle(value)) config.angle = value
    else warnings.push({ field: 'angle', reason: `expected-number-minus${MAX_DESKEW_ANGLE}-to-${MAX_DESKEW_ANGLE}` })
  }
  if (patch.background !== undefined) {
    const color = normalizeHexColor(patch.background)
    if (color) config.background = color
    else warnings.push({ field: 'background', reason: 'expected-hex-color' })
  }
  return { config, warnings }
}

export function parseDeskewConfig(input: unknown): DeskewConfig {
  if (input == null) return { ...DEFAULT_DESKEW_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('DESKEW-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: DeskewConfig = { ...DEFAULT_DESKEW_CONFIG }
  if (patch.auto !== undefined) {
    if (typeof patch.auto !== 'boolean') throw new E('DESKEW-1001', 'auto must be boolean')
    config.auto = patch.auto
  }
  if (patch.angle !== undefined) {
    const value = toNumber(patch.angle)
    if (!isAngle(value)) throw new E('DESKEW-1001', `angle must be a number -${MAX_DESKEW_ANGLE}..${MAX_DESKEW_ANGLE}`)
    config.angle = value
  }
  if (patch.background !== undefined) {
    const color = normalizeHexColor(patch.background)
    if (!color) throw new E('DESKEW-1001', 'background must be a #rrggbb hex value')
    config.background = color
  }
  return config
}

function sampleGray(data: Uint8ClampedArray | Uint8Array, width: number, height: number, maxEdge: number): { gray: Float32Array; width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  const sw = Math.max(1, Math.min(maxEdge, Math.round(width * scale)))
  const sh = Math.max(1, Math.min(maxEdge, Math.round(height * scale)))
  const gray = new Float32Array(sw * sh)
  for (let sy = 0; sy < sh; sy += 1) {
    const y0 = Math.floor((sy * height) / sh)
    const y1 = Math.max(y0 + 1, Math.floor(((sy + 1) * height) / sh))
    for (let sx = 0; sx < sw; sx += 1) {
      const x0 = Math.floor((sx * width) / sw)
      const x1 = Math.max(x0 + 1, Math.floor(((sx + 1) * width) / sw))
      let sum = 0
      let count = 0
      for (let y = y0; y < Math.min(height, y1); y += 1) {
        for (let x = x0; x < Math.min(width, x1); x += 1) {
          const at = (y * width + x) * 4
          const alpha = data[at + 3]
          if (alpha === 0) {
            sum += 255
          } else {
            const inv = 255 - alpha
            const r = (data[at] * alpha + 255 * inv) / 255
            const g = (data[at + 1] * alpha + 255 * inv) / 255
            const b = (data[at + 2] * alpha + 255 * inv) / 255
            sum += 0.2126 * r + 0.7152 * g + 0.0722 * b
          }
          count += 1
        }
      }
      gray[sy * sw + sx] = count > 0 ? sum / count : 255
    }
  }
  return { gray, width: sw, height: sh }
}

function otsuThreshold(gray: Float32Array): { threshold: number; min: number; max: number } {
  const hist = new Uint32Array(256)
  let min = 255
  let max = 0
  for (const value of gray) {
    const q = Math.max(0, Math.min(255, Math.round(value)))
    hist[q] += 1
    if (q < min) min = q
    if (q > max) max = q
  }
  const total = gray.length
  let sum = 0
  for (let i = 0; i < 256; i += 1) sum += i * hist[i]
  let wB = 0
  let sumB = 0
  let bestT = 0
  let bestVar = -1
  for (let t = 0; t < 255; t += 1) {
    wB += hist[t]
    if (wB === 0) continue
    const wF = total - wB
    if (wF === 0) break
    sumB += t * hist[t]
    const mB = sumB / wB
    const mF = (sum - sumB) / wF
    const between = wB * wF * (mB - mF) * (mB - mF)
    if (between > bestVar) {
      bestVar = between
      bestT = t
    }
  }
  return { threshold: bestT, min, max }
}

/** Projection-profile skew estimate (pure + deterministic). */
export async function estimateDocumentSkew(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options: DeskewOptions = {},
): Promise<SkewEstimate> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3) {
    return { detected: false, angle: 0, confidence: 0, reason: 'insufficient-text', threshold: 0, inkRatio: 0, sampleWidth: 0, sampleHeight: 0, bestScore: 0, secondScore: 0 }
  }
  if (width > MAX_DESKEW_EDGE || height > MAX_DESKEW_EDGE || width * height > MAX_DESKEW_PIXELS) throw new E('DESKEW-1004', 'source limit exceeded')
  if (data.length < width * height * 4) throw new E('DESKEW-1001', 'invalid pixel buffer')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('DESKEW-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const sample = sampleGray(data, width, height, DESKEW_ANALYSIS_EDGE)
  const { gray, width: sw, height: sh } = sample
  if (sw < 3 || sh < 3) {
    return { detected: false, angle: 0, confidence: 0, reason: 'insufficient-text', threshold: 0, inkRatio: 0, sampleWidth: sw, sampleHeight: sh, bestScore: 0, secondScore: 0 }
  }
  const { threshold, min, max } = otsuThreshold(gray)
  if (max - min < 24) {
    return { detected: false, angle: 0, confidence: 0, reason: 'blank-or-low-contrast', threshold, inkRatio: 0, sampleWidth: sw, sampleHeight: sh, bestScore: 0, secondScore: 0 }
  }
  const inkX: number[] = []
  const inkY: number[] = []
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      if (gray[y * sw + x] <= threshold) {
        inkX.push(x)
        inkY.push(y)
      }
    }
  }
  const inkRatio = inkX.length / (sw * sh)
  if (inkRatio < 0.003 || inkRatio > 0.65) {
    return { detected: false, angle: 0, confidence: 0, reason: 'insufficient-text', threshold, inkRatio, sampleWidth: sw, sampleHeight: sh, bestScore: 0, secondScore: 0 }
  }
  const angles: number[] = []
  for (let angle = -DESKEW_AUTO_ANGLE_LIMIT; angle <= DESKEW_AUTO_ANGLE_LIMIT + 1e-9; angle += DESKEW_ANGLE_STEP) {
    angles.push(Math.round(angle * 10) / 10)
  }
  const scores: number[] = []
  const offset = Math.ceil(sw * Math.sin((DESKEW_AUTO_ANGLE_LIMIT * Math.PI) / 180) + sh) + 2
  const binCount = offset * 2 + 2
  for (let ai = 0; ai < angles.length; ai += 1) {
    if (ai > 0 && ai % 8 === 0) await yieldPoint()
    const rad = (angles[ai] * Math.PI) / 180
    const sin = Math.sin(rad)
    const cos = Math.cos(rad)
    const hist = new Int32Array(binCount)
    for (let i = 0; i < inkX.length; i += 1) {
      const row = Math.round(inkY[i] * cos - inkX[i] * sin) + offset
      if (row >= 0 && row < binCount) hist[row] += 1
    }
    let score = 0
    for (let b = 0; b < binCount; b += 1) score += hist[b] * hist[b]
    scores.push(score)
  }
  let bestIndex = 0
  for (let i = 1; i < scores.length; i += 1) {
    if (scores[i] > scores[bestIndex] + 1e-9 || (Math.abs(scores[i] - scores[bestIndex]) <= 1e-9 && Math.abs(angles[i]) < Math.abs(angles[bestIndex]))) {
      bestIndex = i
    }
  }
  const bestRawScore = scores[bestIndex]
  let secondScore = 0
  for (let i = 0; i < scores.length; i += 1) {
    if (Math.abs(angles[i] - angles[bestIndex]) >= 1.0 - 1e-9) secondScore = Math.max(secondScore, scores[i])
  }
  let refined = angles[bestIndex]
  if (bestIndex > 0 && bestIndex < scores.length - 1) {
    const left = scores[bestIndex - 1]
    const center = scores[bestIndex]
    const right = scores[bestIndex + 1]
    const denom = left - 2 * center + right
    if (denom < -1e-9) {
      const delta = Math.max(-1, Math.min(1, (0.5 * (left - right)) / denom))
      refined = angles[bestIndex] + delta * DESKEW_ANGLE_STEP
    }
  }
  const confidence = Math.max(0, Math.min(1, (bestRawScore - secondScore) / Math.max(bestRawScore, 1)))
  if (Math.abs(angles[bestIndex]) >= DESKEW_AUTO_ANGLE_LIMIT - 1e-6) {
    return { detected: false, angle: 0, confidence: 0, reason: 'angle-out-of-range', threshold, inkRatio, sampleWidth: sw, sampleHeight: sh, bestScore: bestRawScore, secondScore }
  }
  if (!Number.isFinite(confidence) || confidence < DESKEW_MIN_CONFIDENCE) {
    return { detected: false, angle: refined, confidence: Number.isFinite(confidence) ? confidence : 0, reason: 'low-confidence', threshold, inkRatio, sampleWidth: sw, sampleHeight: sh, bestScore: bestRawScore, secondScore }
  }
  return { detected: true, angle: Math.round(refined * 100) / 100, confidence, reason: 'ok', threshold, inkRatio, sampleWidth: sw, sampleHeight: sh, bestScore: bestRawScore, secondScore }
}

function snapAngle(angle: number): number {
  const snapped = Math.round(angle * 100) / 100
  return Object.is(snapped, -0) ? 0 : snapped
}

function directionFor(angle: number): 'clockwise' | 'counter-clockwise' | 'none' {
  if (angle > 0) return 'clockwise'
  if (angle < 0) return 'counter-clockwise'
  return 'none'
}

/** Correct skew with an expanded-canvas affine rotation (source alpha flattened over background). */
export async function deskewPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_DESKEW_CONFIG,
  options: DeskewOptions = {},
): Promise<DeskewResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('DESKEW-1001', 'invalid dimensions')
  if (width > MAX_DESKEW_EDGE || height > MAX_DESKEW_EDGE || width * height > MAX_DESKEW_PIXELS) throw new E('DESKEW-1004', 'source limit exceeded')
  if (data.length < width * height * 4) throw new E('DESKEW-1001', 'invalid pixel buffer')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('DESKEW-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const config = parseDeskewConfig(rawConfig)
  let skewAngle: number
  let confidence: number
  let mode: 'auto' | 'manual'
  let analysisReason: string
  let threshold = 0
  let inkRatio = 0
  let sampleWidth = 0
  let sampleHeight = 0
  if (config.auto) {
    const estimate = await estimateDocumentSkew(data, width, height, options)
    threshold = estimate.threshold
    inkRatio = estimate.inkRatio
    sampleWidth = estimate.sampleWidth
    sampleHeight = estimate.sampleHeight
    analysisReason = estimate.reason
    if (!estimate.detected) {
      throw new E('DESKEW-1005', `cannot estimate skew (${estimate.reason}; confidence ${estimate.confidence.toFixed(3)}); set auto=false and provide a manual angle`)
    }
    skewAngle = snapAngle(estimate.angle)
    confidence = Math.round(estimate.confidence * 1000) / 1000
    mode = 'auto'
  } else {
    skewAngle = snapAngle(config.angle)
    confidence = 1
    mode = 'manual'
    analysisReason = 'manual-angle'
  }
  await yieldPoint()
  const rad = (skewAngle * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const corners = [
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ]
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [x, y] of corners) {
    const ox = x * cos + y * sin
    const oy = -x * sin + y * cos
    if (ox < minX) minX = ox
    if (ox > maxX) maxX = ox
    if (oy < minY) minY = oy
    if (oy > maxY) maxY = oy
  }
  const outWidth = Math.max(1, Math.ceil(maxX - minX - 1e-9))
  const outHeight = Math.max(1, Math.ceil(maxY - minY - 1e-9))
  const totalPixels = outWidth * outHeight
  if (outWidth > MAX_DESKEW_EDGE || outHeight > MAX_DESKEW_EDGE || totalPixels > MAX_DESKEW_PIXELS) {
    throw new E('DESKEW-1004', 'output limit exceeded')
  }
  const operations = totalPixels * DESKEW_OPERATION_FACTOR + width * height + sampleWidth * sampleHeight * 84
  if (!Number.isFinite(operations) || operations > MAX_DESKEW_OPERATIONS) throw new E('DESKEW-1004', 'operation limit exceeded')
  const [bgR, bgG, bgB] = hexToRgb(config.background)
  const flattened = new Uint8ClampedArray(width * height * 3)
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 64 === 0) await yieldPoint()
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      const alpha = data[at + 3]
      const inv = 255 - alpha
      const o = (y * width + x) * 3
      flattened[o] = Math.max(0, Math.min(255, Math.round((data[at] * alpha + bgR * inv) / 255)))
      flattened[o + 1] = Math.max(0, Math.min(255, Math.round((data[at + 1] * alpha + bgG * inv) / 255)))
      flattened[o + 2] = Math.max(0, Math.min(255, Math.round((data[at + 2] * alpha + bgB * inv) / 255)))
    }
  }
  const out = new Uint8ClampedArray(totalPixels * 4)
  const centerX = outWidth / 2
  const centerY = outHeight / 2
  check()
  for (let oyIndex = 0; oyIndex < outHeight; oyIndex += 1) {
    if (oyIndex > 0 && oyIndex % 32 === 0) await yieldPoint()
    const oy = oyIndex + 0.5 - centerY
    for (let oxIndex = 0; oxIndex < outWidth; oxIndex += 1) {
      const ox = oxIndex + 0.5 - centerX
      const dx = ox * cos - oy * sin
      const dy = ox * sin + oy * cos
      const srcX = width / 2 + dx
      const srcY = height / 2 + dy
      const outAt = (oyIndex * outWidth + oxIndex) * 4
      if (srcX < 0 || srcX > width || srcY < 0 || srcY > height) {
        out[outAt] = bgR
        out[outAt + 1] = bgG
        out[outAt + 2] = bgB
        out[outAt + 3] = 255
        continue
      }
      const fx = Math.max(0, Math.min(width - 1, srcX - 0.5))
      const fy = Math.max(0, Math.min(height - 1, srcY - 0.5))
      const x0 = Math.floor(fx)
      const y0 = Math.floor(fy)
      const x1 = Math.min(width - 1, x0 + 1)
      const y1 = Math.min(height - 1, y0 + 1)
      const wx = fx - x0
      const wy = fy - y0
      const at00 = (y0 * width + x0) * 3
      const at10 = (y0 * width + x1) * 3
      const at01 = (y1 * width + x0) * 3
      const at11 = (y1 * width + x1) * 3
      const w00 = (1 - wx) * (1 - wy)
      const w10 = wx * (1 - wy)
      const w01 = (1 - wx) * wy
      const w11 = wx * wy
      out[outAt] = Math.max(0, Math.min(255, Math.round(flattened[at00] * w00 + flattened[at10] * w10 + flattened[at01] * w01 + flattened[at11] * w11)))
      out[outAt + 1] = Math.max(0, Math.min(255, Math.round(flattened[at00 + 1] * w00 + flattened[at10 + 1] * w10 + flattened[at01 + 1] * w01 + flattened[at11 + 1] * w11)))
      out[outAt + 2] = Math.max(0, Math.min(255, Math.round(flattened[at00 + 2] * w00 + flattened[at10 + 2] * w10 + flattened[at01 + 2] * w01 + flattened[at11 + 2] * w11)))
      out[outAt + 3] = 255
    }
  }
  check()
  return {
    data: out,
    width: outWidth,
    height: outHeight,
    sourceWidth: width,
    sourceHeight: height,
    skewAngle,
    correctionAngle: snapAngle(-skewAngle),
    skewDirection: directionFor(skewAngle),
    correctionDirection: directionFor(-skewAngle),
    confidence,
    mode,
    background: config.background,
    threshold,
    inkRatio,
    sampleWidth,
    sampleHeight,
    analysisReason,
    totalPixels,
    operations,
    semantics: DESKEW_SEMANTICS,
  }
}
