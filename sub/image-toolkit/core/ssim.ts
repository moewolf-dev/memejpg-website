import { normalizeHexColor, hexToRgb } from './color'
import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_SSIM_EDGE = 4096
export const MAX_SSIM_PIXELS = 1_000_000
export const MAX_SSIM_OPERATIONS = 200_000_000
export const SSIM_MIN_WINDOW = 3
export const SSIM_MAX_WINDOW = 15
export const SSIM_L = 255
export const SSIM_K1 = 0.01
export const SSIM_K2 = 0.03
export const SSIM_C1 = 6.5025
export const SSIM_C2 = 58.5225
export const DEFAULT_SSIM_CONFIG: SsimConfig = { windowSize: 7, background: '#ffffff' }
export const SSIM_YIELD_WORK = 2_000_000
export const SSIM_SEMANTICS =
  'flatten each RGBA image over opaque background: comp=round((C*a+bg*(255-a))/255), alpha=0 uses background and never reads hidden RGB; luma=round(0.2126R+0.7152G+0.0722B); uniform odd window 3..15 with reflect-101 borders (also for images smaller than window); map same size; ux,uy means, varX,varY variance, cov covariance over N=w*w; ssim=clamp(((2uxuy+C1)(2cov+C2))/((ux^2+uy^2+C1)(varX+varY+C2)),-1,1) with C1=6.5025,C2=58.5225; mssim=arithmetic map mean; visualization gray=clamp(round((ssim+1)*127.5),0,255) opaque'

export interface SsimConfig {
  windowSize: number
  background: string
}

export interface SsimOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface SsimConstants {
  L: number
  K1: number
  K2: number
  C1: number
  C2: number
}

export interface SsimResult {
  map: Float64Array
  mssim: number
  min: number
  max: number
  width: number
  height: number
  totalPixels: number
  windowSize: number
  background: string
  config: SsimConfig
  constants: SsimConstants
  operations: number
  semantics: string
}

export interface SsimSummary {
  width: number
  height: number
  windowSize: number
  background: string
  mssim: number
  min: number
  max: number
  operations: number
  semantics: string
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isWindowSize(value: number): boolean {
  return Number.isInteger(value) && value >= SSIM_MIN_WINDOW && value <= SSIM_MAX_WINDOW && value % 2 === 1
}

export function normalizeSsimConfig(
  input: unknown,
  base: SsimConfig = DEFAULT_SSIM_CONFIG,
): { config: SsimConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.windowSize !== undefined) {
    const value = toNumber(patch.windowSize)
    if (!isWindowSize(value)) warnings.push({ field: 'windowSize', reason: `expected-odd-integer-${SSIM_MIN_WINDOW}-${SSIM_MAX_WINDOW}` })
    else config.windowSize = value
  }
  if (patch.background !== undefined) {
    const background = normalizeHexColor(patch.background)
    if (!background) warnings.push({ field: 'background', reason: 'expected-hex-color' })
    else config.background = background
  }
  return { config, warnings }
}

export function parseSsimConfig(input: unknown): SsimConfig {
  if (input == null) return { ...DEFAULT_SSIM_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('SSIM-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: SsimConfig = { ...DEFAULT_SSIM_CONFIG }
  if (patch.windowSize !== undefined) {
    const value = toNumber(patch.windowSize)
    if (!isWindowSize(value)) throw new E('SSIM-1001', `windowSize must be an odd integer ${SSIM_MIN_WINDOW}..${SSIM_MAX_WINDOW}`)
    config.windowSize = value
  }
  if (patch.background !== undefined) {
    const background = normalizeHexColor(patch.background)
    if (!background) throw new E('SSIM-1001', 'background must be a #rrggbb hex value')
    config.background = background
  }
  return config
}

export function reflect101(index: number, size: number): number {
  if (size === 1) return 0
  const period = 2 * (size - 1)
  let m = index % period
  if (m < 0) m += period
  return m < size ? m : period - m
}

/** Maps an SSIM value in [-1,1] to the 0..255 opaque visualization gray. */
export function ssimMapGray(value: number): number {
  const v = Math.max(-1, Math.min(1, value))
  return Math.max(0, Math.min(255, Math.round((v + 1) * 127.5)))
}

function flattenToLuma(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  bg: [number, number, number],
): Uint8Array {
  const total = width * height
  const out = new Uint8Array(total)
  for (let i = 0; i < total; i += 1) {
    const at = i * 4
    const alpha = data[at + 3]
    let r: number
    let g: number
    let b: number
    if (alpha === 255) {
      r = data[at]
      g = data[at + 1]
      b = data[at + 2]
    } else if (alpha === 0) {
      r = bg[0]
      g = bg[1]
      b = bg[2]
    } else {
      const inv = 255 - alpha
      r = Math.round((data[at] * alpha + bg[0] * inv) / 255)
      g = Math.round((data[at + 1] * alpha + bg[1] * inv) / 255)
      b = Math.round((data[at + 2] * alpha + bg[2] * inv) / 255)
    }
    out[i] = Math.max(0, Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)))
  }
  return out
}

/**
 * Local structural similarity map and mean for two equal-size images.
 * Images are flattened over an opaque background into rounded Rec.709 luma,
 * then compared with a uniform odd window (reflect-101 borders, including small
 * images smaller than the window) and explicit SSIM constants C1/C2.
 */
