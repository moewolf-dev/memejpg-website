import { ToolkitError } from './errors'
import type { ConfigWarning } from './exif'
import { parseImageMetadata } from './exif'
import { parseSvgColor, rgbaToHex } from './svg-static'

export const MAX_DATESTAMP_INPUT_BYTES = 64 * 1024 * 1024
export const MAX_DATESTAMP_OUTPUT_BYTES = 32 * 1024 * 1024
export const MAX_DATESTAMP_EDGE = 4096
export const MAX_DATESTAMP_PIXELS = 4_000_000
export const MIN_DATESTAMP_FONT = 8
export const MAX_DATESTAMP_FONT = 128
export const MIN_DATESTAMP_OPACITY = 10
export const MAX_DATESTAMP_OPACITY = 100
export const MIN_DATESTAMP_QUALITY = 50
export const MAX_DATESTAMP_QUALITY = 100
export const DATESTAMP_POSITIONS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const
export type DateStampPosition = (typeof DATESTAMP_POSITIONS)[number]

/** 3x5 bitmap glyphs for the date stamp alphabet only (digits, hyphen). */
const GLYPHS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  '-': ['000', '000', '111', '000', '000'],
}
const GLYPH_WIDTH = 3
const GLYPH_HEIGHT = 5

export const DATESTAMP_SEMANTICS =
  'independent local photo date-stamp pipeline: reads only real JPEG EXIF DateTimeOriginal with strict YYYY:MM:DD HH:MM:SS calendar validation (no CaptureDate/DateTime fallback, no file mtime, no current-date guessing and no timezone conversion), applies EXIF Orientation 1..8 to pixels before stamping, renders the calendar date YYYY-MM-DD with a built-in 3x5 bitmap font (white fill on black outline, configurable color/opacity/font size/position), requires an explicitly confirmed manual YYYY-MM-DD fallback for missing or invalid EXIF dates (never silently guesses), strips all EXIF/XMP/IPTC/ICC/comment metadata by canvas re-encoding to JPEG and segment filtering, produces real per-file JPEG pixels and unique names for ZIP downloads; input JPEG only, limits 64 MiB each / 4096 px edge / 4,000,000 pixels / 20 files; not a generic text watermark and not a rename tool'

export interface DateStampConfig {
  position: DateStampPosition
  fontSize: number
  color: string
  opacity: number
  quality: number
  manualDate: string
  confirmManualDate: boolean
}

