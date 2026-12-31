import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_FEATHER_EDGE = 4096
export const MAX_FEATHER_PIXELS = 4_000_000
export const MIN_FEATHER_RADIUS = 1
export const MAX_FEATHER_RADIUS = 16
export const MAX_FEATHER_OPERATIONS = 128_000_000
export const DEFAULT_FEATHER_CONFIG: FeatherConfig = { radius: 4 }
export const FEATHER_NEIGHBOR_ORDER: ReadonlyArray<[number, number]> = [
  [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
]
export const FEATHER_SEMANTICS =
  'only the alpha channel is smoothed: separable Gaussian kernel radius r (integer 1..16), length 2r+1, sigma=r/2, normalized exp(-x^2/(2*sigma^2)); horizontal then vertical pass with replicate-border clamping, output alpha=round(clamped 0..255); visible pixels (original alpha>0) keep RGB bytes unchanged; pixels originally alpha=0 that become alpha>0 receive RGB from the nearest original visible pixel under Chebyshev 8-neighbor BFS seeded row-major up to depth r with fixed neighbor order; hidden RGB at alpha=0 is never read or leaked and no black edge is introduced; pixels with output alpha=0 clear RGB to 0; if no original visible pixel exists output stays fully transparent; not an ordinary blur of RGB; complexity=width*height*(2*(2r+1)+4) <=128,000,000'

export interface FeatherConfig {
  radius: number
}

export interface FeatherOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface FeatherReport {
  width: number
  height: number
  radius: number
  sigma: number
  totalPixels: number
  operations: number
  sourceVisiblePixels: number
  newlyVisiblePixels: number
  clearedTransparentPixels: number
  alphaChangedPixels: number
  semantics: string
}

export interface FeatherResult extends FeatherReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isRadius(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_FEATHER_RADIUS && value <= MAX_FEATHER_RADIUS
}

export function normalizeFeatherConfig(
  input: unknown,
  base: FeatherConfig = DEFAULT_FEATHER_CONFIG,
): { config: FeatherConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.radius !== undefined) {
    const value = toNumber(patch.radius)
    if (isRadius(value)) config.radius = value
    else warnings.push({ field: 'radius', reason: `expected-integer-${MIN_FEATHER_RADIUS}-${MAX_FEATHER_RADIUS}` })
  }
  return { config, warnings }
}

export function parseFeatherConfig(input: unknown): FeatherConfig {
  if (input == null) return { ...DEFAULT_FEATHER_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('FEATHER-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: FeatherConfig = { ...DEFAULT_FEATHER_CONFIG }
  if (patch.radius !== undefined) {
    const value = toNumber(patch.radius)
    if (!isRadius(value)) throw new E('FEATHER-1001', `radius must be an integer ${MIN_FEATHER_RADIUS}..${MAX_FEATHER_RADIUS}`)
    config.radius = value
  }
  return config
}

export function featherGaussianWeights(radius: number): Float64Array {
  const sigma = radius / 2
  const weights = new Float64Array(radius * 2 + 1)
  let sum = 0
  for (let k = -radius; k <= radius; k += 1) {
    const weight = Math.exp(-(k * k) / (2 * sigma * sigma))
    weights[k + radius] = weight
    sum += weight
  }
  for (let i = 0; i < weights.length; i += 1) weights[i] /= sum
  return weights
}

function clampInt(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

/** Feather only the alpha contour with a separable Gaussian; propagate source colors into newly visible pixels. */
export async function featherAlphaPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_FEATHER_CONFIG,
  options: FeatherOptions = {},
): Promise<FeatherResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('FEATHER-1001', 'invalid dimensions')
  if (width > MAX_FEATHER_EDGE || height > MAX_FEATHER_EDGE || width * height > MAX_FEATHER_PIXELS) throw new E('FEATHER-1004', 'pixel limit exceeded')
  if (data.length < width * height * 4) throw new E('FEATHER-1001', 'invalid pixel buffer')
  const config = parseFeatherConfig(rawConfig)
  const radius = config.radius
  const sigma = radius / 2
  const totalPixels = width * height
  const operations = totalPixels * (2 * (2 * radius + 1) + 4)
  if (!Number.isFinite(operations) || operations > MAX_FEATHER_OPERATIONS) throw new E('FEATHER-1004', 'complexity limit exceeded')
  const weights = featherGaussianWeights(radius)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('FEATHER-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const alpha = new Uint8Array(totalPixels)
  const horizontal = new Float64Array(totalPixels)
  const smoothed = new Float64Array(totalPixels)
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) alpha[row + x] = data[(row + x) * 4 + 3]
  }
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      let sum = 0
      for (let k = -radius; k <= radius; k += 1) {
        const sx = clampInt(x + k, 0, width - 1)
        sum += alpha[row + sx] * weights[k + radius]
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
      smoothed[row + x] = sum
    }
  }
  check()
  let sourceVisiblePixels = 0
  for (let i = 0; i < totalPixels; i += 1) if (alpha[i] > 0) sourceVisiblePixels += 1
  const sourceIndex = new Int32Array(totalPixels)
  sourceIndex.fill(-1)
  if (sourceVisiblePixels > 0) {
    const queue = new Int32Array(totalPixels)
    const distance = new Uint8Array(totalPixels)
    let head = 0
    let tail = 0
    for (let i = 0; i < totalPixels; i += 1) {
      if (alpha[i] > 0) {
        sourceIndex[i] = i
        distance[i] = 0
        queue[tail] = i
        tail += 1
      }
    }
    while (head < tail) {
      if ((head & 0xffff) === 0) check()
      const current = queue[head]
      head += 1
      if (distance[current] >= radius) continue
      const cx = current % width
      const cy = (current - cx) / width
      const nextDistance = distance[current] + 1
      for (const [dx, dy] of FEATHER_NEIGHBOR_ORDER) {
        const nx = cx + dx
        const ny = cy + dy
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue
        const next = ny * width + nx
        if (sourceIndex[next] !== -1) continue
        sourceIndex[next] = sourceIndex[current]
        distance[next] = nextDistance
        queue[tail] = next
        tail += 1
      }
    }
  }
  const output = new Uint8ClampedArray(totalPixels * 4)
  let newlyVisiblePixels = 0
  let clearedTransparentPixels = 0
  let alphaChangedPixels = 0
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      const i = row + x
      const at = i * 4
      const originalAlpha = alpha[i]
      const outAlpha = clampInt(Math.round(smoothed[i]), 0, 255)
      if (outAlpha !== originalAlpha) alphaChangedPixels += 1
      if (outAlpha === 0) {
        if (originalAlpha > 0) clearedTransparentPixels += 1
        continue
      }
      if (originalAlpha > 0) {
        output[at] = data[at]
        output[at + 1] = data[at + 1]
        output[at + 2] = data[at + 2]
        output[at + 3] = outAlpha
        continue
      }
      const source = sourceIndex[i]
      if (source < 0) continue
      const sourceAt = source * 4
      output[at] = data[sourceAt]
      output[at + 1] = data[sourceAt + 1]
      output[at + 2] = data[sourceAt + 2]
      output[at + 3] = outAlpha
      newlyVisiblePixels += 1
    }
  }
  check()
  return {
    data: output,
    width,
    height,
    radius,
    sigma,
    totalPixels,
    operations,
    sourceVisiblePixels,
    newlyVisiblePixels,
    clearedTransparentPixels,
    alphaChangedPixels,
    semantics: FEATHER_SEMANTICS,
  }
}
