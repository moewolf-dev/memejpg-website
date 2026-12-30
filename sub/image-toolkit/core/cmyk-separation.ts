import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_CMYK_PIXELS = 4_000_000
export const MAX_CMYK_EDGE = 4096
export const MAX_CMYK_OPERATIONS = 16_000_000
export const CMYK_CHANNEL_KEYS = ['c', 'm', 'y', 'k'] as const
export type CmykChannelKey = (typeof CMYK_CHANNEL_KEYS)[number]
export const CMYK_INK_SCALE = 'mathematical ink amount 0=no ink, 255=full ink'
export const CMYK_PNG_SCALE = 'PNG grayscale = 255 - ink (0=black/full ink, 255=white/no ink); alpha=0 clears RGBA to (0,0,0,0)'
export const CMYK_SEMANTICS =
  'simple sRGB math (no ICC/GCR): r,g,b normalized 0..1; k=min(1-r,1-g,1-b); c/m/y=(1-channel-k)/(1-k) or 0 when k=1; ink amount=round(0..1*255) where 0=no ink and 255=full ink; PNG grayscale=255-ink so 0=black/full ink and 255=white/no ink; alpha=0 clears RGBA to (0,0,0,0); partial alpha kept with unassociated RGB'
export const CMYK_CONFIG: Record<string, never> = {}

export interface CmykConfig {
  [key: string]: never
}

export interface CmykOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface CmykInk {
  c: number
  m: number
  y: number
  k: number
}

export interface CmykChannelSummary {
  key: CmykChannelKey
  name: string
  width: number
  height: number
  bytes: number
}

export interface CmykReport {
  width: number
  height: number
  totalPixels: number
  transparentPixels: number
  partialAlphaPixels: number
  operations: number
  channels: CmykChannelSummary[]
  inkScale: string
  pngScale: string
  semantics: string
}

export interface CmykSeparationResult {
  c: Uint8ClampedArray
  m: Uint8ClampedArray
  y: Uint8ClampedArray
  k: Uint8ClampedArray
  width: number
  height: number
  totalPixels: number
  transparentPixels: number
  partialAlphaPixels: number
  operations: number
  inkScale: string
  pngScale: string
  semantics: string
}

export function normalizeCmykConfig(
  input: unknown,
  base: Record<string, never> = CMYK_CONFIG,
): { config: Record<string, never>; warnings: W[] } {
  const warnings: W[] = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: { ...base }, warnings }
}

/**
 * Independent implementation of the colour-convert rgb.cmyk semantics:
 *   r,g,b /= 255; k = min(1-r, 1-g, 1-b);
 *   c = (1-r-k)/(1-k) || 0, same for m/y.
 * The 0..1 ink fraction is mapped to an 8-bit ink amount (0 = no ink, 255 =
 * full ink). PNG output stores the display grayscale 255 - ink, so no ink is
 * white (255) and full ink is black (0). Pure black has k=1 so c=m=y=0 without
 * dividing by zero. Alpha=0 is an explicit exception: RGBA becomes all zero.
 */
export function rgbToCmykInk(r: number, g: number, b: number): CmykInk {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const k = Math.min(1 - rn, 1 - gn, 1 - bn)
  let c = 0
  let m = 0
  let y = 0
  if (k < 1) {
    c = (1 - rn - k) / (1 - k)
    m = (1 - gn - k) / (1 - k)
    y = (1 - bn - k) / (1 - k)
  }
  return {
    c: Math.round(c * 255),
    m: Math.round(m * 255),
    y: Math.round(y * 255),
    k: Math.round(k * 255),
  }
}

export async function cmykSeparatePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options: CmykOptions = {},
): Promise<CmykSeparationResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('CMYK-1001', 'invalid')
  const totalPixels = width * height
  if (width > MAX_CMYK_EDGE || height > MAX_CMYK_EDGE || totalPixels > MAX_CMYK_PIXELS) throw new E('CMYK-1004', 'limit')
  const operations = totalPixels * 4
  if (operations > MAX_CMYK_OPERATIONS || !Number.isFinite(operations)) throw new E('CMYK-1004', 'limit')
  if (data.length < totalPixels * 4) throw new E('CMYK-1001', 'invalid')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('CMYK-9001', 'cancelled')
  }
  const tick = async (row: number) => {
    if (row && row % 16 === 0) {
      check()
      await yieldEvery()
    }
    check()
  }
  const c = new Uint8ClampedArray(totalPixels * 4)
  const m = new Uint8ClampedArray(totalPixels * 4)
  const y = new Uint8ClampedArray(totalPixels * 4)
  const k = new Uint8ClampedArray(totalPixels * 4)
  let transparentPixels = 0
  let partialAlphaPixels = 0
  await tick(0)
  for (let row = 0; row < height; row += 1) {
    await tick(row)
    for (let x = 0; x < width; x += 1) {
      const at = (row * width + x) * 4
      const alpha = data[at + 3]
      if (alpha === 0) {
        transparentPixels += 1
        continue
      }
      if (alpha < 255) partialAlphaPixels += 1
      const ink = rgbToCmykInk(data[at], data[at + 1], data[at + 2])
      const cValue = 255 - ink.c
      const mValue = 255 - ink.m
      const yValue = 255 - ink.y
      const kValue = 255 - ink.k
      c[at] = cValue
      c[at + 1] = cValue
      c[at + 2] = cValue
      c[at + 3] = alpha
      m[at] = mValue
      m[at + 1] = mValue
      m[at + 2] = mValue
      m[at + 3] = alpha
      y[at] = yValue
      y[at + 1] = yValue
      y[at + 2] = yValue
      y[at + 3] = alpha
      k[at] = kValue
      k[at + 1] = kValue
      k[at + 2] = kValue
      k[at + 3] = alpha
    }
  }
  check()
  return {
    c,
    m,
    y,
    k,
    width,
    height,
    totalPixels,
    transparentPixels,
    partialAlphaPixels,
    operations,
    inkScale: CMYK_INK_SCALE,
    pngScale: CMYK_PNG_SCALE,
    semantics: CMYK_SEMANTICS,
  }
}
