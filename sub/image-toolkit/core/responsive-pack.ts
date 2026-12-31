import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_RESP_SOURCE_EDGE = 4096
export const MAX_RESP_SOURCE_PIXELS = 4_000_000
export const MAX_RESP_WIDTH_COUNT = 8
export const MAX_RESP_WIDTH = 4096
export const MAX_RESP_TOTAL_OUTPUT_PIXELS = 8_000_000
export const MAX_RESP_OPERATIONS = 128_000_000
export const RESP_OPERATION_FACTOR = 12
export const MAX_RESP_OUTPUT_BYTES = 64 * 1024 * 1024

export type ResponsiveFormat = 'png' | 'jpeg' | 'webp'
export const RESPONSIVE_FORMATS: ResponsiveFormat[] = ['png', 'jpeg', 'webp']
export const DEFAULT_RESPONSIVE_WIDTHS = [320, 640, 960]
export const DEFAULT_RESPONSIVE_CONFIG: ResponsiveConfig = {
  widths: [...DEFAULT_RESPONSIVE_WIDTHS],
  format: 'png',
  quality: 0.85,
}
export const RESPONSIVE_SEMANTICS =
  'single source raster downscaled only (requested widths > source width are skipped, never upscaled); output height=max(1,round(sourceHeight*width/sourceWidth)); area-average resampling with premultiplied alpha; requested widths 1..8 distinct integers 1..4096; PNG/JPEG/WebP encoded by browser canvas and verified by magic bytes against declared MIME; ZIP + srcset/picture HTML use sanitized [A-Za-z0-9_-] relative filenames only'

export interface ResponsiveConfig {
  widths: number[]
  format: ResponsiveFormat
  quality: number
}

export interface ResponsiveOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface ResponsivePlanEntry {
  requestedWidth: number
  width: number
  height: number
  pixels: number
}

export interface ResponsivePlan {
  entries: ResponsivePlanEntry[]
  skippedWidths: number[]
  totalPixels: number
  operations: number
  config: ResponsiveConfig
}

export interface ResponsiveResampleResult {
  data: Uint8ClampedArray
  width: number
  height: number
  operations: number
}

export interface ResponsiveHtmlEntry {
  width: number
  height: number
  file: string
  mime: string
}

export interface ResponsiveFileReport extends ResponsiveHtmlEntry {
  bytes: number
}

export interface ResponsiveReport {
  sourceWidth: number
  sourceHeight: number
  format: ResponsiveFormat
  mime: string
  quality: number
  requestedWidths: number[]
  skippedWidths: number[]
  files: ResponsiveFileReport[]
  totalPixels: number
  totalBytes: number
  zipBytes: number
  operations: number
  html: string
  semantics: string
}

export function responsiveExtension(format: ResponsiveFormat): string {
  if (format === 'jpeg') return 'jpg'
  return format
}

export function responsiveMime(format: ResponsiveFormat): string {
  if (format === 'jpeg') return 'image/jpeg'
  return `image/${format}`
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function parseWidths(raw: unknown): number[] | null {
  let values: unknown[]
  if (typeof raw === 'string') {
    values = raw.split(',').map((part) => part.trim()).filter((part) => part !== '')
  } else if (Array.isArray(raw)) {
    values = raw
  } else {
    return null
  }
  if (values.length < 1 || values.length > MAX_RESP_WIDTH_COUNT) return null
  const widths = values.map((value) => toNumber(value))
  if (widths.some((value) => !Number.isInteger(value) || value < 1 || value > MAX_RESP_WIDTH)) return null
  if (new Set(widths).size !== widths.length) return null
  return [...widths].sort((a, b) => a - b)
}

function isFormat(value: unknown): value is ResponsiveFormat {
  return typeof value === 'string' && (RESPONSIVE_FORMATS as string[]).includes(value)
}

export function normalizeResponsiveConfig(
  input: unknown,
  base: ResponsiveConfig = DEFAULT_RESPONSIVE_CONFIG,
): { config: ResponsiveConfig; warnings: W[] } {
  const warnings: W[] = []
  const config: ResponsiveConfig = { widths: [...base.widths], format: base.format, quality: base.quality }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.widths !== undefined) {
    const widths = parseWidths(patch.widths)
    if (widths) config.widths = widths
    else warnings.push({ field: 'widths', reason: 'expected-1-8-distinct-integers-1-4096' })
  }
  if (patch.format !== undefined) {
    if (isFormat(patch.format)) config.format = patch.format
    else warnings.push({ field: 'format', reason: 'expected-png-jpeg-or-webp' })
  }
  if (patch.quality !== undefined) {
    const value = toNumber(patch.quality)
    if (Number.isFinite(value) && value >= 0.1 && value <= 1) config.quality = value
    else warnings.push({ field: 'quality', reason: 'expected-number-0.1-1' })
  }
  return { config, warnings }
}

