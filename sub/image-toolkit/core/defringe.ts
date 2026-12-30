import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_DEFRINGE_EDGE = 4096
export const MAX_DEFRINGE_PIXELS = 4_000_000
export const MAX_DEFRINGE_OPERATIONS = 64_000_000
export const MIN_DEFRINGE_RADIUS = 1
export const MAX_DEFRINGE_RADIUS = 8
export const DEFAULT_DEFRINGE_CONFIG: DefringeConfig = { radius: 1 }
export const DEFRINGE_SEMANTICS =
  'semi-transparent pixel RGB replaced by rounded mean RGB of opaque alpha=255 neighbors in square Chebyshev window radius r clipped to bounds; transparent/semi-transparent neighbors ignored; opaque pixels unchanged; alpha and geometry unchanged; semi-transparent pixel with no opaque neighbor keeps original RGB; alpha=0 clears hidden RGB to (0,0,0,0)'

export interface DefringeConfig {
  radius: number
}

export interface DefringeOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface DefringeReport {
  width: number
  height: number
  radius: number
  windowSize: number
  totalPixels: number
  transparentPixels: number
  opaquePixels: number
  semiTransparentPixels: number
  resolvedPixels: number
  unresolvedPixels: number
  modifiedPixels: number
  clearedHiddenPixels: number
  operations: number
  semantics: string
}

export interface DefringeResult extends DefringeReport {
  data: Uint8ClampedArray
}

function isRadius(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_DEFRINGE_RADIUS && value <= MAX_DEFRINGE_RADIUS
}

/** Patch-oriented normalization for the versioned page API: invalid values are reported and ignored. */
export function normalizeDefringeConfig(
  input: unknown,
  base: DefringeConfig = DEFAULT_DEFRINGE_CONFIG,
): { config: DefringeConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const raw = (input as Record<string, unknown>).radius
  if (raw !== undefined) {
    const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : Number.NaN
    if (!isRadius(value)) warnings.push({ field: 'radius', reason: `expected-integer-${MIN_DEFRINGE_RADIUS}-${MAX_DEFRINGE_RADIUS}` })
    else config.radius = value
  }
  return { config, warnings }
}

export function parseDefringeConfig(input: unknown): DefringeConfig {
  if (input == null) return { ...DEFAULT_DEFRINGE_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('DEFRINGE-1001', 'config must be an object')
  const raw = (input as Record<string, unknown>).radius
  if (raw === undefined) return { ...DEFAULT_DEFRINGE_CONFIG }
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : Number.NaN
  if (!isRadius(value)) {
    throw new E('DEFRINGE-1001', `radius must be an integer ${MIN_DEFRINGE_RADIUS}..${MAX_DEFRINGE_RADIUS}`)
  }
  return { radius: value }
}

/**
 * Edge colour decontamination using only trusted opaque foreground neighbours.
 * For each semi-transparent pixel, average the unassociated RGB of alpha=255
 * neighbours in the clipped square window (Chebyshev radius r). Pixels without
 * such a neighbour are left unchanged rather than fabricated; opaque pixels and
 * all alpha values are preserved. Fully transparent pixels clear hidden RGB.
 */
export async function defringePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_DEFRINGE_CONFIG,
  options: DefringeOptions = {},
): Promise<DefringeResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('DEFRINGE-1001', 'invalid')
  const totalPixels = width * height
  if (width > MAX_DEFRINGE_EDGE || height > MAX_DEFRINGE_EDGE || totalPixels > MAX_DEFRINGE_PIXELS) throw new E('DEFRINGE-1004', 'limit')
  const { radius } = parseDefringeConfig(rawConfig)
  const windowSize = radius * 2 + 1
  const operations = totalPixels * windowSize * windowSize
  if (operations > MAX_DEFRINGE_OPERATIONS || !Number.isFinite(operations)) throw new E('DEFRINGE-1004', 'limit')
  if (data.length < totalPixels * 4) throw new E('DEFRINGE-1001', 'invalid')
  const out = new Uint8ClampedArray(totalPixels * 4)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('DEFRINGE-9001', 'cancelled')
  }
  const tick = async (row: number) => {
    if (row && row % 16 === 0) {
      check()
      await yieldEvery()
    }
    check()
  }
  let transparentPixels = 0
  let opaquePixels = 0
  let semiTransparentPixels = 0
  let resolvedPixels = 0
  let unresolvedPixels = 0
  let modifiedPixels = 0
  let clearedHiddenPixels = 0
  await tick(0)
  for (let y = 0; y < height; y += 1) {
    await tick(y)
    const y0 = Math.max(0, y - radius)
    const y1 = Math.min(height - 1, y + radius)
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      const alpha = data[at + 3]
      if (alpha === 0) {
        transparentPixels += 1
        if (data[at] !== 0 || data[at + 1] !== 0 || data[at + 2] !== 0) clearedHiddenPixels += 1
        continue
      }
      if (alpha === 255) {
        opaquePixels += 1
        out[at] = data[at]
        out[at + 1] = data[at + 1]
        out[at + 2] = data[at + 2]
        out[at + 3] = alpha
        continue
      }
      semiTransparentPixels += 1
      const x0 = Math.max(0, x - radius)
      const x1 = Math.min(width - 1, x + radius)
      let count = 0
      let sumR = 0
      let sumG = 0
      let sumB = 0
      for (let yy = y0; yy <= y1; yy += 1) {
        for (let xx = x0; xx <= x1; xx += 1) {
          const neighbor = (yy * width + xx) * 4
          if (data[neighbor + 3] !== 255) continue
          count += 1
          sumR += data[neighbor]
          sumG += data[neighbor + 1]
          sumB += data[neighbor + 2]
        }
      }
      if (count === 0) {
        unresolvedPixels += 1
        out[at] = data[at]
        out[at + 1] = data[at + 1]
        out[at + 2] = data[at + 2]
        out[at + 3] = alpha
        continue
      }
      resolvedPixels += 1
      const r = Math.round(sumR / count)
      const g = Math.round(sumG / count)
      const b = Math.round(sumB / count)
      out[at] = r
      out[at + 1] = g
      out[at + 2] = b
      out[at + 3] = alpha
      if (r !== data[at] || g !== data[at + 1] || b !== data[at + 2]) modifiedPixels += 1
    }
  }
  check()
  return {
    data: out,
    width,
    height,
    radius,
    windowSize,
    totalPixels,
    transparentPixels,
    opaquePixels,
    semiTransparentPixels,
    resolvedPixels,
    unresolvedPixels,
    modifiedPixels,
    clearedHiddenPixels,
    operations,
    semantics: DEFRINGE_SEMANTICS,
  }
}
