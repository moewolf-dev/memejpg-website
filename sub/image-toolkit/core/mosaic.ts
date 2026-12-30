import { hexToRgb, normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export type MosaicMode = 'solid' | 'pixelate' | 'blur'
export interface MosaicRegion {
  x: number
  y: number
  width: number
  height: number
}
export interface MosaicConfig {
  mode: MosaicMode
  color: string
  strength: number
  regions: MosaicRegion[]
}

export const MAX_MOSAIC_REGIONS = 20
export const DEFAULT_MOSAIC_CONFIG: MosaicConfig = {
  mode: 'solid',
  color: '#000000',
  strength: 12,
  regions: [],
}

function normalizeRegion(value: unknown): MosaicRegion | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const raw = value as Record<string, unknown>
  const numbers = [raw.x, raw.y, raw.width, raw.height].map((entry) => Number(entry))
  if (numbers.some((entry) => !Number.isFinite(entry))) return null
  const [x, y, width, height] = numbers.map((entry) => Math.max(0, Math.round(entry)))
  if (width < 1 || height < 1) return null
  return { x, y, width, height }
}

export function normalizeMosaicConfig(
  input: unknown,
  base: MosaicConfig = DEFAULT_MOSAIC_CONFIG,
): { config: MosaicConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config: MosaicConfig = { ...base, regions: base.regions.map((region) => ({ ...region })) }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.mode !== undefined) {
    if (patch.mode === 'solid' || patch.mode === 'pixelate' || patch.mode === 'blur') config.mode = patch.mode
    else warnings.push({ field: 'mode', reason: 'expected-solid-pixelate-or-blur' })
  }
  if (patch.color !== undefined) {
    const color = normalizeHexColor(patch.color)
    if (color) config.color = color
    else warnings.push({ field: 'color', reason: 'expected-hex-color' })
  }
  if (patch.strength !== undefined) {
    const value = Number(patch.strength)
    if (!Number.isFinite(value)) {
      warnings.push({ field: 'strength', reason: 'expected-number' })
    } else {
      const clamped = Math.min(64, Math.max(2, Math.round(value)))
      if (clamped !== value) warnings.push({ field: 'strength', reason: 'clamped-2-64' })
      config.strength = clamped
    }
  }
  if (patch.regions !== undefined) {
    if (!Array.isArray(patch.regions)) {
      warnings.push({ field: 'regions', reason: 'expected-array' })
    } else {
      const regions: MosaicRegion[] = []
      for (const value of patch.regions) {
        const region = normalizeRegion(value)
        if (!region) {
          warnings.push({ field: 'regions', reason: 'invalid-region' })
          continue
        }
        if (regions.length < MAX_MOSAIC_REGIONS) regions.push(region)
      }
      config.regions = regions
    }
  }
  return { config, warnings }
}

export function clampMosaicRegions(regions: MosaicRegion[], width: number, height: number): MosaicRegion[] {
  const output: MosaicRegion[] = []
  for (const region of regions) {
    const x = Math.min(width - 1, Math.max(0, Math.round(region.x)))
    const y = Math.min(height - 1, Math.max(0, Math.round(region.y)))
    const w = Math.min(width - x, Math.max(1, Math.round(region.width)))
    const h = Math.min(height - y, Math.max(1, Math.round(region.height)))
    if (w > 0 && h > 0) output.push({ x, y, width: w, height: h })
  }
  return output
}

function copyPixels(data: Uint8ClampedArray | Uint8Array): Uint8ClampedArray {
  return new Uint8ClampedArray(data)
}

