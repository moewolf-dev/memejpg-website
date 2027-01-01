import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'
import { encodeIndexedPng, type PngPaletteEntry } from './png-encode'

export type PaletteTransparency = 'keep' | 'binary' | 'flatten'
export const MIN_PALETTE_COLORS = 2
export const MAX_PALETTE_COLORS = 256
export const DEFAULT_PALETTE_QUANTIZE_CONFIG: PaletteQuantizeConfig = { colors: 64, transparency: 'keep' }
export const MAX_PALETTE_EDGE = 4096
export const MAX_PALETTE_PIXELS = 4_000_000
export const MAX_PALETTE_OPERATIONS = 128_000_000
export const MAX_PALETTE_OUTPUT_BYTES = 64 * 1024 * 1024
export const PALETTE_QUANTIZE_SEMANTICS =
  'real indexed-color PNG (IHDR colorType=3, bitDepth=8, 8-bit palette indices) with PLTE and optional tRNS; deterministic independent 4-bit RGBA median-cut palette <= requested colors, nearest palette index without dithering; transparency strategies: keep=RGBA palette with tRNS alpha per entry and alpha=0 normalized to transparent black, binary=alpha<128 maps to reserved transparent palette index 0 with tRNS=0 while alpha>=128 keeps straight RGB opaque, flatten=straight RGBA composited over white and opaque palette; no metadata/text chunks; lossy quantization report includes mean/max absolute error and paletteEntries; not color levels posterization or palette CSS extraction'

export interface PaletteQuantizeConfig {
  colors: number
  transparency: PaletteTransparency
}

export interface PaletteQuantizeOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface PaletteQuantizeReport {
  width: number
  height: number
  colorsRequested: number
  paletteEntries: number
  transparency: PaletteTransparency
  hasTrns: boolean
  transparentPixels: number
  opaquePixels: number
  partialAlphaPixels: number
  meanAbsError: number
  maxAbsError: number
  outputBytes: number
  operations: number
  lossy: boolean
  semantics: string
}

export interface PaletteQuantizeResult extends PaletteQuantizeReport {
  bytes: Uint8Array
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isColors(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_PALETTE_COLORS && value <= MAX_PALETTE_COLORS
}

function isTransparency(value: unknown): value is PaletteTransparency {
  return value === 'keep' || value === 'binary' || value === 'flatten'
}

export function normalizePaletteQuantizeConfig(
  input: unknown,
  base: PaletteQuantizeConfig = DEFAULT_PALETTE_QUANTIZE_CONFIG,
): { config: PaletteQuantizeConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.colors !== undefined) {
    const value = toNumber(patch.colors)
    if (isColors(value)) config.colors = value
    else warnings.push({ field: 'colors', reason: `expected-integer-${MIN_PALETTE_COLORS}-${MAX_PALETTE_COLORS}` })
  }
  if (patch.transparency !== undefined) {
    if (isTransparency(patch.transparency)) config.transparency = patch.transparency
    else warnings.push({ field: 'transparency', reason: 'expected-keep-binary-or-flatten' })
  }
  return { config, warnings }
}

