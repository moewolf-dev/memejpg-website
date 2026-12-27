import type { ConfigWarning } from './exif'

export type AlphaExtractConfig = Record<string, never>
export const DEFAULT_ALPHA_EXTRACT_CONFIG: AlphaExtractConfig = {}

export function normalizeAlphaExtractConfig(
  input: unknown,
  base: AlphaExtractConfig = DEFAULT_ALPHA_EXTRACT_CONFIG,
): { config: AlphaExtractConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: { ...base }, warnings }
}

export interface AlphaExtractResult {
  data: Uint8ClampedArray
  width: number
  height: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  totalPixels: number
}

/** Writes each pixel's alpha into an opaque grayscale RGB PNG buffer. */
export function extractAlphaMask(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): AlphaExtractResult {
  const total = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < total * 4) {
    throw new Error('invalid pixel buffer for alpha extraction')
  }
  const output = new Uint8ClampedArray(total * 4)
  let transparentPixels = 0
  let partialPixels = 0
  let opaquePixels = 0
  for (let index = 0; index < total; index += 1) {
    const at = index * 4
    const alpha = data[at + 3]
    output[at] = alpha
    output[at + 1] = alpha
    output[at + 2] = alpha
    output[at + 3] = 255
    if (alpha === 0) transparentPixels += 1
    else if (alpha === 255) opaquePixels += 1
    else partialPixels += 1
  }
  return { data: output, width, height, transparentPixels, partialPixels, opaquePixels, totalPixels: total }
}
