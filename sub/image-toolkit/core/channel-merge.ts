import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export interface ChannelMergeConfig {
  alpha: boolean
}

export const DEFAULT_CHANNEL_MERGE_CONFIG: ChannelMergeConfig = { alpha: false }

export function normalizeChannelMergeConfig(
  input: unknown,
  base: ChannelMergeConfig = DEFAULT_CHANNEL_MERGE_CONFIG,
): { config: ChannelMergeConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const a = (input as Record<string, unknown>).alpha
  if (a !== undefined) {
    if (typeof a === 'boolean') config.alpha = a
    else warnings.push({ field: 'alpha', reason: 'expected-boolean' })
  }
  return { config, warnings }
}

export interface GrayChannelSource {
  data: Uint8ClampedArray | Uint8Array
  width: number
  height: number
}

export interface ChannelMergeResult {
  data: Uint8ClampedArray
  width: number
  height: number
  channels: 3 | 4
  hasAlpha: boolean
  transparentPixels: number
  partialAlphaPixels: number
  opaquePixels: number
}

/** R/G/B[,A] grayscale sources -> one RGBA buffer using rounded Rec.709 luma; source alpha ignored. */
export function mergeChannels(sources: GrayChannelSource[], rawConfig: ChannelMergeConfig): ChannelMergeResult {
  const { config } = normalizeChannelMergeConfig(rawConfig)
  const need = config.alpha ? 4 : 3
  if (sources.length !== need) throw new E('MERGE-1006', `exactly ${need} files required`)
  const { width, height } = sources[0]
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('MERGE-1001', 'invalid dimensions')
  for (const s of sources) {
    if (s.width !== width || s.height !== height) throw new E('MERGE-1005', 'sources need identical dimensions')
    if (s.data.length < width * height * 4) throw new E('MERGE-1001', 'invalid pixels')
  }
  const out = new Uint8ClampedArray(width * height * 4)
  let transparentPixels = 0
  let partialAlphaPixels = 0
  let opaquePixels = 0
  const luma = (s: GrayChannelSource, at: number): number => Math.round(0.2126 * s.data[at] + 0.7152 * s.data[at + 1] + 0.0722 * s.data[at + 2])
  for (let i = 0; i < width * height; i += 1) {
    const at = i * 4
    out[at] = luma(sources[0], at)
    out[at + 1] = luma(sources[1], at)
    out[at + 2] = luma(sources[2], at)
    const alpha = config.alpha ? luma(sources[3], at) : 255
    out[at + 3] = alpha
    if (alpha === 0) transparentPixels += 1
    else if (alpha < 255) partialAlphaPixels += 1
    else opaquePixels += 1
  }
  return { data: out, width, height, channels: config.alpha ? 4 : 3, hasAlpha: config.alpha, transparentPixels, partialAlphaPixels, opaquePixels }
}