export async function ssimPixels(
  aData: Uint8ClampedArray | Uint8Array,
  aWidth: number,
  aHeight: number,
  bData: Uint8ClampedArray | Uint8Array,
  bWidth: number,
  bHeight: number,
  rawConfig: unknown = DEFAULT_SSIM_CONFIG,
  options: SsimOptions = {},
): Promise<SsimResult> {
  if (
    !Number.isInteger(aWidth) || !Number.isInteger(aHeight) || aWidth < 1 || aHeight < 1 ||
    !Number.isInteger(bWidth) || !Number.isInteger(bHeight) || bWidth < 1 || bHeight < 1
  ) throw new E('SSIM-1001', 'invalid dimensions')
  if (aWidth !== bWidth || aHeight !== bHeight) throw new E('SSIM-1005', 'size mismatch')
  const total = aWidth * aHeight
  if (aWidth > MAX_SSIM_EDGE || aHeight > MAX_SSIM_EDGE || total > MAX_SSIM_PIXELS) throw new E('SSIM-1004', 'limit')
  const config = parseSsimConfig(rawConfig)
  const operations = total * (config.windowSize * 12 + 8)
  if (operations > MAX_SSIM_OPERATIONS || !Number.isFinite(operations)) throw new E('SSIM-1004', 'operation limit')
  if (aData.length < total * 4 || bData.length < total * 4) throw new E('SSIM-1001', 'invalid pixels')

  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('SSIM-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }

  const width = aWidth
  const height = aHeight
  const bg = hexToRgb(config.background)
  await yieldPoint()
  const lumaA = flattenToLuma(aData, width, height, bg)
  const lumaB = flattenToLuma(bData, width, height, bg)
  check()

  const windowSize = config.windowSize
  const radius = (windowSize - 1) / 2
  const N = windowSize * windowSize
  const xRef = new Int32Array(windowSize * width)
  for (let k = 0; k < windowSize; k += 1) {
    const dx = k - radius
    const base = k * width
    for (let x = 0; x < width; x += 1) xRef[base + x] = reflect101(x + dx, width)
  }
  const rowSize = 5 * width
  const cache = new Map<number, Float64Array>()
  const makeRow = (sy: number): Float64Array => {
    const stats = new Float64Array(rowSize)
    const rowBase = sy * width
    for (let k = 0; k < windowSize; k += 1) {
      const xr = k * width
      for (let x = 0; x < width; x += 1) {
        const idx = rowBase + xRef[xr + x]
        const a = lumaA[idx]
        const b = lumaB[idx]
        stats[x] += a
        stats[width + x] += a * a
        stats[2 * width + x] += b
        stats[3 * width + x] += b * b
        stats[4 * width + x] += a * b
      }
    }
    return stats
  }

  const map = new Float64Array(total)
  const rows = new Array<Float64Array>(windowSize)
  const vA = new Float64Array(width)
  const vAA = new Float64Array(width)
  const vB = new Float64Array(width)
  const vBB = new Float64Array(width)
  const vAB = new Float64Array(width)
  let sum = 0
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  let work = 0

  for (let y = 0; y < height; y += 1) {
    const needed = new Set<number>()
    let newRows = 0
    for (let k = 0; k < windowSize; k += 1) {
      const sy = reflect101(y + k - radius, height)
      needed.add(sy)
      let stats = cache.get(sy)
      if (!stats) {
        stats = makeRow(sy)
        cache.set(sy, stats)
        newRows += 1
      }
      rows[k] = stats
    }
    for (const key of [...cache.keys()]) if (!needed.has(key)) cache.delete(key)

    vA.fill(0)
    vAA.fill(0)
    vB.fill(0)
    vBB.fill(0)
    vAB.fill(0)
    for (let k = 0; k < windowSize; k += 1) {
      const stats = rows[k]
      for (let x = 0; x < width; x += 1) {
        vA[x] += stats[x]
        vAA[x] += stats[width + x]
        vB[x] += stats[2 * width + x]
        vBB[x] += stats[3 * width + x]
        vAB[x] += stats[4 * width + x]
      }
    }
    const rowOffset = y * width
    for (let x = 0; x < width; x += 1) {
      const muA = vA[x] / N
      const muB = vB[x] / N
      const varA = Math.max(0, vAA[x] / N - muA * muA)
      const varB = Math.max(0, vBB[x] / N - muB * muB)
      const cov = vAB[x] / N - muA * muB
      const numerator = (2 * muA * muB + SSIM_C1) * (2 * cov + SSIM_C2)
      const denominator = (muA * muA + muB * muB + SSIM_C1) * (varA + varB + SSIM_C2)
      const value = Math.max(-1, Math.min(1, numerator / denominator))
      map[rowOffset + x] = value
      sum += value
      if (value < min) min = value
      if (value > max) max = value
    }
    work += width * (windowSize * 2 + 6) + newRows * width * windowSize
    if (work >= SSIM_YIELD_WORK) {
      await yieldPoint()
      work = 0
    }
  }
  check()
  return {
    map,
    mssim: sum / total,
    min,
    max,
    width,
    height,
    totalPixels: total,
    windowSize,
    background: config.background,
    config,
    constants: { L: SSIM_L, K1: SSIM_K1, K2: SSIM_K2, C1: SSIM_C1, C2: SSIM_C2 },
    operations,
    semantics: SSIM_SEMANTICS,
  }
}
