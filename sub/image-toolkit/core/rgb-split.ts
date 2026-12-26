import type { ConfigWarning } from './exif'

export type RgbChannelKey = 'red' | 'green' | 'blue'
export type RgbSplitConfig = Record<string, never>
export const DEFAULT_RGB_SPLIT_CONFIG: RgbSplitConfig = {}
export const RGB_CHANNEL_KEYS: RgbChannelKey[] = ['red', 'green', 'blue']

export function normalizeRgbSplitConfig(
  input: unknown,
  base: RgbSplitConfig = DEFAULT_RGB_SPLIT_CONFIG,
): { config: RgbSplitConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: { ...base }, warnings }
}

export interface RgbSplitResult {
  red: Uint8ClampedArray
  green: Uint8ClampedArray
  blue: Uint8ClampedArray
  transparentPixels: number
  partialAlphaPixels: number
  totalPixels: number
}

/**
 * Splits each pixel into three independent grayscale RGBA buffers: RGB = [channel, channel, channel],
 * alpha copied from the source unchanged (transparent stays transparent, partial alpha preserved).
 */
export function splitRgbChannels(data: Uint8ClampedArray | Uint8Array, width: number, height: number): RgbSplitResult {
  const totalPixels = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < totalPixels * 4) {
    throw new Error('invalid pixel buffer for RGB split')
  }
  const red = new Uint8ClampedArray(totalPixels * 4)
  const green = new Uint8ClampedArray(totalPixels * 4)
  const blue = new Uint8ClampedArray(totalPixels * 4)
  let transparentPixels = 0
  let partialAlphaPixels = 0
  for (let index = 0; index < totalPixels; index += 1) {
    const at = index * 4
    const r = data[at]
    const g = data[at + 1]
    const b = data[at + 2]
    const a = data[at + 3]
    red[at] = r
    red[at + 1] = r
    red[at + 2] = r
    red[at + 3] = a
    green[at] = g
    green[at + 1] = g
    green[at + 2] = g
    green[at + 3] = a
    blue[at] = b
    blue[at + 1] = b
    blue[at + 2] = b
    blue[at + 3] = a
    if (a === 0) transparentPixels += 1
    else if (a < 255) partialAlphaPixels += 1
  }
  return { red, green, blue, transparentPixels, partialAlphaPixels, totalPixels }
}
