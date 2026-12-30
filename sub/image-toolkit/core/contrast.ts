import { hexToRgb, normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export type ContrastTarget = 'text' | 'background'

export interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

export interface ContrastConfig {
  backdrop: string
  text: string
  background: string
  active: ContrastTarget
}

export const DEFAULT_CONTRAST_CONFIG: ContrastConfig = {
  backdrop: '#ffffff',
  text: '#000000',
  background: '#ffffff',
  active: 'text',
}

export const CONTRAST_THRESHOLDS = { normalAA: 4.5, normalAAA: 7, largeAA: 3, largeAAA: 4.5 } as const

export function normalizeContrastConfig(
  input: unknown,
  base: ContrastConfig = DEFAULT_CONTRAST_CONFIG,
): { config: ContrastConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const field of ['backdrop', 'text', 'background'] as const) {
    if (patch[field] === undefined) continue
    const color = normalizeHexColor(patch[field])
    if (color) config[field] = color
    else warnings.push({ field, reason: 'expected-hex-color' })
  }
  if (patch.active !== undefined) {
    if (patch.active === 'text' || patch.active === 'background') config.active = patch.active
    else warnings.push({ field: 'active', reason: 'expected-text-or-background' })
  }
  return { config, warnings }
}

export function hexToRgba(hex: string): Rgba | null {
  const normalized = normalizeHexColor(hex)
  if (!normalized) return null
  const [r, g, b] = hexToRgb(normalized)
  return { r, g, b, a: 255 }
}

export function samplePixel(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  x: number,
  y: number,
): Rgba {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    data.length < width * height * 4 ||
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    y < 0 ||
    x >= width ||
    y >= height
  ) {
    throw new Error('invalid pixel sample')
  }
  const at = (y * width + x) * 4
  return { r: data[at], g: data[at + 1], b: data[at + 2], a: data[at + 3] }
}

export function compositeOver(pixel: Rgba, backdrop: string): [number, number, number] {
  const bg = hexToRgb(normalizeHexColor(backdrop) ?? '#ffffff')
  if (pixel.a === 255) return [pixel.r, pixel.g, pixel.b]
  if (pixel.a === 0) return bg
  return [
    Math.round((pixel.r * pixel.a + bg[0] * (255 - pixel.a)) / 255),
    Math.round((pixel.g * pixel.a + bg[1] * (255 - pixel.a)) / 255),
    Math.round((pixel.b * pixel.a + bg[2] * (255 - pixel.a)) / 255),
  ]
}

export function srgbToLinear(channel: number): number {
  const c = Math.max(0, Math.min(255, channel)) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(rgb: [number, number, number]): number {
  return 0.2126 * srgbToLinear(rgb[0]) + 0.7152 * srgbToLinear(rgb[1]) + 0.0722 * srgbToLinear(rgb[2])
}

export function contrastRatio(foreground: [number, number, number], background: [number, number, number]): number {
  const a = relativeLuminance(foreground)
  const b = relativeLuminance(background)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

export function formatHex(rgb: [number, number, number]): string {
  return `#${rgb.map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`
}

export interface ContrastReport {
  backdrop: string
  text: { raw: Rgba; hex: string; alpha: number }
  background: { raw: Rgba; hex: string; alpha: number }
  ratio: number
  thresholds: { normalAA: boolean; normalAAA: boolean; largeAA: boolean; largeAAA: boolean }
}

export function contrastReport(text: Rgba, background: Rgba, backdrop: string): ContrastReport {
  const normalizedBackdrop = normalizeHexColor(backdrop) ?? '#ffffff'
  const textRgb = compositeOver(text, normalizedBackdrop)
  const backgroundRgb = compositeOver(background, normalizedBackdrop)
  const ratio = contrastRatio(textRgb, backgroundRgb)
  return {
    backdrop: normalizedBackdrop,
    text: { raw: { ...text }, hex: formatHex(textRgb), alpha: text.a },
    background: { raw: { ...background }, hex: formatHex(backgroundRgb), alpha: background.a },
    ratio,
    thresholds: {
      normalAA: ratio >= CONTRAST_THRESHOLDS.normalAA,
      normalAAA: ratio >= CONTRAST_THRESHOLDS.normalAAA,
      largeAA: ratio >= CONTRAST_THRESHOLDS.largeAA,
      largeAAA: ratio >= CONTRAST_THRESHOLDS.largeAAA,
    },
  }
}
