import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MIN_BLURBG_TARGET = 1
export const MAX_BLURBG_TARGET = 4096
export const MIN_BLURBG_RADIUS = 0
export const MAX_BLURBG_RADIUS = 64
export const MAX_BLURBG_SOURCE_EDGE = 4096
export const MAX_BLURBG_SOURCE_PIXELS = 4_000_000
export const MAX_BLURBG_OUTPUT_PIXELS = 4_000_000
export const MAX_BLURBG_OPERATIONS = 128_000_000
export const DEFAULT_BLUR_BACKGROUND_CONFIG: BlurBackgroundConfig = {
  width: 1080,
  height: 1080,
  blurRadius: 16,
  background: '#ffffff',
}
export const BLUR_BACKGROUND_SEMANTICS =
  'blurred-background canvas composition: source straight RGBA is flattened over explicit opaque #rrggbb background for the background layer (alpha=0 ignored, hidden RGB never read); background layer uses cover scaling max(targetW/sourceW,targetH/sourceH) with centered crop and deterministic bilinear sampling, then separable Gaussian blur with kernel radius blurRadius and sigma=max(0.5,blurRadius/2), normalized exp(-k^2/(2*sigma^2)), replicate/clamp borders; foreground layer keeps the complete sharp source RGBA resized with contain scale min(targetW/sourceW,targetH/sourceH) (rounded dimensions, centered by floor offsets, bilinear premultiplied-alpha sampling and unpremultiplied compositing) so it is never cropped or blurred; foreground is composited over blurred opaque background via straight-alpha source-over and the result is opaque RGBA (alpha=255); transparency is explicit: background layer is flattened over chosen background color while foreground alpha still reveals blurred background; not a plain solid-color/transparent contain pad; limits target edge<=4096, target pixels<=4,000,000, source edge<=4096, source pixels<=4,000,000, operations=targetPixels*(2*(2*radius+1)+16)+sourcePixels*2 <=128,000,000'

export interface BlurBackgroundConfig {
  width: number
  height: number
  blurRadius: number
  background: string
}

export interface BlurBackgroundOptions {
  shouldCancel?: () => boolean
}

export interface BlurBackgroundReport {
  width: number
  height: number
  sourceWidth: number
  sourceHeight: number
  blurRadius: number
  background: string
  foreground: { x: number; y: number; width: number; height: number }
  totalPixels: number
  operations: number
  semantics: string
}

export interface BlurBackgroundResult extends BlurBackgroundReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isTarget(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_BLURBG_TARGET && value <= MAX_BLURBG_TARGET
}

function isRadius(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_BLURBG_RADIUS && value <= MAX_BLURBG_RADIUS
}

function isHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

export function normalizeBlurBackgroundConfig(
  input: unknown,
  base: BlurBackgroundConfig = DEFAULT_BLUR_BACKGROUND_CONFIG,
): { config: BlurBackgroundConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.width !== undefined) {
    const value = toNumber(patch.width)
    if (isTarget(value)) config.width = value
    else warnings.push({ field: 'width', reason: `expected-integer-${MIN_BLURBG_TARGET}-${MAX_BLURBG_TARGET}` })
  }
  if (patch.height !== undefined) {
    const value = toNumber(patch.height)
    if (isTarget(value)) config.height = value
    else warnings.push({ field: 'height', reason: `expected-integer-${MIN_BLURBG_TARGET}-${MAX_BLURBG_TARGET}` })
  }
  if (patch.blurRadius !== undefined) {
    const value = toNumber(patch.blurRadius)
    if (isRadius(value)) config.blurRadius = value
    else warnings.push({ field: 'blurRadius', reason: `expected-integer-${MIN_BLURBG_RADIUS}-${MAX_BLURBG_RADIUS}` })
  }
  if (patch.background !== undefined) {
    if (isHex(patch.background)) config.background = patch.background.toLowerCase()
    else warnings.push({ field: 'background', reason: 'expected-hex-rrggbb' })
  }
  return { config, warnings }
}

