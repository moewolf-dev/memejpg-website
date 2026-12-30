import { normalizeHexColor, hexToRgb } from './color'
import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_SHADOW_SOURCE_EDGE = 4096
export const MAX_SHADOW_SOURCE_PIXELS = 4_000_000
export const MAX_SHADOW_OUTPUT_EDGE = 4096
export const MAX_SHADOW_OUTPUT_PIXELS = 4_000_000
export const MAX_SHADOW_OPERATIONS = 200_000_000
export const MAX_SHADOW_OFFSET = 1024
export const MAX_SHADOW_BLUR_RADIUS = 10
export const DEFAULT_SHADOW_CONFIG: ShadowConfig = {
  color: '#000000',
  opacity: 40,
  offsetX: 8,
  offsetY: 8,
  blurRadius: 4,
}
export const SHADOW_SEMANTICS =
  'shift real alpha by offsetX/offsetY; separable Pascal/binomial blur kernel row 2r (radius 0..10) with zero outside and canvas padded by r; shadowAlpha=round(blurredAlpha*opacity/100); shadow color fills alpha; original composited on top via source-over: den=sa*255+ba*(255-sa), outA=round(den/255), outC=round((Cs*sa*255+Cb*ba*(255-sa))/den); source alpha=0 hidden RGB never used; alpha=0 output is (0,0,0,0)'

export interface ShadowConfig {
  color: string
  opacity: number
  offsetX: number
  offsetY: number
  blurRadius: number
}

export interface ShadowOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface ShadowPadding {
  left: number
  top: number
  right: number
  bottom: number
}

export interface ShadowReport {
  width: number
  height: number
  sourceWidth: number
  sourceHeight: number
  padding: ShadowPadding
  config: ShadowConfig
  kernelRadius: number
  kernelLength: number
  totalPixels: number
  sourcePixels: number
  visibleSourcePixels: number
  shadowPixels: number
  operations: number
  semantics: string
}

export interface ShadowResult extends ShadowReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isOffset(value: number): boolean {
  return Number.isInteger(value) && value >= -MAX_SHADOW_OFFSET && value <= MAX_SHADOW_OFFSET
}

function isBlur(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_SHADOW_BLUR_RADIUS
}

function isOpacity(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 100
}

export function normalizeShadowConfig(
  input: unknown,
  base: ShadowConfig = DEFAULT_SHADOW_CONFIG,
): { config: ShadowConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.color !== undefined) {
    const color = normalizeHexColor(patch.color)
    if (!color) warnings.push({ field: 'color', reason: 'expected-hex-color' })
    else config.color = color
  }
  if (patch.opacity !== undefined) {
    const value = toNumber(patch.opacity)
    if (!isOpacity(value)) warnings.push({ field: 'opacity', reason: 'expected-0-100' })
    else config.opacity = value
  }
  for (const key of ['offsetX', 'offsetY'] as const) {
    if (patch[key] === undefined) continue
    const value = toNumber(patch[key])
    if (!isOffset(value)) warnings.push({ field: key, reason: `expected-integer-minus${MAX_SHADOW_OFFSET}-to-${MAX_SHADOW_OFFSET}` })
    else config[key] = value
  }
  if (patch.blurRadius !== undefined) {
    const value = toNumber(patch.blurRadius)
    if (!isBlur(value)) warnings.push({ field: 'blurRadius', reason: `expected-integer-0-${MAX_SHADOW_BLUR_RADIUS}` })
    else config.blurRadius = value
  }
  return { config, warnings }
}

