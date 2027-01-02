import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export type GaussianBoundary = 'clamp' | 'reflect' | 'wrap'

export const MIN_GAUSSIAN_SIGMA = 0.1
export const MAX_GAUSSIAN_SIGMA = 16
export const MIN_GAUSSIAN_RADIUS = 1
export const MAX_GAUSSIAN_RADIUS = 32
export const MAX_GAUSSIAN_EDGE = 4096
export const MAX_GAUSSIAN_PIXELS = 4_000_000
export const MAX_GAUSSIAN_OPERATIONS = 128_000_000
export const DEFAULT_GAUSSIAN_CONFIG: GaussianConfig = { sigma: 2, radius: 6, boundary: 'clamp' }
export const GAUSSIAN_BLUR_SEMANTICS =
  'full-canvas separable Gaussian convolution on straight RGBA converted to premultiplied channels (R*A/255, G*A/255, B*A/255, A; alpha=0 hidden RGB is never read) with normalized symmetric kernel weights exp(-k^2/(2*sigma^2)) for integer offsets -radius..radius (kernel length 2*radius+1); horizontal then vertical pass with explicit boundary mapping: clamp=replicate edge, reflect=reflect-101 mirror, wrap=periodic; vertical pass unpremultiplies by convolved alpha, rounds RGB/A and clamps 0..255, and clears RGB to 0 whenever output alpha is 0; output opaque/alpha PNG via pure-TypeScript RGBA encoder; limits edge<=4096, pixels<=4,000,000, operations=width*height*(4*radius+4)<=128,000,000; rejects invalid sigma/radius/boundary; not directional motion blur, not sharpening, not median denoise, not bilateral/edge-preserving'

export interface GaussianConfig {
  sigma: number
  radius: number
  boundary: GaussianBoundary
}

export interface GaussianOptions {
  shouldCancel?: () => boolean
}

export interface GaussianReport {
  width: number
  height: number
  sigma: number
  radius: number
  boundary: GaussianBoundary
  kernelLength: number
  totalPixels: number
  operations: number
  premultipliedAlpha: boolean
  semantics: string
}

export interface GaussianResult extends GaussianReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isSigma(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_GAUSSIAN_SIGMA && value <= MAX_GAUSSIAN_SIGMA
}

function isRadius(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_GAUSSIAN_RADIUS && value <= MAX_GAUSSIAN_RADIUS
}

function isBoundary(value: unknown): value is GaussianBoundary {
  return value === 'clamp' || value === 'reflect' || value === 'wrap'
}

export function normalizeGaussianConfig(
  input: unknown,
  base: GaussianConfig = DEFAULT_GAUSSIAN_CONFIG,
): { config: GaussianConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.sigma !== undefined) {
    const value = toNumber(patch.sigma)
    if (isSigma(value)) config.sigma = value
    else warnings.push({ field: 'sigma', reason: `expected-number-${MIN_GAUSSIAN_SIGMA}-${MAX_GAUSSIAN_SIGMA}` })
  }
  if (patch.radius !== undefined) {
    const value = toNumber(patch.radius)
    if (isRadius(value)) config.radius = value
    else warnings.push({ field: 'radius', reason: `expected-integer-${MIN_GAUSSIAN_RADIUS}-${MAX_GAUSSIAN_RADIUS}` })
  }
  if (patch.boundary !== undefined) {
    if (isBoundary(patch.boundary)) config.boundary = patch.boundary
    else warnings.push({ field: 'boundary', reason: 'expected-clamp-reflect-or-wrap' })
  }
  return { config, warnings }
}

