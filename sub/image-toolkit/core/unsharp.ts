import type { ConfigWarning } from './exif'

export interface UnsharpConfig {
  radius: number
  amount: number
  threshold: number
}

export const DEFAULT_UNSHARP_CONFIG: UnsharpConfig = { radius: 2, amount: 100, threshold: 0 }
export const MAX_UNSHARP_RADIUS = 12
export const MAX_UNSHARP_AMOUNT = 300
export const MAX_UNSHARP_THRESHOLD = 255
export const MAX_UNSHARP_PIXELS = 2_000_000
export const MAX_UNSHARP_EDGE = 4096
export const MAX_UNSHARP_OPERATIONS = 80_000_000

function clampInteger(value: unknown, min: number, max: number, field: keyof UnsharpConfig, warnings: ConfigWarning[]): number | null {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    warnings.push({ field, reason: 'expected-number' })
    return null
  }
  const clamped = Math.round(Math.min(max, Math.max(min, number)))
  if (clamped !== number) warnings.push({ field, reason: `clamped-${min}-${max}` })
  return clamped
}

export function normalizeUnsharpConfig(
  input: unknown,
  base: UnsharpConfig = DEFAULT_UNSHARP_CONFIG,
): { config: UnsharpConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.radius !== undefined) {
    const value = clampInteger(patch.radius, 1, MAX_UNSHARP_RADIUS, 'radius', warnings)
    if (value !== null) config.radius = value
  }
  if (patch.amount !== undefined) {
    const value = clampInteger(patch.amount, 0, MAX_UNSHARP_AMOUNT, 'amount', warnings)
    if (value !== null) config.amount = value
  }
  if (patch.threshold !== undefined) {
    const value = clampInteger(patch.threshold, 0, MAX_UNSHARP_THRESHOLD, 'threshold', warnings)
    if (value !== null) config.threshold = value
  }
  return { config, warnings }
}

/** Normalized 1-D Gaussian kernel; `radius` is sigma in pixels and the kernel spans ±3σ. */
export function gaussianKernel(radius: number): { weights: number[]; half: number } {
  const sigma = Math.max(0.1, radius)
  const half = Math.ceil(sigma * 3)
  const raw: number[] = []
  let total = 0
  for (let index = -half; index <= half; index += 1) {
    const weight = Math.exp(-(index * index) / (2 * sigma * sigma))
    raw.push(weight)
    total += weight
  }
  return { weights: raw.map((weight) => weight / total), half }
}

/** Separable two-pass cost estimate: pixels × taps × 2 (horizontal + vertical). */
export function unsharpOperations(width: number, height: number, radius: number): number {
  const half = Math.ceil(Math.max(0.1, radius) * 3)
  return width * height * (2 * half + 1) * 2
}

export interface UnsharpOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface UnsharpResult {
  data: Uint8ClampedArray
  modifiedPixels: number
  totalPixels: number
  operations: number
}

/**
 * Unsharp mask: Gaussian blur with alpha-weighted normalized convolution, then
 * RGB += amount × (original − blurred) for pixels whose max channel difference
 * reaches `threshold`. Alpha is preserved, fully transparent pixels are skipped.
 */
export async function unsharpMaskPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  config: UnsharpConfig,
  options: UnsharpOptions = {},
): Promise<UnsharpResult> {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for unsharp mask')
  }
  const output = new Uint8ClampedArray(data)
  const operations = unsharpOperations(width, height, config.radius)
  if (config.amount === 0) return { data: output, modifiedPixels: 0, totalPixels: total, operations: 0 }
  const { weights, half } = gaussianKernel(config.radius)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const checkCancel = () => {
    if (options.shouldCancel?.()) throw new Error('cancelled')
  }
  const horizontal = new Float32Array(total * 4)
  let nextYield = 32

  checkCancel()
  for (let y = 0; y < height; y += 1) {
    if (y >= nextYield) {
      nextYield += 32
      checkCancel()
      await yieldEvery()
    }
    for (let x = 0; x < width; x += 1) {
      let sumA = 0
      let sumR = 0
      let sumG = 0
      let sumB = 0
      for (let k = -half; k <= half; k += 1) {
        const sx = Math.min(width - 1, Math.max(0, x + k))
        const at = (y * width + sx) * 4
        const alpha = data[at + 3] / 255
        if (alpha === 0) continue
        const weight = weights[k + half] * alpha
        sumA += weight
        sumR += data[at] * weight
        sumG += data[at + 1] * weight
        sumB += data[at + 2] * weight
      }
      const outAt = (y * width + x) * 4
      horizontal[outAt] = sumR
      horizontal[outAt + 1] = sumG
      horizontal[outAt + 2] = sumB
      horizontal[outAt + 3] = sumA
    }
  }
  await yieldEvery()

  const blurred = new Float32Array(total * 3)
  checkCancel()
  for (let y = 0; y < height; y += 1) {
    if (y >= nextYield) {
      nextYield += 32
      checkCancel()
      await yieldEvery()
    }
    for (let x = 0; x < width; x += 1) {
      let sumA = 0
      let sumR = 0
      let sumG = 0
      let sumB = 0
      for (let k = -half; k <= half; k += 1) {
        const sy = Math.min(height - 1, Math.max(0, y + k))
        const at = (sy * width + x) * 4
        const weight = weights[k + half]
        sumA += horizontal[at + 3] * weight
        sumR += horizontal[at] * weight
        sumG += horizontal[at + 1] * weight
        sumB += horizontal[at + 2] * weight
      }
      const outAt = (y * width + x) * 3
      const sourceAt = (y * width + x) * 4
      if (sumA > 1e-6) {
        blurred[outAt] = sumR / sumA
        blurred[outAt + 1] = sumG / sumA
        blurred[outAt + 2] = sumB / sumA
      } else {
        blurred[outAt] = data[sourceAt]
        blurred[outAt + 1] = data[sourceAt + 1]
        blurred[outAt + 2] = data[sourceAt + 2]
      }
    }
  }
  await yieldEvery()

  const scale = config.amount / 100
  let modifiedPixels = 0
  checkCancel()
  for (let y = 0; y < height; y += 1) {
    if (y >= nextYield) {
      nextYield += 32
      checkCancel()
      await yieldEvery()
    }
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      if (output[at + 3] === 0) continue
      const blurAt = (y * width + x) * 3
      const dr = output[at] - blurred[blurAt]
      const dg = output[at + 1] - blurred[blurAt + 1]
      const db = output[at + 2] - blurred[blurAt + 2]
      const maxDiff = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db))
      if (maxDiff < config.threshold) continue
      const r = Math.max(0, Math.min(255, Math.round(output[at] + dr * scale)))
      const g = Math.max(0, Math.min(255, Math.round(output[at + 1] + dg * scale)))
      const b = Math.max(0, Math.min(255, Math.round(output[at + 2] + db * scale)))
      if (r !== output[at] || g !== output[at + 1] || b !== output[at + 2]) {
        output[at] = r
        output[at + 1] = g
        output[at + 2] = b
        modifiedPixels += 1
      }
    }
  }
  return { data: output, modifiedPixels, totalPixels: total, operations }
}