export const DEFAULT_DATESTAMP_CONFIG: DateStampConfig = {
  position: 'bottom-right',
  fontSize: 24,
  color: '#ffffff',
  opacity: 85,
  quality: 92,
  manualDate: '',
  confirmManualDate: false,
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

interface DateParts {
  year: number
  month: number
  day: number
}

function daysInMonth(year: number, month: number): number {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const table = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return table[month - 1] ?? 0
}

function validDateParts(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false
  if (year < 1000 || year > 9999) return false
  if (month < 1 || month > 12) return false
  if (day < 1 || day > daysInMonth(year, month)) return false
  return true
}

function formatDate(parts: DateParts): string {
  return `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
}

/** Strict EXIF DateTimeOriginal parser; no timezone or date guessing. */
export function parseExifDateTime(raw: string): { date: string; raw: string } | null {
  const value = raw.trim()
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6])
  if (!validDateParts(year, month, day)) return null
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return null
  return { date: formatDate({ year, month, day }), raw: value }
}

/** Strict manual fallback date parser accepting YYYY-MM-DD (also normalizes YYYY:MM:DD). */
export function parseManualDate(raw: string): string | null {
  const value = raw.trim()
  const match = /^(\d{4})[-:](\d{2})[-:](\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!validDateParts(year, month, day)) return null
  return formatDate({ year, month, day })
}

export interface DateStampExifInfo {
  format: 'jpeg' | 'unsupported'
  width: number | null
  height: number | null
  orientation: number
  hasExif: boolean
  rawDate: string | null
  dateStatus: 'valid' | 'missing' | 'invalid'
  date: string | null
  reason: string | null
}

export function sniffJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
}

export function parseDateStampExif(bytes: Uint8Array): DateStampExifInfo {
  if (!sniffJpeg(bytes)) {
    return { format: 'unsupported', width: null, height: null, orientation: 1, hasExif: false, rawDate: null, dateStatus: 'missing', date: null, reason: 'not-jpeg' }
  }
  const meta = parseImageMetadata(bytes)
  const orientation = meta.orientation && meta.orientation >= 1 && meta.orientation <= 8 ? meta.orientation : 1
  const tag = meta.tags.find((entry) => entry.group === 'EXIF' && entry.key === 'DateTimeOriginal')
  const rawDate = tag ? tag.value : null
  if (rawDate === null || rawDate === '') {
    return {
      format: 'jpeg',
      width: meta.width,
      height: meta.height,
      orientation,
      hasExif: meta.hasExif,
      rawDate: rawDate === '' ? '' : null,
      dateStatus: rawDate === '' ? 'invalid' : 'missing',
      date: null,
      reason: rawDate === '' ? 'empty-date' : 'no-datetimeoriginal',
    }
  }
  const parsed = parseExifDateTime(rawDate)
  if (!parsed) {
    return {
      format: 'jpeg',
      width: meta.width,
      height: meta.height,
      orientation,
      hasExif: meta.hasExif,
      rawDate,
      dateStatus: 'invalid',
      date: null,
      reason: 'invalid-date-format-or-calendar',
    }
  }
  return {
    format: 'jpeg',
    width: meta.width,
    height: meta.height,
    orientation,
    hasExif: meta.hasExif,
    rawDate,
    dateStatus: 'valid',
    date: parsed.date,
    reason: null,
  }
}

export function resolveDateStampDate(
  exif: DateStampExifInfo,
  config: DateStampConfig,
): { shownDate: string; dateSource: 'exif' | 'manual-confirmed' } {
  if (exif.dateStatus === 'valid' && exif.date) return { shownDate: exif.date, dateSource: 'exif' }
  const manual = config.manualDate ? parseManualDate(config.manualDate) : null
  if (!config.confirmManualDate || !manual) {
    const reason = exif.dateStatus === 'invalid' ? 'invalid DateTimeOriginal' : 'missing DateTimeOriginal'
    throw new ToolkitError('DATESTAMP-1008', `${reason}; enter a manual YYYY-MM-DD date and explicitly confirm fallback`)
  }
  return { shownDate: manual, dateSource: 'manual-confirmed' }
}

export function normalizeDateStampConfig(
  input: unknown,
  base: DateStampConfig = DEFAULT_DATESTAMP_CONFIG,
): { config: DateStampConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.position !== undefined) {
    if ((DATESTAMP_POSITIONS as readonly string[]).includes(String(patch.position))) config.position = patch.position as DateStampPosition
    else warnings.push({ field: 'position', reason: 'expected-known-position' })
  }
  if (patch.fontSize !== undefined) {
    const value = toNumber(patch.fontSize)
    if (Number.isInteger(value) && value >= MIN_DATESTAMP_FONT && value <= MAX_DATESTAMP_FONT) config.fontSize = value
    else warnings.push({ field: 'fontSize', reason: `expected-integer-${MIN_DATESTAMP_FONT}-${MAX_DATESTAMP_FONT}` })
  }
  if (patch.color !== undefined) {
    const raw = typeof patch.color === 'string' ? patch.color.trim() : ''
    const color = /^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?$/.test(raw) ? parseSvgColor(raw) : undefined
    if (color) config.color = rgbaToHex(color)
    else warnings.push({ field: 'color', reason: 'expected-hex-color' })
  }
  if (patch.opacity !== undefined) {
    const value = toNumber(patch.opacity)
    if (Number.isInteger(value) && value >= MIN_DATESTAMP_OPACITY && value <= MAX_DATESTAMP_OPACITY) config.opacity = value
    else warnings.push({ field: 'opacity', reason: `expected-integer-${MIN_DATESTAMP_OPACITY}-${MAX_DATESTAMP_OPACITY}` })
  }
  if (patch.quality !== undefined) {
    const value = toNumber(patch.quality)
    if (Number.isInteger(value) && value >= MIN_DATESTAMP_QUALITY && value <= MAX_DATESTAMP_QUALITY) config.quality = value
    else warnings.push({ field: 'quality', reason: `expected-integer-${MIN_DATESTAMP_QUALITY}-${MAX_DATESTAMP_QUALITY}` })
  }
  if (patch.manualDate !== undefined) {
    if (typeof patch.manualDate !== 'string') warnings.push({ field: 'manualDate', reason: 'expected-date-YYYY-MM-DD' })
    else if (patch.manualDate.trim() === '') config.manualDate = ''
    else {
      const parsed = parseManualDate(patch.manualDate)
      if (parsed) config.manualDate = parsed
      else warnings.push({ field: 'manualDate', reason: 'expected-date-YYYY-MM-DD' })
    }
  }
  if (patch.confirmManualDate !== undefined) {
    if (typeof patch.confirmManualDate === 'boolean') config.confirmManualDate = patch.confirmManualDate
    else warnings.push({ field: 'confirmManualDate', reason: 'expected-boolean' })
  }
  return { config, warnings }
}

export function parseDateStampConfig(input: unknown): DateStampConfig {
  if (input == null) return { ...DEFAULT_DATESTAMP_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new ToolkitError('DATESTAMP-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: DateStampConfig = { ...DEFAULT_DATESTAMP_CONFIG }
  if (patch.position !== undefined) {
    if (!(DATESTAMP_POSITIONS as readonly string[]).includes(String(patch.position))) {
      throw new ToolkitError('DATESTAMP-1001', 'position must be top-left, top-right, bottom-left or bottom-right')
    }
    config.position = patch.position as DateStampPosition
  }
  if (patch.fontSize !== undefined) {
    const value = toNumber(patch.fontSize)
    if (!Number.isInteger(value) || value < MIN_DATESTAMP_FONT || value > MAX_DATESTAMP_FONT) {
      throw new ToolkitError('DATESTAMP-1001', `fontSize must be an integer ${MIN_DATESTAMP_FONT}..${MAX_DATESTAMP_FONT}`)
    }
    config.fontSize = value
  }
  if (patch.color !== undefined) {
    const raw = typeof patch.color === 'string' ? patch.color.trim() : ''
    const color = /^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?$/.test(raw) ? parseSvgColor(raw) : undefined
    if (!color) throw new ToolkitError('DATESTAMP-1001', 'color must be a hex color')
    config.color = rgbaToHex(color)
  }
  if (patch.opacity !== undefined) {
    const value = toNumber(patch.opacity)
    if (!Number.isInteger(value) || value < MIN_DATESTAMP_OPACITY || value > MAX_DATESTAMP_OPACITY) {
      throw new ToolkitError('DATESTAMP-1001', `opacity must be an integer ${MIN_DATESTAMP_OPACITY}..${MAX_DATESTAMP_OPACITY}`)
    }
    config.opacity = value
  }
  if (patch.quality !== undefined) {
    const value = toNumber(patch.quality)
    if (!Number.isInteger(value) || value < MIN_DATESTAMP_QUALITY || value > MAX_DATESTAMP_QUALITY) {
      throw new ToolkitError('DATESTAMP-1001', `quality must be an integer ${MIN_DATESTAMP_QUALITY}..${MAX_DATESTAMP_QUALITY}`)
    }
    config.quality = value
  }
  if (patch.manualDate !== undefined) {
    if (typeof patch.manualDate !== 'string') throw new ToolkitError('DATESTAMP-1001', 'manualDate must be YYYY-MM-DD')
    if (patch.manualDate.trim() !== '') {
      const parsed = parseManualDate(patch.manualDate)
      if (!parsed) throw new ToolkitError('DATESTAMP-1001', 'manualDate must be a valid YYYY-MM-DD calendar date')
      config.manualDate = parsed
    }
  }
  if (patch.confirmManualDate !== undefined) {
    if (typeof patch.confirmManualDate !== 'boolean') throw new ToolkitError('DATESTAMP-1001', 'confirmManualDate must be a boolean')
    config.confirmManualDate = patch.confirmManualDate
  }
  return config
}

export interface DateStampBox {
  x: number
  y: number
  width: number
  height: number
}

export interface DateStampLayout {
  text: string
  scale: number
  spacing: number
  margin: number
  outlineRadius: number
  bbox: DateStampBox
}

export function computeDateStampLayout(width: number, height: number, text: string, config: Pick<DateStampConfig, 'position' | 'fontSize'>): DateStampLayout | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return null
  const margin = Math.max(1, Math.round(Math.min(width, height) * 0.04))
  const maxWidth = width - margin * 2
  const maxHeight = height - margin * 2
  if (maxWidth < 1 || maxHeight < 1) return null
  let spacing = 1
  let baseWidth = text.length * GLYPH_WIDTH + Math.max(0, text.length - 1) * spacing
  let scale = Math.max(1, Math.round(config.fontSize / GLYPH_HEIGHT))
  const fits = () => baseWidth * scale <= maxWidth && GLYPH_HEIGHT * scale <= maxHeight
  while (scale > 1 && !fits()) scale -= 1
  if (!fits() && spacing === 1) {
    spacing = 0
    baseWidth = text.length * GLYPH_WIDTH
    if (!fits()) scale = 1
  }
  if (!fits()) return null
  const textWidth = baseWidth * scale
  const textHeight = GLYPH_HEIGHT * scale
  let x = margin
  let y = margin
  if (config.position === 'top-right' || config.position === 'bottom-right') x = width - margin - textWidth
  if (config.position === 'bottom-left' || config.position === 'bottom-right') y = height - margin - textHeight
  x = Math.max(0, Math.min(width - textWidth, x))
  y = Math.max(0, Math.min(height - textHeight, y))
  const outlineRadius = Math.max(1, Math.min(3, Math.round(scale / 2)))
  return {
    text,
    scale,
    spacing,
    margin,
    outlineRadius,
    bbox: { x, y, width: textWidth, height: textHeight },
  }
}

export interface DateStampReport {
  dateSource: 'exif' | 'manual-confirmed'
  exifDate: string | null
  exifStatus: 'valid' | 'missing' | 'invalid'
  shownDate: string
  orientation: number
  rotated: boolean
  position: DateStampPosition
  fontSize: number
  color: string
  opacity: number
  quality: number
  bbox: DateStampBox
  glyphScale: number
  spacing: number
  outlineRadius: number
  stampedPixels: number
  outlinePixels: number
  changedPixels: number
  metadataRemoved: boolean
  metadataSegmentsRemoved: number
  outputWidth: number
  outputHeight: number
  outputBytes: number
  semantics: string
}

export interface DateStampRasterReport {
  bbox: DateStampBox
  glyphScale: number
  spacing: number
  outlineRadius: number
  stampedPixels: number
  outlinePixels: number
  changedPixels: number
}

function blendPixel(data: Uint8Array, offset: number, r: number, g: number, b: number, alpha: number): void {
  if (alpha <= 0) return
  if (alpha >= 1) {
    data[offset] = r
    data[offset + 1] = g
    data[offset + 2] = b
    data[offset + 3] = 255
    return
  }
  const da = data[offset + 3] / 255
  const outA = alpha + da * (1 - alpha)
  if (outA <= 0) return
  const dr = data[offset]
  const dg = data[offset + 1]
  const db = data[offset + 2]
  const weight = da * (1 - alpha)
  data[offset] = Math.round((r * alpha + dr * weight) / outA)
  data[offset + 1] = Math.round((g * alpha + dg * weight) / outA)
  data[offset + 2] = Math.round((b * alpha + db * weight) / outA)
  data[offset + 3] = Math.round(outA * 255)
}

/** Stamps date text onto a copy of straight RGBA pixels. */
export function stampDateOnRgba(
  pixels: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  text: string,
  rawConfig: unknown,
): { data: Uint8Array; report: DateStampRasterReport } {
  const config = parseDateStampConfig(rawConfig)
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new ToolkitError('DATESTAMP-1002', 'invalid pixel dimensions')
  }
  if (width > MAX_DATESTAMP_EDGE || height > MAX_DATESTAMP_EDGE || width * height > MAX_DATESTAMP_PIXELS) {
    throw new ToolkitError('DATESTAMP-1004', `image exceeds ${MAX_DATESTAMP_EDGE}px edge or ${MAX_DATESTAMP_PIXELS} pixels`)
  }
  if (pixels.length < width * height * 4) throw new ToolkitError('DATESTAMP-1002', 'pixel buffer is too short')
  if (!/^[0-9-]+$/.test(text) || [...text].some((char) => !GLYPHS[char])) {
    throw new ToolkitError('DATESTAMP-1001', 'date stamp text supports only digits and hyphen')
  }
  const layout = computeDateStampLayout(width, height, text, config)
  if (!layout) throw new ToolkitError('DATESTAMP-1004', 'image is too small for the date stamp text')
  const data = new Uint8Array(pixels.length)
  data.set(pixels)
  const { bbox, scale, spacing, outlineRadius } = layout
  const baseWidth = text.length * GLYPH_WIDTH + Math.max(0, text.length - 1) * spacing
  const fillMask = new Uint8Array(baseWidth * GLYPH_HEIGHT)
  for (let charIndex = 0; charIndex < text.length; charIndex += 1) {
    const rows = GLYPHS[text[charIndex]]
    if (!rows) throw new ToolkitError('DATESTAMP-1001', `unsupported date stamp character ${text[charIndex]}`)
    const originX = charIndex * (GLYPH_WIDTH + spacing)
    for (let row = 0; row < GLYPH_HEIGHT; row += 1) {
      for (let col = 0; col < GLYPH_WIDTH; col += 1) {
        if (rows[row][col] === '1') fillMask[row * baseWidth + originX + col] = 1
      }
    }
  }
  const outlineW = baseWidth + outlineRadius * 2
  const outlineH = GLYPH_HEIGHT + outlineRadius * 2
  const outlineMask = new Uint8Array(outlineW * outlineH)
  const r2 = outlineRadius * outlineRadius + 0.5
  for (let row = 0; row < GLYPH_HEIGHT; row += 1) {
    for (let col = 0; col < baseWidth; col += 1) {
      if (!fillMask[row * baseWidth + col]) continue
      for (let dy = -outlineRadius; dy <= outlineRadius; dy += 1) {
        for (let dx = -outlineRadius; dx <= outlineRadius; dx += 1) {
          if (dx * dx + dy * dy > r2) continue
          const ox = col + outlineRadius + dx
          const oy = row + outlineRadius + dy
          if (ox >= 0 && ox < outlineW && oy >= 0 && oy < outlineH) outlineMask[oy * outlineW + ox] = 1
        }
      }
    }
  }
  const fillColor = parseSvgColor(config.color) ?? { r: 255, g: 255, b: 255, a: 1 }
  const opacity = config.opacity / 100
  const outlineAlpha = opacity * 0.9
  let stampedPixels = 0
  let outlinePixels = 0
  const changed = new Set<number>()
  const composite = (x: number, y: number, r: number, g: number, b: number, alpha: number): void => {
    if (x < 0 || x >= width || y < 0 || y >= height) return
    const offset = (y * width + x) * 4
    const before = [data[offset], data[offset + 1], data[offset + 2], data[offset + 3]]
    blendPixel(data, offset, r, g, b, alpha)
    if (before[0] !== data[offset] || before[1] !== data[offset + 1] || before[2] !== data[offset + 2] || before[3] !== data[offset + 3]) {
      changed.add(offset)
    }
  }
  const outlineOriginX = bbox.x - outlineRadius * scale
  const outlineOriginY = bbox.y - outlineRadius * scale
  for (let oy = 0; oy < outlineH; oy += 1) {
    for (let ox = 0; ox < outlineW; ox += 1) {
      if (!outlineMask[oy * outlineW + ox]) continue
      const baseX = outlineOriginX + ox * scale
      const baseY = outlineOriginY + oy * scale
      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          const px = baseX + sx
          const py = baseY + sy
          if (px >= 0 && px < width && py >= 0 && py < height) {
            const offset = (py * width + px) * 4
            const before = [data[offset], data[offset + 1], data[offset + 2], data[offset + 3]]
            blendPixel(data, offset, 0, 0, 0, outlineAlpha)
            if (before[0] !== data[offset] || before[1] !== data[offset + 1] || before[2] !== data[offset + 2] || before[3] !== data[offset + 3]) changed.add(offset)
            outlinePixels += 1
          }
        }
      }
    }
  }
  for (let row = 0; row < GLYPH_HEIGHT; row += 1) {
    for (let col = 0; col < baseWidth; col += 1) {
      if (!fillMask[row * baseWidth + col]) continue
      const baseX = bbox.x + col * scale
      const baseY = bbox.y + row * scale
      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          const px = baseX + sx
          const py = baseY + sy
          if (px >= 0 && px < width && py >= 0 && py < height) {
            composite(px, py, fillColor.r, fillColor.g, fillColor.b, opacity)
            stampedPixels += 1
          }
        }
      }
    }
  }
  return {
    data,
    report: {
      bbox,
      glyphScale: scale,
      spacing,
      outlineRadius,
      stampedPixels,
      outlinePixels,
      changedPixels: changed.size,
    },
  }
}