export function parseBlurBackgroundConfig(input: unknown): BlurBackgroundConfig {
  if (input == null) return { ...DEFAULT_BLUR_BACKGROUND_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('BLURBG-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: BlurBackgroundConfig = { ...DEFAULT_BLUR_BACKGROUND_CONFIG }
  if (patch.width !== undefined) {
    const value = toNumber(patch.width)
    if (!isTarget(value)) throw new E('BLURBG-1001', `width must be an integer ${MIN_BLURBG_TARGET}..${MAX_BLURBG_TARGET}`)
    config.width = value
  }
  if (patch.height !== undefined) {
    const value = toNumber(patch.height)
    if (!isTarget(value)) throw new E('BLURBG-1001', `height must be an integer ${MIN_BLURBG_TARGET}..${MAX_BLURBG_TARGET}`)
    config.height = value
  }
  if (patch.blurRadius !== undefined) {
    const value = toNumber(patch.blurRadius)
    if (!isRadius(value)) throw new E('BLURBG-1001', `blurRadius must be an integer ${MIN_BLURBG_RADIUS}..${MAX_BLURBG_RADIUS}`)
    config.blurRadius = value
  }
  if (patch.background !== undefined) {
    if (!isHex(patch.background)) throw new E('BLURBG-1001', 'background must be #rrggbb')
    config.background = patch.background.toLowerCase()
  }
  return config
}

function hexRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function clampIndex(value: number, size: number): number {
  return value < 0 ? 0 : value >= size ? size - 1 : value
}

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value)
}

function blurBackgroundRgb(
  rgb: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
  options: BlurBackgroundOptions,
): Uint8ClampedArray {
  if (radius === 0) return rgb
  const sigma = Math.max(0.5, radius / 2)
  const weights = new Float64Array(2 * radius + 1)
  let sum = 0
  for (let k = -radius; k <= radius; k += 1) {
    const weight = Math.exp(-(k * k) / (2 * sigma * sigma))
    weights[k + radius] = weight
    sum += weight
  }
  for (let i = 0; i < weights.length; i += 1) weights[i] /= sum
  const horizontal = new Float32Array(width * height * 3)
  for (let y = 0; y < height; y += 1) {
    if (options.shouldCancel?.() && y > 0 && y % 16 === 0) throw new E('BLURBG-9001', 'cancelled')
    for (let x = 0; x < width; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      for (let k = -radius; k <= radius; k += 1) {
        const weight = weights[k + radius]
        const sx = clampIndex(x + k, width)
        const at = (y * width + sx) * 3
        r += weight * rgb[at]
        g += weight * rgb[at + 1]
        b += weight * rgb[at + 2]
      }
      const outAt = (y * width + x) * 3
      horizontal[outAt] = r
      horizontal[outAt + 1] = g
      horizontal[outAt + 2] = b
    }
  }
  const blurred = new Uint8ClampedArray(width * height * 3)
  for (let y = 0; y < height; y += 1) {
    if (options.shouldCancel?.() && y > 0 && y % 16 === 0) throw new E('BLURBG-9001', 'cancelled')
    for (let x = 0; x < width; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      for (let k = -radius; k <= radius; k += 1) {
        const weight = weights[k + radius]
        const sy = clampIndex(y + k, height)
        const at = (sy * width + x) * 3
        r += weight * horizontal[at]
        g += weight * horizontal[at + 1]
        b += weight * horizontal[at + 2]
      }
      const outAt = (y * width + x) * 3
      blurred[outAt] = clampByte(r)
      blurred[outAt + 1] = clampByte(g)
      blurred[outAt + 2] = clampByte(b)
    }
  }
  return blurred
}