export function parseResponsiveConfig(input: unknown): ResponsiveConfig {
  if (input == null) return { ...DEFAULT_RESPONSIVE_CONFIG, widths: [...DEFAULT_RESPONSIVE_WIDTHS] }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('RESP-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: ResponsiveConfig = { ...DEFAULT_RESPONSIVE_CONFIG, widths: [...DEFAULT_RESPONSIVE_WIDTHS] }
  if (patch.widths !== undefined) {
    const widths = parseWidths(patch.widths)
    if (!widths) throw new E('RESP-1001', `widths must be 1..${MAX_RESP_WIDTH_COUNT} distinct integers 1..${MAX_RESP_WIDTH}`)
    config.widths = widths
  }
  if (patch.format !== undefined) {
    if (!isFormat(patch.format)) throw new E('RESP-1001', 'format must be png, jpeg or webp')
    config.format = patch.format
  }
  if (patch.quality !== undefined) {
    const value = toNumber(patch.quality)
    if (!Number.isFinite(value) || value < 0.1 || value > 1) throw new E('RESP-1001', 'quality must be a number 0.1..1')
    config.quality = value
  }
  return config
}

/** Plan real output sizes and reject count/pixel/operation limits; widths above source are skipped (never upscaled). */
export function planResponsivePack(sourceWidth: number, sourceHeight: number, rawConfig: unknown): ResponsivePlan {
  if (
    !Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1 ||
    sourceWidth > MAX_RESP_SOURCE_EDGE || sourceHeight > MAX_RESP_SOURCE_EDGE ||
    sourceWidth * sourceHeight > MAX_RESP_SOURCE_PIXELS
  ) throw new E('RESP-1004', 'source dimensions exceed limits')
  const config = parseResponsiveConfig(rawConfig)
  const entries: ResponsivePlanEntry[] = []
  const skippedWidths: number[] = []
  let totalPixels = 0
  for (const width of config.widths) {
    if (width > sourceWidth) {
      skippedWidths.push(width)
      continue
    }
    const height = Math.max(1, Math.round((sourceHeight * width) / sourceWidth))
    if (height > sourceHeight) throw new E('RESP-1001', 'height cannot exceed source height (no upscale)')
    const pixels = width * height
    totalPixels += pixels
    entries.push({ requestedWidth: width, width, height, pixels })
  }
  if (entries.length === 0) throw new E('RESP-1005', 'all requested widths exceed source width; upscaling is refused')
  if (totalPixels > MAX_RESP_TOTAL_OUTPUT_PIXELS) throw new E('RESP-1004', 'total output pixel limit exceeded')
  const operations = totalPixels * RESP_OPERATION_FACTOR + sourceWidth * sourceHeight
  if (!Number.isFinite(operations) || operations > MAX_RESP_OPERATIONS) throw new E('RESP-1004', 'operation limit exceeded')
  return { entries, skippedWidths, totalPixels, operations, config }
}

/**
 * Area-average downscale with premultiplied alpha. Each destination pixel averages
 * the exact fractional source support; alpha=0 never reads hidden RGB, and fully
 * transparent output pixels stay (0,0,0,0).
 */
export async function resampleResponsivePixels(
  data: Uint8ClampedArray | Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  options: ResponsiveOptions = {},
): Promise<ResponsiveResampleResult> {
  if (
    !Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1 ||
    !Number.isInteger(targetWidth) || !Number.isInteger(targetHeight) || targetWidth < 1 || targetHeight < 1 ||
    targetWidth > sourceWidth || targetHeight > sourceHeight
  ) throw new E('RESP-1001', 'invalid resize dimensions')
  if (data.length < sourceWidth * sourceHeight * 4) throw new E('RESP-1001', 'invalid pixel buffer')
  const total = targetWidth * targetHeight
  const operations = sourceWidth * sourceHeight + total * RESP_OPERATION_FACTOR
  if (total > MAX_RESP_SOURCE_PIXELS || operations > MAX_RESP_OPERATIONS) throw new E('RESP-1004', 'operation limit exceeded')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('RESP-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const out = new Uint8ClampedArray(total * 4)
  const scaleX = sourceWidth / targetWidth
  const scaleY = sourceHeight / targetHeight
  await yieldPoint()
  for (let dy = 0; dy < targetHeight; dy += 1) {
    if (dy > 0 && dy % 16 === 0) await yieldPoint()
    const sy0 = dy * scaleY
    const sy1 = (dy + 1) * scaleY
    const yStart = Math.max(0, Math.floor(sy0))
    const yEnd = Math.min(sourceHeight, Math.ceil(sy1))
    for (let dx = 0; dx < targetWidth; dx += 1) {
      const sx0 = dx * scaleX
      const sx1 = (dx + 1) * scaleX
      const xStart = Math.max(0, Math.floor(sx0))
      const xEnd = Math.min(sourceWidth, Math.ceil(sx1))
      let weightSum = 0
      let alphaSum = 0
      let red = 0
      let green = 0
      let blue = 0
      for (let sy = yStart; sy < yEnd; sy += 1) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0)
        if (wy <= 0) continue
        for (let sx = xStart; sx < xEnd; sx += 1) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0)
          if (wx <= 0) continue
          const weight = wx * wy
          weightSum += weight
          const at = (sy * sourceWidth + sx) * 4
          const alpha = data[at + 3]
          if (alpha === 0) continue
          const wa = weight * alpha
          alphaSum += wa
          red += data[at] * wa
          green += data[at + 1] * wa
          blue += data[at + 2] * wa
        }
      }
      if (alphaSum <= 0 || weightSum <= 0) continue
      const outAt = (dy * targetWidth + dx) * 4
      out[outAt] = Math.max(0, Math.min(255, Math.round(red / alphaSum)))
      out[outAt + 1] = Math.max(0, Math.min(255, Math.round(green / alphaSum)))
      out[outAt + 2] = Math.max(0, Math.min(255, Math.round(blue / alphaSum)))
      out[outAt + 3] = Math.max(0, Math.min(255, Math.round(alphaSum / weightSum)))
    }
  }
  check()
  return { data: out, width: targetWidth, height: targetHeight, operations }
}

