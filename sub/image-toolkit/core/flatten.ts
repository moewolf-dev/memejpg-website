import { hexToRgb, normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export type FlattenFormat = 'png' | 'jpeg'

export interface FlattenConfig {
  background: string
  format: FlattenFormat
}

export const DEFAULT_FLATTEN_CONFIG: FlattenConfig = { background: '#ffffff', format: 'png' }

export function normalizeFlattenConfig(
  input: unknown,
  base: FlattenConfig = DEFAULT_FLATTEN_CONFIG,
): { config: FlattenConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.background !== undefined) {
    const color = normalizeHexColor(patch.background)
    if (color) config.background = color
    else warnings.push({ field: 'background', reason: 'expected-hex-color' })
  }
  if (patch.format !== undefined) {
    if (patch.format === 'png' || patch.format === 'jpeg') config.format = patch.format
    else warnings.push({ field: 'format', reason: 'expected-png-or-jpeg' })
  }
  return { config, warnings }
}

export interface FlattenResult {
  data: Uint8ClampedArray
  blendedPixels: number
  transparentPixels: number
  opaquePixels: number
  totalPixels: number
}

/** Source-over composite onto an opaque solid colour; output alpha is always 255. */
export function flattenPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  background: string,
): FlattenResult {
  const totalPixels = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < totalPixels * 4) {
    throw new Error('invalid pixel buffer for flatten')
  }
  const bg = hexToRgb(normalizeHexColor(background) ?? '#ffffff')
  const output = new Uint8ClampedArray(totalPixels * 4)
  let blendedPixels = 0
  let transparentPixels = 0
  let opaquePixels = 0
  for (let index = 0; index < totalPixels; index += 1) {
    const at = index * 4
    const alpha = data[at + 3]
    if (alpha === 255) {
      output[at] = data[at]
      output[at + 1] = data[at + 1]
      output[at + 2] = data[at + 2]
      opaquePixels += 1
    } else if (alpha === 0) {
      output[at] = bg[0]
      output[at + 1] = bg[1]
      output[at + 2] = bg[2]
      transparentPixels += 1
    } else {
      output[at] = Math.round((data[at] * alpha + bg[0] * (255 - alpha)) / 255)
      output[at + 1] = Math.round((data[at + 1] * alpha + bg[1] * (255 - alpha)) / 255)
      output[at + 2] = Math.round((data[at + 2] * alpha + bg[2] * (255 - alpha)) / 255)
      blendedPixels += 1
    }
    output[at + 3] = 255
  }
  return { data: output, blendedPixels, transparentPixels, opaquePixels, totalPixels }
}
