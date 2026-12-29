import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const CLAHE_MIN_CLIP = 1
export const CLAHE_MAX_CLIP = 10
export const CLAHE_MIN_TILES = 2
export const CLAHE_MAX_TILES = 16
export const MAX_CLAHE_EDGE = 8192
export const MAX_CLAHE_PIXELS = 4_000_000
export const MAX_CLAHE_OPERATIONS = 32_000_000
export const DEFAULT_CLAHE_CONFIG: ClaheConfig = { clipLimit: 2, tiles: 8 }
export const CLAHE_SEMANTICS =
  'L=round(Rec709); a0 excluded/RGB0; reflect101 pad; cap=max(1,floor(clip*N/256)); excess batch+stride; CDF round(cum*255/N); bilinear tile centers; empty/uniform identity'

export interface ClaheConfig {
  clipLimit: number
  tiles: number
}

export interface ClaheOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface ClaheResult {
  data: Uint8ClampedArray
  width: number
  height: number
  clipLimit: number
  tiles: number
  tileWidth: number
  tileHeight: number
  operations: number
}

export function normalizeClaheConfig(
  input: unknown,
  base: ClaheConfig = DEFAULT_CLAHE_CONFIG,
): { config: ClaheConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.clipLimit !== undefined) {
    const value = Number(patch.clipLimit)
    if (!Number.isFinite(value) || value < CLAHE_MIN_CLIP || value > CLAHE_MAX_CLIP) {
      warnings.push({ field: 'clipLimit', reason: 'expected-1-10' })
    } else config.clipLimit = value
  }
  if (patch.tiles !== undefined) {
    const value = Number(patch.tiles)
    if (!Number.isInteger(value) || value < CLAHE_MIN_TILES || value > CLAHE_MAX_TILES) {
      warnings.push({ field: 'tiles', reason: 'expected-integer-2-16' })
    } else config.tiles = value
  }
  return { config, warnings }
}

function reflect101(index: number, size: number): number {
  if (size === 1) return 0
  const period = 2 * (size - 1)
  const m = index % period
  return m < size ? m : period - m
}

export async function clahePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_CLAHE_CONFIG,
  options: ClaheOptions = {},
): Promise<ClaheResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('CLAHE-1001', 'invalid')
  const total = width * height
  if (width > MAX_CLAHE_EDGE || height > MAX_CLAHE_EDGE || total > MAX_CLAHE_PIXELS) throw new E('CLAHE-1004', 'limit')
  const { config } = normalizeClaheConfig(rawConfig)
  const { clipLimit, tiles } = config
  const operations = total * 8 + tiles * tiles * 256
  if (operations > MAX_CLAHE_OPERATIONS) throw new E('CLAHE-1004', 'limit')
  if (data.length < total * 4) throw new E('CLAHE-1001', 'invalid')
  const tileW = Math.ceil(width / tiles)
  const tileH = Math.ceil(height / tiles)
  const out = new Uint8ClampedArray(total * 4)
  const lut = new Uint8Array(tiles * tiles * 256)
  const hist = new Uint32Array(256)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('CLAHE-9001', 'cancelled')
  }
  const tick = async (index: number, step: number) => {
    if (index && index % step === 0) {
      check()
      await yieldEvery()
    }
    check()
  }
  const luma = (at: number) => Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])
  await tick(0, 8)
  for (let tile = 0; tile < tiles * tiles; tile += 1) {
    await tick(tile, 8)
    hist.fill(0)
    let n = 0
    let lo = 255
    let hi = 0
    const ty = Math.floor(tile / tiles)
    const tx = tile % tiles
    for (let yy = 0; yy < tileH; yy += 1) {
      const gy = ty * tileH + yy
      const sy = gy < height ? gy : reflect101(gy, height)
      for (let xx = 0; xx < tileW; xx += 1) {
        const gx = tx * tileW + xx
        const sx = gx < width ? gx : reflect101(gx, width)
        const at = (sy * width + sx) * 4
        if (data[at + 3] === 0) continue
        const l = luma(at)
        hist[l] += 1
        n += 1
        if (l < lo) lo = l
        if (l > hi) hi = l
      }
    }
    const off = tile * 256
    if (n === 0 || lo === hi) {
      for (let i = 0; i < 256; i += 1) lut[off + i] = i
      continue
    }
    const cap = Math.max(1, Math.floor((clipLimit * n) / 256))
    let clipped = 0
    for (let i = 0; i < 256; i += 1) {
      if (hist[i] > cap) {
        clipped += hist[i] - cap
        hist[i] = cap
      }
    }
    const batch = Math.floor(clipped / 256)
    const residual = clipped - batch * 256
    const step = residual ? Math.max(Math.floor(256 / residual), 1) : 0
    let sum = 0
    let left = residual
    let next = 0
    for (let i = 0; i < 256; i += 1) {
      sum += hist[i] + batch
      if (left > 0 && i === next) {
        sum += 1
        left -= 1
        next += step
      }
      lut[off + i] = Math.round((sum * 255) / n)
    }
  }
  const x0s = new Uint8Array(width)
  const x1s = new Uint8Array(width)
  const wxs = new Float64Array(width)
  for (let x = 0; x < width; x += 1) {
    const f = (x + 0.5) / tileW - 0.5
    const g = Math.floor(f)
    wxs[x] = f - g
    x0s[x] = Math.max(0, Math.min(tiles - 1, g))
    x1s[x] = Math.max(0, Math.min(tiles - 1, g + 1))
  }
  for (let y = 0; y < height; y += 1) {
    await tick(y, 16)
    const f = (y + 0.5) / tileH - 0.5
    const g = Math.floor(f)
    const wy = f - g
    const wy1 = 1 - wy
    const ty0 = Math.max(0, Math.min(tiles - 1, g))
    const ty1 = Math.max(0, Math.min(tiles - 1, g + 1))
    const row0 = ty0 * tiles * 256
    const row1 = ty1 * tiles * 256
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      const alpha = data[at + 3]
      if (alpha === 0) continue
      const l = luma(at)
      const xa = x0s[x]
      const xb = x1s[x]
      const t = wxs[x]
      const t1 = 1 - t
      const value = Math.round((lut[row0 + xa * 256 + l] * t1 + lut[row0 + xb * 256 + l] * t) * wy1 + (lut[row1 + xa * 256 + l] * t1 + lut[row1 + xb * 256 + l] * t) * wy)
      out[at] = value
      out[at + 1] = value
      out[at + 2] = value
      out[at + 3] = alpha
    }
  }
  check()
  return { data: out, width, height, clipLimit, tiles, tileWidth: tileW, tileHeight: tileH, operations }
}