/** Predictable, path-safe relative filename stem: ASCII letters/digits/_/- only. */
export function sanitizeResponsiveStem(rawName: string): string {
  const withoutExtension = rawName.replace(/\.[^./\\]*$/, '')
  const cleaned = withoutExtension
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 48)
    .replace(/[-_]+$/g, '')
  return cleaned === '' ? 'image' : cleaned
}

/** Detect the actual encoded raster type from magic bytes (never trust a Blob.type label). */
export function sniffResponsiveMime(bytes: Uint8Array): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (
    bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return 'image/webp'
  return null
}

function escapeHtmlAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const SAFE_RESPONSIVE_FILE = /^[A-Za-z0-9_-]+-\d+w\.(?:png|jpg|jpeg|webp)$/

/** Builds standalone picture/srcset HTML from actual encoded dimensions and safe relative paths. */
export function buildResponsiveHtml(rawEntries: ResponsiveHtmlEntry[]): string {
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) throw new E('RESP-1001', 'responsive entries required')
  const entries = rawEntries
    .map((entry) => ({ ...entry }))
    .sort((a, b) => a.width - b.width)
  const seenWidths = new Set<number>()
  for (const entry of entries) {
    if (!Number.isInteger(entry.width) || !Number.isInteger(entry.height) || entry.width < 1 || entry.height < 1) {
      throw new E('RESP-1001', 'invalid responsive entry dimensions')
    }
    if (!SAFE_RESPONSIVE_FILE.test(entry.file) || entry.file.includes('/') || entry.file.includes('\\') || entry.file.includes('..')) {
      throw new E('RESP-1001', 'unsafe responsive relative path')
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(entry.mime)) throw new E('RESP-1001', 'invalid responsive MIME')
    if (seenWidths.has(entry.width)) throw new E('RESP-1001', 'duplicate responsive width')
    seenWidths.add(entry.width)
  }
  const largest = entries[entries.length - 1]
  const srcset = entries.map((entry) => `${entry.file} ${entry.width}w`).join(', ')
  const sourceType = escapeHtmlAttribute(largest.mime)
  const imgSrc = escapeHtmlAttribute(largest.file)
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Responsive image set</title></head>',
    '<body>',
    '<picture>',
    `  <source type="${sourceType}" srcset="${escapeHtmlAttribute(srcset)}" sizes="100vw">`,
    `  <img src="${imgSrc}" srcset="${escapeHtmlAttribute(srcset)}" sizes="100vw" width="${largest.width}" height="${largest.height}" alt="" decoding="async">`,
    '</picture>',
    '</body>',
    '</html>',
    '',
  ].join('\n')
}
