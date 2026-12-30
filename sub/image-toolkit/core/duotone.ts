import { hexToRgb, normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export interface DuotoneConfig {
  shadow: string
  highlight: string
}

export const DEFAULT_DUOTONE_CONFIG: DuotoneConfig = { shadow: '#1b1b3a', highlight: '#ffd166' }

export function normalizeDuotoneConfig(
  input: unknown,
  base: DuotoneConfig = DEFAULT_DUOTONE_CONFIG,
): { config: DuotoneConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const field of ['shadow', 'highlight'] as const) {
    if (patch[field] === undefined) continue
    const color = normalizeHexColor(patch[field])
    if (color) config[field] = color
    else warnings.push({ field, reason: 'expected-hex-color' })
  }
  return { config, warnings }
}

function linear(value: number): number {
  const v = Math.max(0, Math.min(255, value)) / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

function encode(value: number): number {
  const v = Math.max(0, Math.min(1, value))
  return Math.max(0, Math.min(255, Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255)))
}

function rgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const lr = linear(r)
  const lg = linear(g)
  const lb = linear(b)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    encode(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    encode(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    encode(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

export interface DuotoneResult {
  data: Uint8ClampedArray
  width: number
  height: number
  shadow: string
  highlight: string
  alphaPreserved: boolean
  totalPixels: number
}

/** Maps Rec.709 luma through an Oklab gradient from shadow to highlight and preserves alpha. */
export function duotonePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: DuotoneConfig,
): DuotoneResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for duotone')
  }
  const { config } = normalizeDuotoneConfig(rawConfig)
  const shadowRgb = hexToRgb(config.shadow)
  const highlightRgb = hexToRgb(config.highlight)
  const shadowLab = rgbToOklab(shadowRgb[0], shadowRgb[1], shadowRgb[2])
  const highlightLab = rgbToOklab(highlightRgb[0], highlightRgb[1], highlightRgb[2])
  const lut = new Uint8Array(256 * 3)
  for (let index = 0; index < 256; index += 1) {
    let rgb: [number, number, number]
    if (index === 0) rgb = [shadowRgb[0], shadowRgb[1], shadowRgb[2]]
    else if (index === 255) rgb = [highlightRgb[0], highlightRgb[1], highlightRgb[2]]
    else {
      const t = index / 255
      rgb = oklabToRgb(
        shadowLab[0] + (highlightLab[0] - shadowLab[0]) * t,
        shadowLab[1] + (highlightLab[1] - shadowLab[1]) * t,
        shadowLab[2] + (highlightLab[2] - shadowLab[2]) * t,
      )
    }
    lut[index * 3] = rgb[0]
    lut[index * 3 + 1] = rgb[1]
    lut[index * 3 + 2] = rgb[2]
  }
  const output = new Uint8ClampedArray(total * 4)
  for (let at = 0; at < total * 4; at += 4) {
    const luma = Math.max(0, Math.min(255, Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])))
    output[at] = lut[luma * 3]
    output[at + 1] = lut[luma * 3 + 1]
    output[at + 2] = lut[luma * 3 + 2]
    output[at + 3] = data[at + 3]
  }
  return {
    data: output,
    width,
    height,
    shadow: config.shadow,
    highlight: config.highlight,
    alphaPreserved: true,
    totalPixels: total,
  }
}