/** Applies opaque redaction/masking to the selected rectangles; pixels outside stay unchanged. */
export function renderMosaic(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  config: MosaicConfig,
): Uint8ClampedArray {
  const source = copyPixels(data)
  const out = new Uint8ClampedArray(source)
  const regions = clampMosaicRegions(config.regions, width, height)
  const [maskR, maskG, maskB] = hexToRgb(config.color)

  for (const rect of regions) {
    if (config.mode === 'solid') {
      for (let y = 0; y < rect.height; y += 1) {
        const row = ((rect.y + y) * width + rect.x) * 4
        for (let x = 0; x < rect.width; x += 1) {
          const at = row + x * 4
          out[at] = maskR
          out[at + 1] = maskG
          out[at + 2] = maskB
          out[at + 3] = 255
        }
      }
      continue
    }

    if (config.mode === 'pixelate') {
      const block = Math.max(2, Math.round(config.strength))
      for (let by = 0; by < rect.height; by += block) {
        for (let bx = 0; bx < rect.width; bx += block) {
          const bw = Math.min(block, rect.width - bx)
          const bh = Math.min(block, rect.height - by)
          let sr = 0
          let sg = 0
          let sb = 0
          let n = 0
          for (let y = 0; y < bh; y += 1) {
            const row = ((rect.y + by + y) * width + rect.x + bx) * 4
            for (let x = 0; x < bw; x += 1) {
              const at = row + x * 4
              sr += source[at]
              sg += source[at + 1]
              sb += source[at + 2]
              n += 1
            }
          }
          const rr = Math.round(sr / n)
          const gg = Math.round(sg / n)
          const bb = Math.round(sb / n)
          for (let y = 0; y < bh; y += 1) {
            const row = ((rect.y + by + y) * width + rect.x + bx) * 4
            for (let x = 0; x < bw; x += 1) {
              const at = row + x * 4
              out[at] = rr
              out[at + 1] = gg
              out[at + 2] = bb
              out[at + 3] = 255
            }
          }
        }
      }
      continue
    }

    // Box blur restricted to the selected rectangle; outside pixels never change.
    const r = Math.min(64, Math.max(1, Math.round(config.strength)))
    const w = rect.width
    const h = rect.height
    const temp = new Float32Array(w * h * 3)
    for (let y = 0; y < h; y += 1) {
      let sr = 0
      let sg = 0
      let sb = 0
      let count = 0
      const rowBase = (rect.y + y) * width + rect.x
      for (let x = 0; x <= Math.min(w - 1, r); x += 1) {
        const at = (rowBase + x) * 4
        sr += source[at]
        sg += source[at + 1]
        sb += source[at + 2]
        count += 1
      }
      for (let x = 0; x < w; x += 1) {
        const ti = (y * w + x) * 3
        temp[ti] = sr / count
        temp[ti + 1] = sg / count
        temp[ti + 2] = sb / count
        const remove = x - r
        if (remove >= 0) {
          const at = (rowBase + remove) * 4
          sr -= source[at]
          sg -= source[at + 1]
          sb -= source[at + 2]
          count -= 1
        }
        const add = x + r + 1
        if (add < w) {
          const at = (rowBase + add) * 4
          sr += source[at]
          sg += source[at + 1]
          sb += source[at + 2]
          count += 1
        }
      }
    }
    for (let x = 0; x < w; x += 1) {
      let sr = 0
      let sg = 0
      let sb = 0
      let count = 0
      for (let y = 0; y <= Math.min(h - 1, r); y += 1) {
        const ti = (y * w + x) * 3
        sr += temp[ti]
        sg += temp[ti + 1]
        sb += temp[ti + 2]
        count += 1
      }
      for (let y = 0; y < h; y += 1) {
        const at = ((rect.y + y) * width + rect.x + x) * 4
        out[at] = Math.round(sr / count)
        out[at + 1] = Math.round(sg / count)
        out[at + 2] = Math.round(sb / count)
        out[at + 3] = 255
        const remove = y - r
        if (remove >= 0) {
          const ti = (remove * w + x) * 3
          sr -= temp[ti]
          sg -= temp[ti + 1]
          sb -= temp[ti + 2]
          count -= 1
        }
        const add = y + r + 1
        if (add < h) {
          const ti = (add * w + x) * 3
          sr += temp[ti]
          sg += temp[ti + 1]
          sb += temp[ti + 2]
          count += 1
        }
      }
    }
  }
  return out
}
