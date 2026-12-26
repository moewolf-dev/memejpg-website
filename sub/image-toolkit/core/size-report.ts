import type { ConfigWarning } from './exif'

export type ImageSizeFormat = 'jpeg' | 'png' | 'gif' | 'webp' | 'bmp'

export interface ImageSizeInfo {
  format: ImageSizeFormat
  width: number
  height: number
  mime: string
}

export type SizeReportConfig = Record<string, never>
export const DEFAULT_SIZE_CONFIG: SizeReportConfig = {}

export function normalizeSizeConfig(
  input: unknown,
  base: SizeReportConfig = DEFAULT_SIZE_CONFIG,
): { config: SizeReportConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: { ...base }, warnings }
}

const str = (bytes: Uint8Array, offset: number, length: number): string => {
  let out = ''
  for (let index = 0; index < length; index += 1) out += String.fromCharCode(bytes[offset + index] ?? 0)
  return out
}
const u16be = (bytes: Uint8Array, offset: number): number => ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0)
const u16le = (bytes: Uint8Array, offset: number): number => (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8)
const u32be = (bytes: Uint8Array, offset: number): number =>
  (((bytes[offset] ?? 0) << 24) | ((bytes[offset + 1] ?? 0) << 16) | ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0)) >>> 0
const u32le = (bytes: Uint8Array, offset: number): number =>
  ((bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8) | ((bytes[offset + 2] ?? 0) << 16) | ((bytes[offset + 3] ?? 0) << 24)) >>> 0
const i16le = (bytes: Uint8Array, offset: number): number => {
  const value = u16le(bytes, offset)
  return value & 0x8000 ? value - 0x10000 : value
}
const i32le = (bytes: Uint8Array, offset: number): number => {
  const value = u32le(bytes, offset)
  return value & 0x80000000 ? value - 0x100000000 : value
}

function png(bytes: Uint8Array): ImageSizeInfo | null {
  if (bytes.length < 24 || bytes[0] !== 0x89 || str(bytes, 1, 3) !== 'PNG' || str(bytes, 12, 4) !== 'IHDR') return null
  const width = u32be(bytes, 16)
  const height = u32be(bytes, 20)
  return width > 0 && height > 0 ? { format: 'png', width, height, mime: 'image/png' } : null
}

function gif(bytes: Uint8Array): ImageSizeInfo | null {
  if (bytes.length < 10) return null
  const sig = str(bytes, 0, 6)
  if (sig !== 'GIF87a' && sig !== 'GIF89a') return null
  const width = u16le(bytes, 6)
  const height = u16le(bytes, 8)
  return width > 0 && height > 0 ? { format: 'gif', width, height, mime: 'image/gif' } : null
}

function bmp(bytes: Uint8Array): ImageSizeInfo | null {
  if (bytes.length < 26 || str(bytes, 0, 2) !== 'BM') return null
  const header = u32le(bytes, 14)
  let width: number
  let height: number
  if (header === 12) {
    width = i16le(bytes, 18)
    height = i16le(bytes, 20)
  } else if (header > 12) {
    width = i32le(bytes, 18)
    height = i32le(bytes, 22)
  } else {
    return null
  }
  height = Math.abs(height)
  return width > 0 && height > 0 ? { format: 'bmp', width, height, mime: 'image/bmp' } : null
}

function jpeg(bytes: Uint8Array): ImageSizeInfo | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let offset = 2
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = bytes[offset + 1]
    if (marker === 0xff) {
      offset += 1
      continue
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2
      continue
    }
    if (marker === 0xda || marker === 0xd9) return null
    const length = u16be(bytes, offset + 2)
    if (length < 2) return null
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (length < 7 || offset + 9 > bytes.length) return null
      const height = u16be(bytes, offset + 5)
      const width = u16be(bytes, offset + 7)
      return width > 0 && height > 0 ? { format: 'jpeg', width, height, mime: 'image/jpeg' } : null
    }
    offset += 2 + length
  }
  return null
}

function webp(bytes: Uint8Array): ImageSizeInfo | null {
  if (bytes.length < 30 || str(bytes, 0, 4) !== 'RIFF' || str(bytes, 8, 4) !== 'WEBP') return null
  const end = Math.min(bytes.length, u32le(bytes, 4) + 8)
  let offset = 12
  while (offset + 8 <= end) {
    const type = str(bytes, offset, 4)
    const size = u32le(bytes, offset + 4)
    const data = offset + 8
    if (type === 'VP8 ' && data + 10 <= end && bytes[data + 3] === 0x9d && bytes[data + 4] === 0x01 && bytes[data + 5] === 0x2a) {
      return { format: 'webp', width: u16le(bytes, data + 6) & 0x3fff, height: u16le(bytes, data + 8) & 0x3fff, mime: 'image/webp' }
    }
    if (type === 'VP8L' && data + 5 <= end && bytes[data] === 0x2f) {
      const bits = u32le(bytes, data + 1)
      return { format: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, mime: 'image/webp' }
    }
    if (type === 'VP8X' && data + 10 <= end) {
      return {
        format: 'webp',
        width: ((bytes[data + 4] ?? 0) | ((bytes[data + 5] ?? 0) << 8) | ((bytes[data + 6] ?? 0) << 16)) + 1,
        height: ((bytes[data + 7] ?? 0) | ((bytes[data + 8] ?? 0) << 8) | ((bytes[data + 9] ?? 0) << 16)) + 1,
        mime: 'image/webp',
      }
    }
    offset = data + size + (size & 1)
  }
  return null
}

/** Reads dimensions from image headers only (no full decode). */
export function probeImageSize(bytes: Uint8Array): ImageSizeInfo | null {
  if (bytes.length < 4) return null
  return jpeg(bytes) ?? png(bytes) ?? gif(bytes) ?? webp(bytes) ?? bmp(bytes)
}

export interface SizeReportRow {
  name: string
  format: string
  width: number | null
  height: number | null
  bytes: number
  error?: string
}

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function sizeReportCsv(rows: SizeReportRow[]): string {
  const lines = ['file,format,width,height,bytes,status,error']
  for (const row of rows) {
    lines.push(
      [row.name, row.format, row.width, row.height, row.bytes, row.error ? 'error' : 'ok', row.error ?? '']
        .map(csvCell)
        .join(','),
    )
  }
  return lines.join('\n') + '\n'
}

export function sizeReportJson(rows: SizeReportRow[]): string {
  return JSON.stringify(
    {
      generator: 'MemeJPG Image Size Report',
      exportedAt: new Date().toISOString(),
      note: 'Dimensions and byte counts were read locally in the browser; no image bytes were uploaded.',
      files: rows.map((row) => ({
        name: row.name,
        format: row.format || null,
        width: row.width,
        height: row.height,
        bytes: row.bytes,
        status: row.error ? 'error' : 'ok',
        ...(row.error ? { error: row.error } : {}),
      })),
    },
    null,
    2,
  )
}