export function parsePaletteQuantizeConfig(input: unknown): PaletteQuantizeConfig {
  if (input == null) return { ...DEFAULT_PALETTE_QUANTIZE_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('QUANT-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: PaletteQuantizeConfig = { ...DEFAULT_PALETTE_QUANTIZE_CONFIG }
  if (patch.colors !== undefined) {
    const value = toNumber(patch.colors)
    if (!isColors(value)) throw new E('QUANT-1001', `colors must be an integer ${MIN_PALETTE_COLORS}..${MAX_PALETTE_COLORS}`)
    config.colors = value
  }
  if (patch.transparency !== undefined) {
    if (!isTransparency(patch.transparency)) throw new E('QUANT-1001', 'transparency must be keep, binary or flatten')
    config.transparency = patch.transparency
  }
  return config
}

function targetPixel(data: Uint8Array | Uint8ClampedArray, at: number, transparency: PaletteTransparency): [number, number, number, number] {
  const r = data[at]
  const g = data[at + 1]
  const b = data[at + 2]
  const a = data[at + 3]
  if (transparency === 'flatten') {
    const inverse = 255 - a
    return [
      Math.round((r * a + 255 * inverse) / 255),
      Math.round((g * a + 255 * inverse) / 255),
      Math.round((b * a + 255 * inverse) / 255),
      255,
    ]
  }
  if (transparency === 'binary') {
    if (a < 128) return [0, 0, 0, 0]
    return [r, g, b, 255]
  }
  if (a === 0) return [0, 0, 0, 0]
  return [r, g, b, a]
}

/** Quantize RGBA pixels to an indexed-color PNG (color type 3) using independent median cut. */
export function quantizePngPixels(
  data: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  rawConfig: unknown,
  options: PaletteQuantizeOptions = {},
): PaletteQuantizeResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('QUANT-1001', 'invalid dimensions')
  if (width > MAX_PALETTE_EDGE || height > MAX_PALETTE_EDGE || width * height > MAX_PALETTE_PIXELS) throw new E('QUANT-1004', 'pixel limit exceeded')
  if (data.length < width * height * 4) throw new E('QUANT-1001', 'invalid pixel buffer')
  const config = parsePaletteQuantizeConfig(rawConfig)
  const totalPixels = width * height
  if (options.shouldCancel?.()) throw new E('QUANT-9001', 'cancelled')
  let transparentPixels = 0
  let partialAlphaPixels = 0
  let opaquePixels = 0
  let binaryTransparentPixels = 0
  for (let i = 0; i < totalPixels; i += 1) {
    const alpha = data[i * 4 + 3]
    if (alpha === 0) transparentPixels += 1
    else if (alpha === 255) opaquePixels += 1
    else partialAlphaPixels += 1
    if (alpha < 128) binaryTransparentPixels += 1
  }
  const reportedTransparentPixels = config.transparency === 'flatten' ? 0 : config.transparency === 'binary' ? binaryTransparentPixels : transparentPixels
  const reportedOpaquePixels = config.transparency === 'flatten' ? totalPixels : config.transparency === 'binary' ? totalPixels - binaryTransparentPixels : opaquePixels
  let quantized: { palette: Array<{ r: number; g: number; b: number; a: number }>; indices: Uint8Array; transparentPixels: number; operations: number }
  if (config.transparency === 'flatten') {
    quantized = quantizeRgbaPixels(data, totalPixels, config.colors, { flattenWhite: true })
  } else if (config.transparency === 'binary') {
    const hasTransparent = transparentPixels + partialAlphaPixels > 0 && (() => {
      for (let i = 0; i < totalPixels; i += 1) if (data[i * 4 + 3] < 128) return true
      return false
    })()
    quantized = quantizeRgbaPixels(data, totalPixels, config.colors, {
      reserveTransparent: hasTransparent,
      binaryThreshold: 128,
    })
  } else {
    quantized = quantizeRgbaPixels(data, totalPixels, config.colors, { useAlpha: true })
  }
  if (quantized.operations > MAX_PALETTE_OPERATIONS) throw new E('QUANT-1004', 'operation limit exceeded')
  if (options.shouldCancel?.()) throw new E('QUANT-9001', 'cancelled')
  if (quantized.palette.length > config.colors) throw new E('QUANT-1001', 'palette exceeded requested color count')
  const palette: PngPaletteEntry[] = quantized.palette.map((entry) => ({
    r: entry.r, g: entry.g, b: entry.b, a: config.transparency === 'flatten' ? 255 : entry.a,
  }))
  const bytes = encodeIndexedPng(width, height, quantized.indices, palette)
  if (bytes.length > MAX_PALETTE_OUTPUT_BYTES) throw new E('QUANT-1004', 'output byte limit exceeded')
  let sumError = 0
  let maxError = 0
  const used = new Set<number>()
  for (let i = 0; i < totalPixels; i += 1) {
    if (options.shouldCancel?.() && i > 0 && i % 65536 === 0) throw new E('QUANT-9001', 'cancelled')
    const at = i * 4
    const index = quantized.indices[i]
    used.add(index)
    const entry = palette[index]
    const target = targetPixel(data, at, config.transparency)
    const alpha = entry.a === undefined ? 255 : entry.a
    const error = Math.abs(target[0] - entry.r) + Math.abs(target[1] - entry.g) + Math.abs(target[2] - entry.b) + Math.abs(target[3] - alpha)
    sumError += error
    if (error > maxError) maxError = error
  }
  const hasTrns = palette.some((entry) => (entry.a === undefined ? 255 : entry.a) < 255)
  const meanAbsError = Math.round((sumError / (totalPixels * 4)) * 1000) / 1000
  return {
    bytes,
    width,
    height,
    colorsRequested: config.colors,
    paletteEntries: palette.length,
    transparency: config.transparency,
    hasTrns,
    transparentPixels: reportedTransparentPixels,
    opaquePixels: reportedOpaquePixels,
    partialAlphaPixels,
    meanAbsError,
    maxAbsError: maxError,
    outputBytes: bytes.length,
    operations: quantized.operations,
    lossy: true,
    semantics: PALETTE_QUANTIZE_SEMANTICS,
  }
}

import { quantizeRgbaPixels } from './quantize'
