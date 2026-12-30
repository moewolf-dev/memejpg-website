import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_EDGE_EDGE = 4096
export const MAX_EDGE_PIXELS = 4_000_000
export const MAX_EDGE_OPERATIONS = 128_000_000
export const EDGE_OPERATION_FACTOR = 32
export const EDGE_GAUSSIAN_KERNEL = [1, 6, 15, 20, 15, 6, 1] as const
export const EDGE_GAUSSIAN_RADIUS = 3
export const EDGE_GAUSSIAN_DENOMINATOR = 64
export const DEFAULT_EDGE_CONFIG: EdgeConfig = { lowThreshold: 30, highThreshold: 90 }
export const EDGE_SEMANTICS =
  'gray=round(Rec709 R,G,B) when alpha>0 else 0 (alpha=0 hidden RGB never read); separable binomial-Gaussian [1,6,15,20,15,6,1]/64 clamp-edge; interior 3x3 Sobel /(4*64*64) magnitude; 4-bin direction NMS keeps mag>0 >= both neighbors; borders forced 0; strong mag>=high, weak mag>=low; 8-connected hysteresis; output opaque grayscale RGBA 0/255 alpha=255'

export interface EdgeConfig {
  lowThreshold: number
  highThreshold: number
}

export interface EdgeOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface EdgeReport {
  width: number
  height: number
  totalPixels: number
  edgePixels: number
  operations: number
  config: EdgeConfig
  semantics: string
}

export interface EdgeResult extends EdgeReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isThreshold(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 255
}

export function normalizeEdgeConfig(
  input: unknown,
  base: EdgeConfig = DEFAULT_EDGE_CONFIG,
): { config: EdgeConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const key of ['lowThreshold', 'highThreshold'] as const) {
    if (patch[key] === undefined) continue
    const value = toNumber(patch[key])
    if (!isThreshold(value)) warnings.push({ field: key, reason: 'expected-integer-0-255' })
    else config[key] = value
  }
  if (config.lowThreshold > config.highThreshold) {
    warnings.push({ field: 'thresholdRange', reason: 'expected-low-lte-high' })
    config.lowThreshold = base.lowThreshold
    config.highThreshold = base.highThreshold
  }
  return { config, warnings }
}

