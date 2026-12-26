import type { ConfigWarning } from './exif'

export type DiffMismatch = 'reject' | 'pad'

export interface DiffConfig {
  threshold: number
  diffColor: string
  mismatch: DiffMismatch
}

export const DEFAULT_DIFF_CONFIG: DiffConfig = {
  threshold: 0.1,
  diffColor: '#ff0000',
  mismatch: 'reject',
}

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim())
  return match ? `#${match[1].toLowerCase()}` : null
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) ?? '#ff0000'
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ]
}

export function normalizeDiffConfig(input: unknown, base: DiffConfig = DEFAULT_DIFF_CONFIG): { config: DiffConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config: DiffConfig = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.threshold !== undefined) {
    const value = Number(patch.threshold)
    if (!Number.isFinite(value)) {
      warnings.push({ field: 'threshold', reason: 'expected-number' })
    } else {
      const clamped = Math.min(1, Math.max(0, value))
      if (clamped !== value) warnings.push({ field: 'threshold', reason: 'clamped-0-1' })
      config.threshold = clamped
    }
  }
  if (patch.diffColor !== undefined) {
    const normalized = normalizeHexColor(patch.diffColor)
    if (normalized) config.diffColor = normalized
    else warnings.push({ field: 'diffColor', reason: 'expected-hex-color' })
  }
  if (patch.mismatch !== undefined) {
    if (patch.mismatch === 'reject' || patch.mismatch === 'pad') config.mismatch = patch.mismatch
    else warnings.push({ field: 'mismatch', reason: 'expected-reject-or-pad' })
  }
  return { config, warnings }
}

export interface DiffResult {
  diffPixels: number
  totalPixels: number
  percent: number
  identical: boolean
  diff: Uint8ClampedArray
}

/**
 * Compact RGBA pixel diff. A pixel differs when any channel exceeds
 * round(threshold × 255). Unchanged pixels keep a dimmed copy of image A;
 * changed pixels are painted with the configured highlight colour (opaque).
 */
export function runPixelDiff(
  img1: Uint8ClampedArray | Uint8Array,
  img2: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  config: DiffConfig,
): DiffResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('invalid comparison dimensions')
  const expected = width * height * 4
  if (img1.length < expected || img2.length < expected) throw new Error('pixel buffers are smaller than width × height × 4')
  const limit = Math.round(Math.min(1, Math.max(0, config.threshold)) * 255)
  const [dr, dg, db] = hexToRgb(config.diffColor)
  const diff = new Uint8ClampedArray(expected)
  let diffPixels = 0
  for (let at = 0; at < expected; at += 4) {
    const changed =
      Math.abs(img1[at] - img2[at]) > limit ||
      Math.abs(img1[at + 1] - img2[at + 1]) > limit ||
      Math.abs(img1[at + 2] - img2[at + 2]) > limit ||
      Math.abs(img1[at + 3] - img2[at + 3]) > limit
    if (changed) {
      diff[at] = dr
      diff[at + 1] = dg
      diff[at + 2] = db
      diff[at + 3] = 255
      diffPixels += 1
    } else {
      // Dim the unchanged pixels towards white so highlights stand out on bright and dark images alike.
      diff[at] = Math.round(img1[at] * 0.22 + 255 * 0.78)
      diff[at + 1] = Math.round(img1[at + 1] * 0.22 + 255 * 0.78)
      diff[at + 2] = Math.round(img1[at + 2] * 0.22 + 255 * 0.78)
      diff[at + 3] = 255
    }
  }
  const totalPixels = width * height
  return {
    diffPixels,
    totalPixels,
    percent: Number(((diffPixels / totalPixels) * 100).toFixed(4)),
    identical: diffPixels === 0,
    diff,
  }
}