/** Compose a sharp contained foreground over a cover-cropped, blurred background. */
export function blurBackgroundPixels(
  data: Uint8ClampedArray | Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  rawConfig: unknown,
  options: BlurBackgroundOptions = {},
): BlurBackgroundResult {
  if (!Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) throw new E('BLURBG-1001', 'invalid dimensions')
  if (sourceWidth > MAX_BLURBG_SOURCE_EDGE || sourceHeight > MAX_BLURBG_SOURCE_EDGE || sourceWidth * sourceHeight > MAX_BLURBG_SOURCE_PIXELS) throw new E('BLURBG-1004', 'source pixel limit exceeded')
  if (data.length < sourceWidth * sourceHeight * 4) throw new E('BLURBG-1001', 'invalid pixel buffer')
  const config = parseBlurBackgroundConfig(rawConfig)
  if (config.width * config.height > MAX_BLURBG_OUTPUT_PIXELS) throw new E('BLURBG-1004', 'target pixel limit exceeded')
  const kernelLength = 2 * config.blurRadius + 1
  const operations = config.width * config.height * (2 * kernelLength + 16) + sourceWidth * sourceHeight * 2
  if (!Number.isFinite(operations) || operations > MAX_BLURBG_OPERATIONS) throw new E('BLURBG-1004', 'operation limit exceeded')
  if (options.shouldCancel?.()) throw new E('BLURBG-9001', 'cancelled')
  const bg = hexRgb(config.background)
  const sourcePixels = sourceWidth * sourceHeight
  const flat = new Uint8Array(sourcePixels * 3)
  for (let i = 0; i < sourcePixels; i += 1) {
    const at = i * 4
    const alpha = data[at + 3]
    const dest = i * 3
    if (alpha === 0) {
      flat[dest] = bg[0]
      flat[dest + 1] = bg[1]
      flat[dest + 2] = bg[2]
    } else {
      const inverse = 255 - alpha
      flat[dest] = clampByte((data[at] * alpha + bg[0] * inverse) / 255)
      flat[dest + 1] = clampByte((data[at + 1] * alpha + bg[1] * inverse) / 255)
      flat[dest + 2] = clampByte((data[at + 2] * alpha + bg[2] * inverse) / 255)
    }
  }
  const outW = config.width
  const outH = config.height
  const outPixels = outW * outH
  const background = new Uint8ClampedArray(outPixels * 3)
  const coverScale = Math.max(outW / sourceWidth, outH / sourceHeight)
  const cropW = outW / coverScale
  const cropH = outH / coverScale
  const originX = (sourceWidth - cropW) / 2
  const originY = (sourceHeight - cropH) / 2
  for (let y = 0; y < outH; y += 1) {
    if (options.shouldCancel?.() && y > 0 && y % 16 === 0) throw new E('BLURBG-9001', 'cancelled')
    const sy = Math.max(0, Math.min(sourceHeight - 1, originY + (y + 0.5) / coverScale - 0.5))
    const y0 = Math.floor(sy)
    const y1 = Math.min(y0 + 1, sourceHeight - 1)
    const fy = sy - y0
    for (let x = 0; x < outW; x += 1) {
      const sx = Math.max(0, Math.min(sourceWidth - 1, originX + (x + 0.5) / coverScale - 0.5))
      const x0 = Math.floor(sx)
      const x1 = Math.min(x0 + 1, sourceWidth - 1)
      const fx = sx - x0
      const w00 = (1 - fx) * (1 - fy)
      const w10 = fx * (1 - fy)
      const w01 = (1 - fx) * fy
      const w11 = fx * fy
      const a00 = (y0 * sourceWidth + x0) * 3
      const a10 = (y0 * sourceWidth + x1) * 3
      const a01 = (y1 * sourceWidth + x0) * 3
      const a11 = (y1 * sourceWidth + x1) * 3
      const dest = (y * outW + x) * 3
      background[dest] = clampByte(flat[a00] * w00 + flat[a10] * w10 + flat[a01] * w01 + flat[a11] * w11)
      background[dest + 1] = clampByte(flat[a00 + 1] * w00 + flat[a10 + 1] * w10 + flat[a01 + 1] * w01 + flat[a11 + 1] * w11)
      background[dest + 2] = clampByte(flat[a00 + 2] * w00 + flat[a10 + 2] * w10 + flat[a01 + 2] * w01 + flat[a11 + 2] * w11)
    }
  }
  const blurred = blurBackgroundRgb(background, outW, outH, config.blurRadius, options)
  const containScale = Math.min(outW / sourceWidth, outH / sourceHeight)
  const foregroundWidth = Math.max(1, Math.min(outW, Math.round(sourceWidth * containScale)))
  const foregroundHeight = Math.max(1, Math.min(outH, Math.round(sourceHeight * containScale)))
  const foregroundX = Math.floor((outW - foregroundWidth) / 2)
  const foregroundY = Math.floor((outH - foregroundHeight) / 2)
  const output = new Uint8ClampedArray(outPixels * 4)
  const samplePremul = (px: number, py: number): [number, number, number, number] => {
    const at = (py * sourceWidth + px) * 4
    const alpha = data[at + 3]
    if (alpha === 0) return [0, 0, 0, 0]
    return [data[at] * alpha / 255, data[at + 1] * alpha / 255, data[at + 2] * alpha / 255, alpha]
  }
  for (let y = 0; y < outH; y += 1) {
    if (options.shouldCancel?.() && y > 0 && y % 16 === 0) throw new E('BLURBG-9001', 'cancelled')
    for (let x = 0; x < outW; x += 1) {
      const bgAt = (y * outW + x) * 3
      const outAt = (y * outW + x) * 4
      let r = blurred[bgAt]
      let g = blurred[bgAt + 1]
      let b = blurred[bgAt + 2]
      if (x >= foregroundX && x < foregroundX + foregroundWidth && y >= foregroundY && y < foregroundY + foregroundHeight) {
        const sx = Math.max(0, Math.min(sourceWidth - 1, (x - foregroundX + 0.5) / containScale - 0.5))
        const sy = Math.max(0, Math.min(sourceHeight - 1, (y - foregroundY + 0.5) / containScale - 0.5))
        const x0 = Math.floor(sx)
        const y0 = Math.floor(sy)
        const x1 = Math.min(x0 + 1, sourceWidth - 1)
        const y1 = Math.min(y0 + 1, sourceHeight - 1)
        const fx = sx - x0
        const fy = sy - y0
        const w00 = (1 - fx) * (1 - fy)
        const w10 = fx * (1 - fy)
        const w01 = (1 - fx) * fy
        const w11 = fx * fy
        const p00 = samplePremul(x0, y0)
        const p10 = samplePremul(x1, y0)
        const p01 = samplePremul(x0, y1)
        const p11 = samplePremul(x1, y1)
        const pr = p00[0] * w00 + p10[0] * w10 + p01[0] * w01 + p11[0] * w11
        const pg = p00[1] * w00 + p10[1] * w10 + p01[1] * w01 + p11[1] * w11
        const pb = p00[2] * w00 + p10[2] * w10 + p01[2] * w01 + p11[2] * w11
        const pa = p00[3] * w00 + p10[3] * w10 + p01[3] * w01 + p11[3] * w11
        if (pa > 0) {
          const inverse = 1 - pa / 255
          r = clampByte(pr + r * inverse)
          g = clampByte(pg + g * inverse)
          b = clampByte(pb + b * inverse)
        }
      }
      output[outAt] = r
      output[outAt + 1] = g
      output[outAt + 2] = b
      output[outAt + 3] = 255
    }
  }
  if (options.shouldCancel?.()) throw new E('BLURBG-9001', 'cancelled')
  return {
    data: output,
    width: outW,
    height: outH,
    sourceWidth,
    sourceHeight,
    blurRadius: config.blurRadius,
    background: config.background,
    foreground: { x: foregroundX, y: foregroundY, width: foregroundWidth, height: foregroundHeight },
    totalPixels: outPixels,
    operations,
    semantics: BLUR_BACKGROUND_SEMANTICS,
  }
}