export function parseEdgeConfig(input: unknown): EdgeConfig {
  if (input == null) return { ...DEFAULT_EDGE_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('EDGE-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: EdgeConfig = { ...DEFAULT_EDGE_CONFIG }
  for (const key of ['lowThreshold', 'highThreshold'] as const) {
    if (patch[key] === undefined) continue
    const value = toNumber(patch[key])
    if (!isThreshold(value)) throw new E('EDGE-1001', `${key} must be an integer 0..255`)
    config[key] = value
  }
  if (config.lowThreshold > config.highThreshold) throw new E('EDGE-1001', 'lowThreshold must not exceed highThreshold')
  return config
}

/**
 * Real Canny edge detector with explicit 8-bit grayscale, alpha-hidden exclusion,
 * fixed binomial-Gaussian smoothing, Sobel gradients, 4-direction non-maximum
 * suppression, double thresholds and 8-connected hysteresis. The output is an
 * opaque grayscale RGBA edge map (0 or 255, alpha always 255).
 */
export async function edgeDetectPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_EDGE_CONFIG,
  options: EdgeOptions = {},
): Promise<EdgeResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('EDGE-1001', 'invalid')
  const total = width * height
  if (width > MAX_EDGE_EDGE || height > MAX_EDGE_EDGE || total > MAX_EDGE_PIXELS) throw new E('EDGE-1004', 'limit')
  const config = parseEdgeConfig(rawConfig)
  const operations = total * EDGE_OPERATION_FACTOR
  if (operations > MAX_EDGE_OPERATIONS || !Number.isFinite(operations)) throw new E('EDGE-1004', 'limit')
  if (data.length < total * 4) throw new E('EDGE-1001', 'invalid')

  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('EDGE-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const out = new Uint8ClampedArray(total * 4)
  if (width < 3 || height < 3) {
    for (let i = 0; i < total; i += 1) out[i * 4 + 3] = 255
    check()
    return {
      data: out,
      width,
      height,
      totalPixels: total,
      edgePixels: 0,
      operations,
      config,
      semantics: EDGE_SEMANTICS,
    }
  }

  const gray = new Uint8Array(total)
  await yieldPoint()
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      const alpha = data[at + 3]
      if (alpha === 0) continue
      const r = data[at]
      const g = data[at + 1]
      const b = data[at + 2]
      gray[y * width + x] = Math.max(0, Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)))
    }
  }

  const kernel = EDGE_GAUSSIAN_KERNEL
  const radius = EDGE_GAUSSIAN_RADIUS
  const hsum = new Int32Array(total)
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      let sum = 0
      for (let k = -radius; k <= radius; k += 1) {
        const xx = x + k < 0 ? 0 : x + k >= width ? width - 1 : x + k
        sum += kernel[k + radius] * gray[row + xx]
      }
      hsum[row + x] = sum
    }
  }
  const vsum = new Int32Array(total)
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    for (let k = -radius; k <= radius; k += 1) {
      const yy = y + k < 0 ? 0 : y + k >= height ? height - 1 : y + k
      const src = yy * width
      const weight = kernel[k + radius]
      const dest = y * width
      for (let x = 0; x < width; x += 1) vsum[dest + x] += weight * hsum[src + x]
    }
  }
  check()

  // Sobel gradients on the 4096-scaled blurred sums. Raw magnitude is scaled by
  // 16384 = 4 * 64 * 64, so thresholds in 0..255 compare directly in 8-bit units.
  const magnitude = new Float64Array(total)
  const state = new Uint8Array(total)
  const scale = 4 * EDGE_GAUSSIAN_DENOMINATOR * EDGE_GAUSSIAN_DENOMINATOR
  const highScaled = config.highThreshold * scale
  const lowScaled = config.lowThreshold * scale
  for (let y = 1; y < height - 1; y += 1) {
    if (y > 1 && (y - 1) % 32 === 0) await yieldPoint()
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x
      const tl = vsum[i - width - 1]
      const tc = vsum[i - width]
      const tr = vsum[i - width + 1]
      const ml = vsum[i - 1]
      const mr = vsum[i + 1]
      const bl = vsum[i + width - 1]
      const bc = vsum[i + width]
      const br = vsum[i + width + 1]
      const gx = tr + 2 * mr + br - (tl + 2 * ml + bl)
      const gy = bl + 2 * bc + br - (tl + 2 * tc + tr)
      magnitude[i] = Math.sqrt(gx * gx + gy * gy)
      const ax = Math.abs(gx)
      const ay = Math.abs(gy)
      // 0 horizontal, 1 down-right diagonal, 2 vertical, 3 down-left diagonal.
      state[i] = ay * 2 <= ax ? 0 : ax * 2 <= ay ? 2 : gx * gy >= 0 ? 1 : 3
    }
  }
  check()

  // NMS classification overwrites state with 0 (none), 1 (weak), 2 (strong).
  for (let y = 1; y < height - 1; y += 1) {
    if (y > 1 && (y - 1) % 32 === 0) await yieldPoint()
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x
      const mag = magnitude[i]
      const dir = state[i]
      let n1: number
      let n2: number
      if (dir === 0) {
        n1 = magnitude[i - 1]
        n2 = magnitude[i + 1]
      } else if (dir === 1) {
        n1 = magnitude[i - width - 1]
        n2 = magnitude[i + width + 1]
      } else if (dir === 2) {
        n1 = magnitude[i - width]
        n2 = magnitude[i + width]
      } else {
        n1 = magnitude[i - width + 1]
        n2 = magnitude[i + width - 1]
      }
      if (mag > 0 && mag >= n1 && mag >= n2) {
        state[i] = mag >= highScaled ? 2 : mag >= lowScaled ? 1 : 0
      } else state[i] = 0
    }
  }
  check()

  const queue = new Int32Array(total)
  let head = 0
  let tail = 0
  for (let y = 1; y < height - 1; y += 1) {
    if (y > 1 && (y - 1) % 32 === 0) await yieldPoint()
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x
      if (state[i] === 2) {
        state[i] = 3
        queue[tail] = i
        tail += 1
      }
    }
  }
  while (head < tail) {
    if (head > 0 && head % 65_536 === 0) await yieldPoint()
    const i = queue[head]
    head += 1
    const x = i % width
    const y = (i - x) / width
    const x0 = x > 1 ? x - 1 : 1
    const x1 = x < width - 2 ? x + 1 : width - 2
    const y0 = y > 1 ? y - 1 : 1
    const y1 = y < height - 2 ? y + 1 : height - 2
    for (let yy = y0; yy <= y1; yy += 1) {
      for (let xx = x0; xx <= x1; xx += 1) {
        const ni = yy * width + xx
        if (state[ni] === 1) {
          state[ni] = 3
          queue[tail] = ni
          tail += 1
        }
      }
    }
  }
  check()

  let edgePixels = 0
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x
      const at = i * 4
      if (state[i] === 3) {
        out[at] = 255
        out[at + 1] = 255
        out[at + 2] = 255
        edgePixels += 1
      }
      out[at + 3] = 255
    }
  }
  check()
  return {
    data: out,
    width,
    height,
    totalPixels: total,
    edgePixels,
    operations,
    config,
    semantics: EDGE_SEMANTICS,
  }
}
