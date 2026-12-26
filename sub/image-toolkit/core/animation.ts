import { ToolkitError } from './errors'
import type { ConfigWarning } from './exif'

export type AnimationConfig = Record<string, never>
export const DEFAULT_ANIMATION_CONFIG: AnimationConfig = {}

export function normalizeAnimationConfig(
  input: unknown,
  base: AnimationConfig = DEFAULT_ANIMATION_CONFIG,
): { config: AnimationConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: { ...base }, warnings }
}

export interface AnimationLimits {
  maxFrames: number
  maxPixelsPerFrame: number
  maxTotalPixels: number
}

export const ANIMATION_LIMITS: AnimationLimits = {
  maxFrames: 100,
  maxPixelsPerFrame: 4_000_000,
  maxTotalPixels: 32_000_000,
}

export const MAX_ANIMATION_FILE_BYTES = 32 * 1024 * 1024
export const THUMBNAIL_EDGE = 160

export type AnimationFormat = 'gif' | 'apng'

export interface AnimationLimitsInput {
  width: number
  height: number
  frameCount: number
}

/** Validates dimensions and total frame budget before any pixel buffers are allocated. */
export function assertAnimationLimits(input: AnimationLimitsInput, limits: AnimationLimits = ANIMATION_LIMITS): void {
  const { width, height, frameCount } = input
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new ToolkitError('FRAMES-1003', 'animation has invalid dimensions')
  }
  if (width > 8192 || height > 8192 || width * height > limits.maxPixelsPerFrame) {
    throw new ToolkitError('FRAMES-1004', `animation frame exceeds ${limits.maxPixelsPerFrame} pixels or 8192 px edge`)
  }
  if (frameCount > limits.maxFrames) {
    throw new ToolkitError('FRAMES-1004', `animation has more than ${limits.maxFrames} frames`)
  }
  if (width * height * frameCount > limits.maxTotalPixels) {
    throw new ToolkitError('FRAMES-1004', `animation exceeds ${limits.maxTotalPixels} total frame pixels`)
  }
}

export function detectAnimationFormat(bytes: Uint8Array): 'gif' | 'png' | 'other' {
  const text = (offset: number, length: number): string => {
    let out = ''
    for (let index = 0; index < length; index += 1) out += String.fromCharCode(bytes[offset + index] ?? 0)
    return out
  }
  if (bytes.length >= 6) {
    const header = text(0, 6)
    if (header === 'GIF87a' || header === 'GIF89a') return 'gif'
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png'
  return 'other'
}

/** Returns true when a PNG stream has an acTL chunk before the first IDAT. */
export function isApng(bytes: Uint8Array): boolean {
  if (detectAnimationFormat(bytes) !== 'png') return false
  let offset = 8
  while (offset + 12 <= bytes.length) {
    const length = ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
    if (type === 'acTL') return true
    if (type === 'IDAT' || type === 'IEND') return false
    offset += 12 + length
  }
  return false
}

/** Deterministic nearest-neighbour downscale for first-frame thumbnails (never upscales). */
export function scaleRgba(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  maxEdge = THUMBNAIL_EDGE,
): { data: Uint8ClampedArray; width: number; height: number; scaled: boolean } {
  if (data.length < width * height * 4) throw new Error('invalid pixel buffer for thumbnail')
  const longest = Math.max(width, height)
  if (longest <= maxEdge) {
    return { data: new Uint8ClampedArray(data), width, height, scaled: false }
  }
  const ratio = maxEdge / longest
  const targetWidth = Math.max(1, Math.round(width * ratio))
  const targetHeight = Math.max(1, Math.round(height * ratio))
  const output = new Uint8ClampedArray(targetWidth * targetHeight * 4)
  for (let y = 0; y < targetHeight; y += 1) {
    const sourceY = Math.min(height - 1, Math.floor((y * height) / targetHeight))
    for (let x = 0; x < targetWidth; x += 1) {
      const sourceX = Math.min(width - 1, Math.floor((x * width) / targetWidth))
      const from = (sourceY * width + sourceX) * 4
      const to = (y * targetWidth + x) * 4
      output[to] = data[from]
      output[to + 1] = data[from + 1]
      output[to + 2] = data[from + 2]
      output[to + 3] = data[from + 3]
    }
  }
  return { data: output, width: targetWidth, height: targetHeight, scaled: true }
}