export function parseShadowConfig(input: unknown): ShadowConfig {
  if (input == null) return { ...DEFAULT_SHADOW_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('SHADOW-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: ShadowConfig = { ...DEFAULT_SHADOW_CONFIG }
  if (patch.color !== undefined) {
    const color = normalizeHexColor(patch.color)
    if (!color) throw new E('SHADOW-1001', 'color must be a #rrggbb hex value')
    config.color = color
  }
  if (patch.opacity !== undefined) {
    const value = toNumber(patch.opacity)
    if (!isOpacity(value)) throw new E('SHADOW-1001', 'opacity must be a finite number 0..100')
    config.opacity = value
  }
  for (const key of ['offsetX', 'offsetY'] as const) {
    if (patch[key] === undefined) continue
    const value = toNumber(patch[key])
    if (!isOffset(value)) throw new E('SHADOW-1001', `${key} must be an integer -${MAX_SHADOW_OFFSET}..${MAX_SHADOW_OFFSET}`)
    config[key] = value
  }
  if (patch.blurRadius !== undefined) {
    const value = toNumber(patch.blurRadius)
    if (!isBlur(value)) throw new E('SHADOW-1001', `blurRadius must be an integer 0..${MAX_SHADOW_BLUR_RADIUS}`)
    config.blurRadius = value
  }
  return config
}

function binomialKernel(radius: number): Float64Array {
  const n = radius * 2
  const kernel = new Float64Array(n + 1)
  let coefficient = 1
  for (let k = 0; k <= n; k += 1) {
    kernel[k] = coefficient
    if (k < n) coefficient = Math.round((coefficient * (n - k)) / (k + 1))
  }
  return kernel
}

export function shadowCanvasBounds(
  width: number,
  height: number,
  config: ShadowConfig,
): { left: number; top: number; right: number; bottom: number; outWidth: number; outHeight: number } {
  const r = config.blurRadius
  const left = Math.min(0, config.offsetX - r)
  const top = Math.min(0, config.offsetY - r)
  const right = Math.max(width - 1, width - 1 + config.offsetX + r)
  const bottom = Math.max(height - 1, height - 1 + config.offsetY + r)
  return { left, top, right, bottom, outWidth: right - left + 1, outHeight: bottom - top + 1 }
}

/**
 * Alpha-derived drop shadow with signed offset, opacity, color and separable
 * Pascal/binomial blur. Canvas padding equals the blur radius plus any signed
 * offset overflow, so the shadow support is never clipped. Original pixels are
 * composited over the shadow with source-over; alpha=0 never reads hidden RGB.
 */
export async function alphaShadowPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_SHADOW_CONFIG,
  options: ShadowOptions = {},
): Promise<ShadowResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('SHADOW-1001', 'invalid')
  const sourcePixels = width * height
  if (
    width > MAX_SHADOW_SOURCE_EDGE || height > MAX_SHADOW_SOURCE_EDGE ||
    sourcePixels > MAX_SHADOW_SOURCE_PIXELS
  ) throw new E('SHADOW-1004', 'limit')
  const config = parseShadowConfig(rawConfig)
  const bounds = shadowCanvasBounds(width, height, config)
  const outWidth = bounds.outWidth
  const outHeight = bounds.outHeight
  const canvasPixels = outWidth * outHeight
  if (
    outWidth < 1 || outHeight < 1 || outWidth > MAX_SHADOW_OUTPUT_EDGE || outHeight > MAX_SHADOW_OUTPUT_EDGE ||
    canvasPixels > MAX_SHADOW_OUTPUT_PIXELS
  ) throw new E('SHADOW-1004', 'output limit')
  const radius = config.blurRadius
  const kernelLength = radius * 2 + 1
  const operations = sourcePixels + canvasPixels * (4 * kernelLength + 8)
  if (operations > MAX_SHADOW_OPERATIONS || !Number.isFinite(operations)) throw new E('SHADOW-1004', 'operation limit')
  if (data.length < sourcePixels * 4) throw new E('SHADOW-1001', 'invalid')

  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('SHADOW-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }

  const srcX = bounds.left === 0 ? 0 : -bounds.left
  const srcY = bounds.top === 0 ? 0 : -bounds.top
  const padding: ShadowPadding = {
    left: srcX,
    top: srcY,
    right: outWidth - width - srcX,
    bottom: outHeight - height - srcY,
  }
  const shifted = new Uint8Array(canvasPixels)
  let visibleSourcePixels = 0
  await yieldPoint()
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    const destY = srcY + y + config.offsetY
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3]
      if (alpha === 0) continue
      visibleSourcePixels += 1
      shifted[destY * outWidth + srcX + x + config.offsetX] = alpha
    }
  }

  const shadowAlpha = new Uint8Array(canvasPixels)
  if (radius === 0) {
    for (let y = 0; y < outHeight; y += 1) {
      if (y > 0 && y % 32 === 0) await yieldPoint()
      const row = y * outWidth
      for (let x = 0; x < outWidth; x += 1) {
        shadowAlpha[row + x] = Math.max(0, Math.min(255, Math.round((shifted[row + x] * config.opacity) / 100)))
      }
    }
  } else {
    const kernel = binomialKernel(radius)
    const denominator = Math.pow(2, radius * 2)
    const hsum = new Float64Array(canvasPixels)
    for (let y = 0; y < outHeight; y += 1) {
      if (y > 0 && y % 32 === 0) await yieldPoint()
      const row = y * outWidth
      for (let x = 0; x < outWidth; x += 1) {
        let sum = 0
        for (let k = 0; k < kernelLength; k += 1) {
          const xx = x + k - radius
          if (xx < 0 || xx >= outWidth) continue
          sum += kernel[k] * shifted[row + xx]
        }
        hsum[row + x] = sum
      }
    }
    for (let y = 0; y < outHeight; y += 1) {
      if (y > 0 && y % 32 === 0) await yieldPoint()
      const row = y * outWidth
      for (let x = 0; x < outWidth; x += 1) {
        let sum = 0
        for (let k = 0; k < kernelLength; k += 1) {
          const yy = y + k - radius
          if (yy < 0 || yy >= outHeight) continue
          sum += kernel[k] * hsum[yy * outWidth + x]
        }
        const blurred = sum / (denominator * denominator)
        shadowAlpha[row + x] = Math.max(0, Math.min(255, Math.round((blurred * config.opacity) / 100)))
      }
    }
  }
  check()

  const [shadowR, shadowG, shadowB] = hexToRgb(config.color)
  const out = new Uint8ClampedArray(canvasPixels * 4)
  let shadowPixels = 0
  for (let y = 0; y < outHeight; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    for (let x = 0; x < outWidth; x += 1) {
      const idx = y * outWidth + x
      const shadowA = shadowAlpha[idx]
      if (shadowA > 0) shadowPixels += 1
      const sx = x - srcX
      const sy = y - srcY
      let sa = 0
      let sr = 0
      let sg = 0
      let sb = 0
      if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
        const at = (sy * width + sx) * 4
        sa = data[at + 3]
        if (sa > 0) {
          sr = data[at]
          sg = data[at + 1]
          sb = data[at + 2]
        }
      }
      const den = sa * 255 + shadowA * (255 - sa)
      if (den === 0) continue
      const inv = 255 - sa
      const outAt = idx * 4
      out[outAt] = Math.max(0, Math.min(255, Math.round((sr * sa * 255 + shadowR * shadowA * inv) / den)))
      out[outAt + 1] = Math.max(0, Math.min(255, Math.round((sg * sa * 255 + shadowG * shadowA * inv) / den)))
      out[outAt + 2] = Math.max(0, Math.min(255, Math.round((sb * sa * 255 + shadowB * shadowA * inv) / den)))
      out[outAt + 3] = Math.max(0, Math.min(255, Math.round(den / 255)))
    }
  }
  check()
  return {
    data: out,
    width: outWidth,
    height: outHeight,
    sourceWidth: width,
    sourceHeight: height,
    padding,
    config,
    kernelRadius: radius,
    kernelLength,
    totalPixels: canvasPixels,
    sourcePixels,
    visibleSourcePixels,
    shadowPixels,
    operations,
    semantics: SHADOW_SEMANTICS,
  }
}
