import { hexToRgb, normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'
import { colorDistance, toleranceThreshold } from './replace'

export type ChromaEdgeMode = 'hard' | 'soft' | 'despill'

export interface ChromaKeyConfig {
  keyColor: string
  tolerance: number
  edgeMode: ChromaEdgeMode
  softness: number
}

export const CHROMA_EDGE_MODES: ChromaEdgeMode[] = ['hard', 'soft', 'despill']
export const DEFAULT_CHROMA_CONFIG: ChromaKeyConfig = {
  keyColor: '#00ff00',
  tolerance: 15,
  edgeMode: 'hard',
  softness: 20,
}

function clampInteger(value: unknown, min: number, max: number, field: string, warnings: ConfigWarning[]): number | null {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    warnings.push({ field, reason: 'expected-number' })
    return null
  }
  const clamped = Math.round(Math.min(max, Math.max(min, number)))
  if (clamped !== number) warnings.push({ field, reason: `clamped-${min}-${max}` })
  return clamped
}

export function normalizeChromaKeyConfig(
  input: unknown,
  base: ChromaKeyConfig = DEFAULT_CHROMA_CONFIG,
): { config: ChromaKeyConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.keyColor !== undefined) {
    const color = normalizeHexColor(patch.keyColor)
    if (color) config.keyColor = color
    else warnings.push({ field: 'keyColor', reason: 'expected-hex-color' })
  }
  if (patch.tolerance !== undefined) {
    const value = clampInteger(patch.tolerance, 0, 100, 'tolerance', warnings)
    if (value !== null) config.tolerance = value
  }
  if (patch.edgeMode !== undefined) {
    if (CHROMA_EDGE_MODES.includes(patch.edgeMode as ChromaEdgeMode)) config.edgeMode = patch.edgeMode as ChromaEdgeMode
    else warnings.push({ field: 'edgeMode', reason: 'expected-edge-mode' })
  }
  if (patch.softness !== undefined) {
    const value = clampInteger(patch.softness, 0, 100, 'softness', warnings)
    if (value !== null) config.softness = value
  }
  return { config, warnings }
}

export interface ChromaKeyResult {
  data: Uint8ClampedArray
  keyedPixels: number
  softPixels: number
  totalPixels: number
}

/**
 * Manual colour key: pixels within the sRGB distance tolerance become fully
 * transparent (RGB zeroed). Soft/despill modes ramp alpha between the inner
 * tolerance and an outer boundary set by `softness` (% of maximum RGB distance);
 * despill additionally removes the key-colour projection from semi-transparent
 * edge pixels. Original alpha is preserved for untouched pixels.
 */
export function chromaKeyPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  config: ChromaKeyConfig,
): ChromaKeyResult {
  const totalPixels = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < totalPixels * 4) {
    throw new Error('invalid pixel buffer for chroma key')
  }
  const output = new Uint8ClampedArray(data)
  const key = hexToRgb(config.keyColor)
  const inner = toleranceThreshold(config.tolerance)
  const maxDistance = Math.sqrt(3) * 255
  const softRange = (Math.max(0, Math.min(100, config.softness)) / 100) * maxDistance
  const outer = config.edgeMode === 'hard' ? inner : Math.min(maxDistance, inner + softRange)
  const keyMagnitude = Math.hypot(key[0], key[1], key[2])
  const ux = keyMagnitude > 0 ? key[0] / keyMagnitude : 0
  const uy = keyMagnitude > 0 ? key[1] / keyMagnitude : 0
  const uz = keyMagnitude > 0 ? key[2] / keyMagnitude : 0
  let keyedPixels = 0
  let softPixels = 0
  const keyOut = (at: number) => {
    output[at] = 0
    output[at + 1] = 0
    output[at + 2] = 0
    output[at + 3] = 0
  }
  for (let index = 0; index < totalPixels; index += 1) {
    const at = index * 4
    const sourceAlpha = output[at + 3]
    if (sourceAlpha === 0) continue
    const r = output[at]
    const g = output[at + 1]
    const b = output[at + 2]
    const distance = colorDistance(r, g, b, key)
    if (distance <= inner + 1e-9) {
      keyOut(at)
      keyedPixels += 1
      continue
    }
    if (config.edgeMode === 'hard' || outer <= inner + 1e-9) continue
    const factor = Math.max(0, Math.min(1, (distance - inner) / (outer - inner)))
    if (factor >= 1 - 1e-9) continue
    const alpha = Math.round(sourceAlpha * factor)
    if (alpha <= 0) {
      keyOut(at)
      keyedPixels += 1
      continue
    }
    output[at + 3] = alpha
    softPixels += 1
    if (config.edgeMode === 'despill' && keyMagnitude > 0) {
      const amount = 1 - factor
      const projection = r * ux + g * uy + b * uz
      if (projection > 0) {
        output[at] = Math.max(0, Math.min(255, Math.round(r - projection * amount * ux)))
        output[at + 1] = Math.max(0, Math.min(255, Math.round(g - projection * amount * uy)))
        output[at + 2] = Math.max(0, Math.min(255, Math.round(b - projection * amount * uz)))
      }
    }
  }
  return { data: output, keyedPixels, softPixels, totalPixels }
}
