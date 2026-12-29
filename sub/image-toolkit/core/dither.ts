import { ToolkitError as E } from './errors'
import type { ConfigWarning } from './exif'

export const MAX_DITHER_EDGE = 8192
export const MAX_DITHER_PIXELS = 4_000_000
export const DITHER_MODES = ['bayer', 'floyd-steinberg'] as const
export const DITHER_LEVELS = [2, 4, 8] as const
export type DitherMode = (typeof DITHER_MODES)[number]
export type DitherLevels = (typeof DITHER_LEVELS)[number]
export const DITHER_BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const
export const DEFAULT_DITHER_CONFIG: DitherConfig = { mode: 'floyd-steinberg', levels: 2 }
export const DITHER_SEMANTICS =
  'Rec709 round; grays 2/4/8; Bayer4 top-left (M+.5)/16-.5*255/(L-1); FS L->R T->B 7/3/5/1/16 two-row; alpha kept; a0 RGB0 no-prop'

export interface DitherConfig {
  mode: DitherMode
  levels: DitherLevels
}

export interface DitherOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface DitherResult {
  data: Uint8ClampedArray
  width: number
  height: number
}

export function normalizeDitherConfig(
  input: unknown,
  base: DitherConfig = DEFAULT_DITHER_CONFIG,
): { config: DitherConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.mode !== undefined) {
    if (patch.mode === 'bayer' || patch.mode === 'floyd-steinberg') config.mode = patch.mode
    else warnings.push({ field: 'mode', reason: 'expected-bayer-or-floyd-steinberg' })
  }
  if (patch.levels !== undefined) {
    const value = Number(patch.levels)
    if (value === 2 || value === 4 || value === 8) config.levels = value as DitherLevels
    else warnings.push({ field: 'levels', reason: 'expected-2-4-8' })
  }
  return { config, warnings }
}

/**
 * Grayscale dithering with unified rounded 2/4/8-level palettes. Bayer uses a
 * fixed 4x4 matrix anchored at top-left; Floyd-Steinberg scans left-to-right,
 * top-to-bottom with 7/16, 3/16, 5/16, 1/16 error diffusion and two bounded
 * Float32 row buffers. Alpha is preserved; alpha=0 outputs [0,0,0,0] and is
 * neither read nor given neighbour error; semi-transparent pixels use their
 * unweighted rounded Rec.709 luma normally.
 */
export async function ditherPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_DITHER_CONFIG,
  options: DitherOptions = {},
): Promise<DitherResult> {
  if (width % 1 || height % 1 || width < 1 || height < 1) throw new E('DITHER-1001', 'invalid')
  const total = width * height
  if (width > MAX_DITHER_EDGE || height > MAX_DITHER_EDGE || total > MAX_DITHER_PIXELS) throw new E('DITHER-1004', 'limit')
  if (data.length < total * 4) throw new E('DITHER-1001', 'invalid')
  const { mode, levels } = normalizeDitherConfig(rawConfig).config
  const palette = Array.from({ length: levels }, (_, i) => Math.round((i * 255) / (levels - 1)))
  const quantize = (value: number): number => palette.reduce((best, candidate) => (Math.abs(value - candidate) < Math.abs(value - best) ? candidate : best))
  const out = new Uint8ClampedArray(total * 4)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const { shouldCancel } = options
  const check = () => {
    if (shouldCancel?.()) throw new E('DITHER-9001', 'cancelled')
  }
  const valueAt = (at: number) => Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])
  check()
  if (mode === 'bayer') {
    const spread = 255 / (levels - 1)
    for (let y = 0; y < height; y += 1) {
      if (y && y % 16 === 0) {
        check()
        await yieldEvery()
      }
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 4
        const alpha = data[at + 3]
        if (alpha === 0) continue
        const offset = (DITHER_BAYER4[(y & 3) * 4 + (x & 3)] - 7.5) / 16
        const value = quantize(valueAt(at) + offset * spread)
        out[at] = out[at + 1] = out[at + 2] = value
        out[at + 3] = alpha
      }
    }
  } else {
    let curr = new Float32Array(width)
    let next = new Float32Array(width)
    for (let y = 0; y < height; y += 1) {
      if (y && y % 16 === 0) {
        check()
        await yieldEvery()
      }
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x
        const at = index * 4
        const alpha = data[at + 3]
        if (alpha === 0) continue
        const adjusted = valueAt(at) + curr[x]
        const value = quantize(adjusted)
        const error = adjusted - value
        out[at] = out[at + 1] = out[at + 2] = value
        out[at + 3] = alpha
        if (x + 1 < width && data[at + 7] > 0) curr[x + 1] += (error * 7) / 16
        if (y + 1 < height) {
          const below = (index + width) * 4
          if (x > 0 && data[below - 1] > 0) next[x - 1] += (error * 3) / 16
          if (data[below + 3] > 0) next[x] += (error * 5) / 16
          if (x + 1 < width && data[below + 7] > 0) next[x + 1] += error / 16
        }
      }
      const swap = curr
      curr = next
      next = swap
      next.fill(0)
    }
  }
  check()
  return { data: out, width, height }
}
