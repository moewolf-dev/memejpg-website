import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export interface RotateExpandConfig {
  angle: number
}

export const DEFAULT_ROTATE_EXPAND_CONFIG: RotateExpandConfig = { angle: 0 }
export const MAX_ROTATE_EDGE = 8192
export const MAX_ROTATE_PIXELS = 16_777_216

export function normalizeRotateExpandConfig(
  input: unknown,
  base: RotateExpandConfig = DEFAULT_ROTATE_EXPAND_CONFIG,
): { config: RotateExpandConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const value = (input as Record<string, unknown>).angle
  if (value !== undefined) {
    const angle = Number(value)
    if (!Number.isFinite(angle)) warnings.push({ field: 'angle', reason: 'expected-number' })
    else config.angle = angle
  }
  return { config, warnings }
}

export interface RotateExpandResult {
  data: Uint8ClampedArray
  width: number
  height: number
  angle: number
  mappedPixels: number
  backgroundPixels: number
}

/** Rotate by any finite angle (clockwise positive), expand to the bounding box with transparent background, nearest-neighbor inverse mapping. */
export function rotateExpandPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: RotateExpandConfig,
): RotateExpandResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < width * height * 4) {
    throw new E('ROTATE-1001', 'invalid pixels')
  }
  const { config } = normalizeRotateExpandConfig(rawConfig)
  const angle = config.angle
  const norm = ((angle % 360) + 360) % 360
  const right = norm === 0 || norm === 90 || norm === 180 || norm === 270
  const r = right ? 0 : (norm * Math.PI) / 180
  const c = right ? 1 : Math.cos(r)
  const s = right ? 0 : Math.sin(r)
  const outW = norm === 0 || norm === 180 ? width : norm === 90 || norm === 270 ? height : Math.max(1, Math.ceil(Math.abs(width * c) + Math.abs(height * s)))
  const outH = norm === 0 || norm === 180 ? height : norm === 90 || norm === 270 ? width : Math.max(1, Math.ceil(Math.abs(width * s) + Math.abs(height * c)))
  if (outW > MAX_ROTATE_EDGE || outH > MAX_ROTATE_EDGE || outW * outH > MAX_ROTATE_PIXELS) {
    throw new E('ROTATE-1004', `output exceeds ${MAX_ROTATE_EDGE}px edge or ${MAX_ROTATE_PIXELS} pixels`)
  }
  const out = new Uint8ClampedArray(outW * outH * 4)
  const total = width * height
  if (norm === 0) {
    out.set(data.subarray(0, total * 4))
    return { data: out, width: outW, height: outH, angle, mappedPixels: total, backgroundPixels: 0 }
  }
  let mapped = 0
  if (right) {
    for (let y = 0; y < outH; y += 1) {
      for (let x = 0; x < outW; x += 1) {
        let sx: number
        let sy: number
        if (norm === 90) {
          sx = y
          sy = height - 1 - x
        } else if (norm === 180) {
          sx = width - 1 - x
          sy = height - 1 - y
        } else {
          sx = width - 1 - y
          sy = x
        }
        const di = (y * outW + x) * 4
        const si = (sy * width + sx) * 4
        out[di] = data[si]
        out[di + 1] = data[si + 1]
        out[di + 2] = data[si + 2]
        out[di + 3] = data[si + 3]
        mapped += 1
      }
    }
  } else {
    for (let y = 0; y < outH; y += 1) {
      const dy = y + 0.5 - outH / 2
      for (let x = 0; x < outW; x += 1) {
        const dx = x + 0.5 - outW / 2
        const sx = Math.floor(dx * c + dy * s + width / 2)
        const sy = Math.floor(-dx * s + dy * c + height / 2)
        if (sx < 0 || sx >= width || sy < 0 || sy >= height) continue
        const di = (y * outW + x) * 4
        const si = (sy * width + sx) * 4
        out[di] = data[si]
        out[di + 1] = data[si + 1]
        out[di + 2] = data[si + 2]
        out[di + 3] = data[si + 3]
        mapped += 1
      }
    }
  }
  return { data: out, width: outW, height: outH, angle, mappedPixels: mapped, backgroundPixels: outW * outH - mapped }
}
