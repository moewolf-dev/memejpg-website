import type { ConfigWarning } from './exif'

export interface PaletteConfig {
  count: number
}

export interface PaletteColor {
  hex: string
  oklch: string
  r: number
  g: number
  b: number
  population: number
}

export const DEFAULT_PALETTE_CONFIG: PaletteConfig = { count: 5 }

export function normalizePaletteConfig(
  input: unknown,
  base: PaletteConfig = DEFAULT_PALETTE_CONFIG,
): { config: PaletteConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.count !== undefined) {
    const value = Number(patch.count)
    if (!Number.isFinite(value)) {
      warnings.push({ field: 'count', reason: 'expected-number' })
    } else {
      const clamped = Math.min(10, Math.max(2, Math.round(value)))
      if (clamped !== value) warnings.push({ field: 'count', reason: 'clamped-2-10' })
      config.count = clamped
    }
  }
  return { config, warnings }
}

const hex2 = (value: number): string => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}`
}

function linearize(value: number): number {
  const v = Math.max(0, Math.min(255, value)) / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

/** Converts sRGB to CSS OKLCH using the Oklab standard matrices. */
export function rgbToOklch(r: number, g: number, b: number): string {
  const lr = linearize(r)
  const lg = linearize(g)
  const lb = linearize(b)
  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb
  const l_ = Math.cbrt(l)
  const m_ = Math.cbrt(m)
  const s_ = Math.cbrt(s)
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const bb = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
  const chroma = Math.sqrt(a * a + bb * bb)
  const hue = chroma < 0.00001 ? 0 : ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360
  return `oklch(${(L * 100).toFixed(1)}% ${chroma.toFixed(4)} ${hue.toFixed(2)})`
}

interface Bin {
  r: number
  g: number
  b: number
  count: number
}

interface Box {
  bins: Bin[]
  count: number
}

function boxOf(bins: Bin[]): Box {
  return { bins, count: bins.reduce((sum, bin) => sum + bin.count, 0) }
}

/**
 * Dominant colour extraction: 5-bit RGB histogram + weighted median-cut boxes.
 * Transparent pixels and near-white pixels are ignored when possible; pure fallback
 * keeps white so a white-only image still yields a palette.
 */
export function extractPalette(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  config: PaletteConfig,
): PaletteColor[] {
  const pixels = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < pixels * 4) {
    throw new Error('invalid pixel buffer for palette extraction')
  }
  const step = Math.max(1, Math.floor(pixels / 200_000))
  const counts = new Float64Array(32768)
  const sumR = new Float64Array(32768)
  const sumG = new Float64Array(32768)
  const sumB = new Float64Array(32768)
  const hist = (skipWhite: boolean): number => {
    let total = 0
    for (let index = 0; index < pixels; index += step) {
      const at = index * 4
      if (data[at + 3] < 125) continue
      const r = data[at]
      const g = data[at + 1]
      const b = data[at + 2]
      if (skipWhite && r > 250 && g > 250 && b > 250) continue
      const bucket = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
      counts[bucket] += 1
      sumR[bucket] += r
      sumG[bucket] += g
      sumB[bucket] += b
      total += 1
    }
    return total
  }
  if (hist(true) === 0) {
    counts.fill(0)
    sumR.fill(0)
    sumG.fill(0)
    sumB.fill(0)
    hist(false)
  }
  const bins: Bin[] = []
  for (let bucket = 0; bucket < counts.length; bucket += 1) {
    const count = counts[bucket]
    if (count > 0) bins.push({ r: sumR[bucket] / count, g: sumG[bucket] / count, b: sumB[bucket] / count, count })
  }
  if (bins.length === 0) return []
  const target = Math.min(config.count, bins.length)
  const boxes: Box[] = [boxOf(bins)]
  while (boxes.length < target) {
    let pick = -1
    let bestCount = -1
    for (let index = 0; index < boxes.length; index += 1) {
      const box = boxes[index]
      if (box.bins.length > 1 && box.count > bestCount) {
        bestCount = box.count
        pick = index
      }
    }
    if (pick < 0) break
    const box = boxes[pick]
    let channel: 'r' | 'g' | 'b' = 'r'
    let widest = -1
    for (const key of ['r', 'g', 'b'] as const) {
      let min = Infinity
      let max = -Infinity
      for (const bin of box.bins) {
        if (bin[key] < min) min = bin[key]
        if (bin[key] > max) max = bin[key]
      }
      if (max - min > widest) {
        widest = max - min
        channel = key
      }
    }
    if (widest <= 0) break
    const sorted = [...box.bins].sort((a, b) => a[channel] - b[channel])
    let cumulative = 0
    let split = 1
    let bestDistance = Infinity
    for (let index = 0; index < sorted.length - 1; index += 1) {
      cumulative += sorted[index].count
      const distance = Math.abs(box.count / 2 - cumulative)
      if (distance < bestDistance) {
        bestDistance = distance
        split = index + 1
      }
    }
    boxes.splice(pick, 1, boxOf(sorted.slice(0, split)), boxOf(sorted.slice(split)))
  }
  return boxes
    .sort((a, b) => b.count - a.count)
    .slice(0, config.count)
    .map((box) => {
      let sr = 0
      let sg = 0
      let sb = 0
      for (const bin of box.bins) {
        sr += bin.r * bin.count
        sg += bin.g * bin.count
        sb += bin.b * bin.count
      }
      const r = Math.round(sr / box.count)
      const g = Math.round(sg / box.count)
      const b = Math.round(sb / box.count)
      return { hex: rgbToHex(r, g, b), oklch: rgbToOklch(r, g, b), r, g, b, population: box.count }
    })
}

export function paletteCss(colors: PaletteColor[]): string {
  const lines = [':root {']
  for (let index = 0; index < colors.length; index += 1) {
    const color = colors[index]
    lines.push(`  --color-${index + 1}: ${color.hex};`)
    lines.push(`  --color-${index + 1}-oklch: ${color.oklch};`)
  }
  lines.push('}')
  return lines.join('\n') + '\n'
}