export function parseGaussianConfig(input: unknown): GaussianConfig {
  if (input == null) return { ...DEFAULT_GAUSSIAN_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('GAUSS-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: GaussianConfig = { ...DEFAULT_GAUSSIAN_CONFIG }
  if (patch.sigma !== undefined) {
    const value = toNumber(patch.sigma)
    if (!isSigma(value)) throw new E('GAUSS-1001', `sigma must be a number ${MIN_GAUSSIAN_SIGMA}..${MAX_GAUSSIAN_SIGMA}`)
    config.sigma = value
  }
  if (patch.radius !== undefined) {
    const value = toNumber(patch.radius)
    if (!isRadius(value)) throw new E('GAUSS-1001', `radius must be an integer ${MIN_GAUSSIAN_RADIUS}..${MAX_GAUSSIAN_RADIUS}`)
    config.radius = value
  }
  if (patch.boundary !== undefined) {
    if (!isBoundary(patch.boundary)) throw new E('GAUSS-1001', 'boundary must be clamp, reflect or wrap')
    config.boundary = patch.boundary
  }
  return config
}

function mapIndex(index: number, size: number, boundary: GaussianBoundary): number {
  if (boundary === 'clamp') return index < 0 ? 0 : index >= size ? size - 1 : index
  if (boundary === 'wrap') return ((index % size) + size) % size
  if (size === 1) return 0
  const period = 2 * (size - 1)
  let m = index % period
  if (m < 0) m += period
  return m < size ? m : period - m
}

function makeKernel(sigma: number, radius: number): Float64Array {
  const weights = new Float64Array(2 * radius + 1)
  let sum = 0
  for (let k = -radius; k <= radius; k += 1) {
    const weight = Math.exp(-(k * k) / (2 * sigma * sigma))
    weights[k + radius] = weight
    sum += weight
  }
  for (let i = 0; i < weights.length; i += 1) weights[i] /= sum
  return weights
}

/** Full-canvas separable Gaussian blur with premultiplied alpha and explicit boundary handling. */
export function gaussianBlurPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_GAUSSIAN_CONFIG,
  options: GaussianOptions = {},
): GaussianResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('GAUSS-1001', 'invalid dimensions')
  if (width > MAX_GAUSSIAN_EDGE || height > MAX_GAUSSIAN_EDGE || width * height > MAX_GAUSSIAN_PIXELS) throw new E('GAUSS-1004', 'pixel limit exceeded')
  if (data.length < width * height * 4) throw new E('GAUSS-1001', 'invalid pixel buffer')
  const config = parseGaussianConfig(rawConfig)
  const totalPixels = width * height
  const kernelLength = 2 * config.radius + 1
  const operations = totalPixels * (4 * config.radius + 4)
  if (!Number.isFinite(operations) || operations > MAX_GAUSSIAN_OPERATIONS) throw new E('GAUSS-1004', 'operation limit exceeded')
  if (options.shouldCancel?.()) throw new E('GAUSS-9001', 'cancelled')
  const weights = makeKernel(config.sigma, config.radius)
  const horizontal = new Float32Array(totalPixels * 4)
  const rowPremul = new Float64Array(width * 4)
  for (let y = 0; y < height; y += 1) {
    if (options.shouldCancel?.() && y > 0 && y % 16 === 0) throw new E('GAUSS-9001', 'cancelled')
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      const alpha = data[at + 3]
      const base = x * 4
      if (alpha === 0) {
        rowPremul[base] = 0
        rowPremul[base + 1] = 0
        rowPremul[base + 2] = 0
        rowPremul[base + 3] = 0
      } else {
        const factor = alpha / 255
        rowPremul[base] = data[at] * factor
        rowPremul[base + 1] = data[at + 1] * factor
        rowPremul[base + 2] = data[at + 2] * factor
        rowPremul[base + 3] = alpha
      }
    }
    for (let x = 0; x < width; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let k = -config.radius; k <= config.radius; k += 1) {
        const weight = weights[k + config.radius]
        const sx = mapIndex(x + k, width, config.boundary)
        const sourceAt = sx * 4
        r += weight * rowPremul[sourceAt]
        g += weight * rowPremul[sourceAt + 1]
        b += weight * rowPremul[sourceAt + 2]
        a += weight * rowPremul[sourceAt + 3]
      }
      const dest = (y * width + x) * 4
      horizontal[dest] = r
      horizontal[dest + 1] = g
      horizontal[dest + 2] = b
      horizontal[dest + 3] = a
    }
  }
  const output = new Uint8ClampedArray(totalPixels * 4)
  for (let y = 0; y < height; y += 1) {
    if (options.shouldCancel?.() && y > 0 && y % 16 === 0) throw new E('GAUSS-9001', 'cancelled')
    for (let x = 0; x < width; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let k = -config.radius; k <= config.radius; k += 1) {
        const weight = weights[k + config.radius]
        const sy = mapIndex(y + k, height, config.boundary)
        const sourceAt = (sy * width + x) * 4
        r += weight * horizontal[sourceAt]
        g += weight * horizontal[sourceAt + 1]
        b += weight * horizontal[sourceAt + 2]
        a += weight * horizontal[sourceAt + 3]
      }
      const alphaFloat = Math.max(0, Math.min(255, a))
      const alpha = Math.round(alphaFloat)
      const at = (y * width + x) * 4
      if (alpha === 0 || alphaFloat <= 0) {
        output[at] = 0
        output[at + 1] = 0
        output[at + 2] = 0
        output[at + 3] = 0
      } else {
        const scale = 255 / alphaFloat
        output[at] = Math.max(0, Math.min(255, Math.round(r * scale)))
        output[at + 1] = Math.max(0, Math.min(255, Math.round(g * scale)))
        output[at + 2] = Math.max(0, Math.min(255, Math.round(b * scale)))
        output[at + 3] = alpha
      }
    }
  }
  if (options.shouldCancel?.()) throw new E('GAUSS-9001', 'cancelled')
  return {
    data: output, width, height, sigma: config.sigma, radius: config.radius, boundary: config.boundary,
    kernelLength, totalPixels, operations, premultipliedAlpha: true, semantics: GAUSSIAN_BLUR_SEMANTICS,
  }
}
