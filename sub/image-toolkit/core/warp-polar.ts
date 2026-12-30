import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MIN_POLAR_OUTPUT_EDGE = 1
export const MAX_POLAR_OUTPUT_EDGE = 2048
export const MAX_POLAR_OUTPUT_PIXELS = 1_000_000
export const MAX_POLAR_OPERATIONS = 1_000_000
export const DEFAULT_WARP_POLAR_CONFIG: WarpPolarConfig = { centerX: 50, centerY: 50, outWidth: 256, outHeight: 128 }
export const WARP_POLAR_SEMANTICS =
  'Cartesian->linear polar: output x=radius 0..maxRadius, y=angle 0..2pi; 0 at +X, clockwise toward +Y (down); center=(centerX/100*(W-1), centerY/100*(H-1)); maxRadius=(min(W,H)-1)/2; nearest-neighbor; out-of-bounds and alpha=0 => transparent (0,0,0,0), hidden RGB cleared'

export interface WarpPolarConfig {
  centerX: number
  centerY: number
  outWidth: number
  outHeight: number
}

export interface WarpPolarOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface WarpPolarResult {
  data: Uint8ClampedArray
  width: number
  height: number
  outWidth: number
  outHeight: number
  centerX: number
  centerY: number
  centerXPixel: number
  centerYPixel: number
  maxRadius: number
  operations: number
  angleStart: string
  angleDirection: string
  interpolation: string
  boundary: string
}

export function normalizeWarpPolarConfig(
  input: unknown,
  base: WarpPolarConfig = DEFAULT_WARP_POLAR_CONFIG,
): { config: WarpPolarConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const key of ['centerX', 'centerY'] as const) {
    if (patch[key] === undefined) continue
    const value = Number(patch[key])
    if (!Number.isFinite(value) || value < 0 || value > 100) warnings.push({ field: key, reason: 'expected-0-100' })
    else config[key] = value
  }
  for (const key of ['outWidth', 'outHeight'] as const) {
    if (patch[key] === undefined) continue
    const value = Number(patch[key])
    if (!Number.isInteger(value) || value < MIN_POLAR_OUTPUT_EDGE || value > MAX_POLAR_OUTPUT_EDGE) {
      warnings.push({ field: key, reason: `expected-integer-${MIN_POLAR_OUTPUT_EDGE}-${MAX_POLAR_OUTPUT_EDGE}` })
    } else config[key] = value
  }
  if (config.outWidth * config.outHeight > MAX_POLAR_OUTPUT_PIXELS) {
    warnings.push({ field: 'size', reason: `max-output-pixels-${MAX_POLAR_OUTPUT_PIXELS}` })
  }
  return { config, warnings }
}

/**
 * Cartesian -> linear polar resampling. The source image is never modified.
 * Destination (x, y) samples the source at:
 *   radius = x / (outWidth - 1) * maxRadius        (x axis = radius, left -> right)
 *   theta  = y / outHeight * 2*pi                 (y axis = angle, top -> bottom)
 *   sx = cx + radius * cos(theta), sy = cy + radius * sin(theta)
 * Angle 0 starts at +X (right) and grows clockwise toward +Y (screen down), so
 * the y-axis rows are right, down, left, up. Sampling is nearest-neighbor at
 * integer pixel centers; out-of-bounds samples and sampled alpha=0 pixels are
 * transparent (0,0,0,0), which also clears any hidden RGB.
 */
export async function warpPolarPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_WARP_POLAR_CONFIG,
  options: WarpPolarOptions = {},
): Promise<WarpPolarResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('POLAR-1001', 'invalid')
  const sourcePixels = width * height
  if (!Number.isFinite(sourcePixels) || sourcePixels < 1 || data.length < sourcePixels * 4) throw new E('POLAR-1001', 'invalid')
  const { config } = normalizeWarpPolarConfig(rawConfig)
  const { centerX, centerY, outWidth, outHeight } = config
  if (
    outWidth < MIN_POLAR_OUTPUT_EDGE ||
    outWidth > MAX_POLAR_OUTPUT_EDGE ||
    outHeight < MIN_POLAR_OUTPUT_EDGE ||
    outHeight > MAX_POLAR_OUTPUT_EDGE
  ) {
    throw new E('POLAR-1004', 'limit')
  }
  const operations = outWidth * outHeight
  if (operations > MAX_POLAR_OUTPUT_PIXELS || operations > MAX_POLAR_OPERATIONS || !Number.isFinite(operations)) {
    throw new E('POLAR-1004', 'limit')
  }
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('POLAR-9001', 'cancelled')
  }
  const tick = async (index: number, step: number) => {
    if (index && index % step === 0) {
      check()
      await yieldEvery()
    }
    check()
  }
  const centerXPixel = (centerX / 100) * (width - 1)
  const centerYPixel = (centerY / 100) * (height - 1)
  const maxRadius = Math.min(width - 1, height - 1) / 2
  const out = new Uint8ClampedArray(operations * 4)
  const twoPi = Math.PI * 2
  await tick(0, 8)
  for (let y = 0; y < outHeight; y += 1) {
    await tick(y, 16)
    const theta = (y / outHeight) * twoPi
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    for (let x = 0; x < outWidth; x += 1) {
      const radius = outWidth === 1 ? 0 : (x / (outWidth - 1)) * maxRadius
      const sx = centerXPixel + radius * cos
      const sy = centerYPixel + radius * sin
      const ix = Math.round(sx)
      const iy = Math.round(sy)
      if (ix < 0 || ix >= width || iy < 0 || iy >= height) continue
      const sourceAt = (iy * width + ix) * 4
      const alpha = data[sourceAt + 3]
      if (alpha === 0) continue
      const outAt = (y * outWidth + x) * 4
      out[outAt] = data[sourceAt]
      out[outAt + 1] = data[sourceAt + 1]
      out[outAt + 2] = data[sourceAt + 2]
      out[outAt + 3] = alpha
    }
  }
  check()
  return {
    data: out,
    width: outWidth,
    height: outHeight,
    outWidth,
    outHeight,
    centerX,
    centerY,
    centerXPixel,
    centerYPixel,
    maxRadius,
    operations,
    angleStart: '0 at +X (right)',
    angleDirection: 'clockwise toward +Y (screen down)',
    interpolation: 'nearest-neighbor',
    boundary: 'transparent (0,0,0,0); alpha=0 clears hidden RGB',
  }
}
