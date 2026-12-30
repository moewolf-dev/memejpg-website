import { hexToRgb, normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export interface ColorCorrectConfig {
  reference: string
}

export const DEFAULT_COLOR_CORRECT_CONFIG: ColorCorrectConfig = { reference: '#808080' }

export function normalizeColorCorrectConfig(
  input: unknown,
  base: ColorCorrectConfig = DEFAULT_COLOR_CORRECT_CONFIG,
): { config: ColorCorrectConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.reference !== undefined) {
    const color = normalizeHexColor(patch.reference)
    if (color) config.reference = color
    else warnings.push({ field: 'reference', reason: 'expected-hex-color' })
  }
  return { config, warnings }
}

export interface ReferenceCorrection {
  target: number
  offsets: [number, number, number]
}

/** Converts the measured reference to its Rec.709 luma gray via additive RGB offsets. */
export function referenceCorrection(reference: string): ReferenceCorrection {
  const [r, g, b] = hexToRgb(reference)
  const target = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
  return { target, offsets: [target - r, target - g, target - b] }
}

export function rgbToHex(r: number, g: number, b: number): string {
  const part = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`
}

export function sampleReferenceHex(data: Uint8ClampedArray | Uint8Array, width: number, height: number, x: number, y: number): string {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || x < 0 || y < 0 || x >= width || y >= height || data.length < width * height * 4) {
    throw new Error('invalid pixel buffer or sample coordinates')
  }
  const at = (y * width + x) * 4
  return rgbToHex(data[at], data[at + 1], data[at + 2])
}

export interface ColorCorrectResult {
  data: Uint8ClampedArray
  width: number
  height: number
  reference: string
  target: number
  offsets: [number, number, number]
  alphaPreserved: boolean
  totalPixels: number
}

/** Applies integer reference offsets to RGB and leaves every alpha value unchanged. */
export function colorCorrectPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: ColorCorrectConfig,
): ColorCorrectResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for colour correction')
  }
  const { config } = normalizeColorCorrectConfig(rawConfig)
  const { target, offsets } = referenceCorrection(config.reference)
  const output = new Uint8ClampedArray(total * 4)
  for (let at = 0; at < total * 4; at += 4) {
    output[at] = Math.max(0, Math.min(255, data[at] + offsets[0]))
    output[at + 1] = Math.max(0, Math.min(255, data[at + 1] + offsets[1]))
    output[at + 2] = Math.max(0, Math.min(255, data[at + 2] + offsets[2]))
    output[at + 3] = data[at + 3]
  }
  return {
    data: output,
    width,
    height,
    reference: config.reference,
    target,
    offsets,
    alphaPreserved: true,
    totalPixels: total,
  }
}
