import type { ConfigWarning } from './exif'

export type BlendMode = 'multiply' | 'screen' | 'overlay'
export type BlendAlign = 'center' | 'top-left' | 'bottom-right'

export const BLEND_MODES: BlendMode[] = ['multiply', 'screen', 'overlay']
export const BLEND_ALIGNS: BlendAlign[] = ['center', 'top-left', 'bottom-right']

export interface BlendConfig {
  mode: BlendMode
  align: BlendAlign
}

export const DEFAULT_BLEND_CONFIG: BlendConfig = { mode: 'multiply', align: 'center' }

export function normalizeBlendConfig(
  input: unknown,
  base: BlendConfig = DEFAULT_BLEND_CONFIG,
): { config: BlendConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.mode !== undefined) {
    if (BLEND_MODES.includes(patch.mode as BlendMode)) config.mode = patch.mode as BlendMode
    else warnings.push({ field: 'mode', reason: 'expected-multiply-screen-or-overlay' })
  }
  if (patch.align !== undefined) {
    if (BLEND_ALIGNS.includes(patch.align as BlendAlign)) config.align = patch.align as BlendAlign
    else warnings.push({ field: 'align', reason: 'expected-center-top-left-or-bottom-right' })
  }
  return { config, warnings }
}

export function blendOffset(
  baseWidth: number,
  baseHeight: number,
  topWidth: number,
  topHeight: number,
  align: BlendAlign,
): { x: number; y: number } {
  if (align === 'top-left') return { x: 0, y: 0 }
  if (align === 'bottom-right') return { x: baseWidth - topWidth, y: baseHeight - topHeight }
  return { x: Math.floor((baseWidth - topWidth) / 2), y: Math.floor((baseHeight - topHeight) / 2) }
}

function blendChannel(backdrop: number, source: number, mode: BlendMode): number {
  const b = backdrop / 255
  const s = source / 255
  if (mode === 'multiply') return b * s
  if (mode === 'screen') return b + s - b * s
  return b <= 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s)
}

export interface BlendResult {
  data: Uint8ClampedArray
  width: number
  height: number
  mode: BlendMode
  align: BlendAlign
  offsetX: number
  offsetY: number
  blendedPixels: number
  totalPixels: number
}

/**
 * Source-over compositing with separable blend modes on base-image coordinates.
 * Co = as*(1-ab)*Cs + as*ab*B(Cb,Cs) + (1-as)*ab*Cb; ao = as + ab - as*ab.
 * Fully transparent alpha=0 pixels are ignored; unpremultiplied output avoids dark halos.
 */
export function blendPixels(
  baseData: Uint8ClampedArray | Uint8Array,
  baseWidth: number,
  baseHeight: number,
  topData: Uint8ClampedArray | Uint8Array,
  topWidth: number,
  topHeight: number,
  rawConfig: BlendConfig,
): BlendResult {
  if (
    !Number.isInteger(baseWidth) || !Number.isInteger(baseHeight) || baseWidth < 1 || baseHeight < 1 ||
    !Number.isInteger(topWidth) || !Number.isInteger(topHeight) || topWidth < 1 || topHeight < 1 ||
    baseData.length < baseWidth * baseHeight * 4 || topData.length < topWidth * topHeight * 4
  ) {
    throw new Error('invalid pixel buffers for blending')
  }
  const { config } = normalizeBlendConfig(rawConfig)
  const offset = blendOffset(baseWidth, baseHeight, topWidth, topHeight, config.align)
  const output = new Uint8ClampedArray(baseData)
  let blendedPixels = 0
  for (let y = 0; y < baseHeight; y += 1) {
    const ty = y - offset.y
    if (ty < 0 || ty >= topHeight) continue
    for (let x = 0; x < baseWidth; x += 1) {
      const tx = x - offset.x
      if (tx < 0 || tx >= topWidth) continue
      const topAt = (ty * topWidth + tx) * 4
      const alphaS = topData[topAt + 3] / 255
      if (alphaS <= 0) continue
      const baseAt = (y * baseWidth + x) * 4
      const alphaB = baseData[baseAt + 3] / 255
      if (alphaB <= 0) {
        output[baseAt] = topData[topAt]
        output[baseAt + 1] = topData[topAt + 1]
        output[baseAt + 2] = topData[topAt + 2]
        output[baseAt + 3] = topData[topAt + 3]
        blendedPixels += 1
        continue
      }
      const alphaO = alphaS + alphaB - alphaS * alphaB
      for (let channel = 0; channel < 3; channel += 1) {
        const sc = topData[topAt + channel] / 255
        const bc = baseData[baseAt + channel] / 255
        const blended = blendChannel(baseData[baseAt + channel], topData[topAt + channel], config.mode)
        const co = alphaS * (1 - alphaB) * sc + alphaS * alphaB * blended + (1 - alphaS) * alphaB * bc
        output[baseAt + channel] = Math.round((co / alphaO) * 255)
      }
      output[baseAt + 3] = Math.round(alphaO * 255)
      blendedPixels += 1
    }
  }
  return {
    data: output,
    width: baseWidth,
    height: baseHeight,
    mode: config.mode,
    align: config.align,
    offsetX: offset.x,
    offsetY: offset.y,
    blendedPixels,
    totalPixels: baseWidth * baseHeight,
  }
}
