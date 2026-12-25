/**
 * Small, allocation-free metadata readers for the common raster formats.
 *
 * Their only job is to give the renderer exact source dimensions without first
 * decoding a 100 MP photo. AVIF/SVG or malformed files fall back to a browser
 * probe in `browser/metadata.ts`.
 */

export type InputFormat = 'png' | 'jpeg' | 'webp' | 'gif' | 'apng' | 'avif' | 'bmp' | 'svg' | 'unknown'

export interface ImageMetadata {
  format: InputFormat
  width: number
  height: number
  orientation: number
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let value = ''
  for (let index = 0; index < length && offset + index < bytes.length; index += 1) {
    value += String.fromCharCode(bytes[offset + index])
  }
  return value
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte)
}

function u16be(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function u16le(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8)
}

function u32be(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
}

function isApng(bytes: Uint8Array): boolean {
  let offset = 8
  while (offset + 8 <= bytes.length) {
    const length = u32be(bytes, offset)
    const type = ascii(bytes, offset + 4, 4)
    if (type === 'acTL') return true
    if (type === 'IDAT' || type === 'IEND') return false
    if (length > bytes.length) return false
    offset += 12 + length
  }
  return false
}

export function sniffFormat(bytes: Uint8Array): InputFormat {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return isApng(bytes) ? 'apng' : 'png'
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg'
  if (ascii(bytes, 0, 4) === 'GIF8') return 'gif'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp'
  if (startsWith(bytes, [0x42, 0x4d])) return 'bmp'
  if (ascii(bytes, 4, 4) === 'ftyp' && /^(avif|avis)$/i.test(ascii(bytes, 8, 4))) return 'avif'
  const text = ascii(bytes, 0, Math.min(bytes.length, 4096)).trimStart().toLowerCase()
  if (text.startsWith('<svg') || text.startsWith('<?xml') || text.startsWith('<!doctype svg')) {
    if (text.includes('<svg')) return 'svg'
  }
  return 'unknown'
}

export function jpegOrientation(bytes: Uint8Array): number {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1
  let offset = 2
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return 1
    let marker = bytes[offset + 1]
    while (marker === 0xff && offset + 2 < bytes.length) {
      offset += 1
      marker = bytes[offset + 1]
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    if (marker === 0xda || marker === 0xd9) return 1
    if (offset + 4 > bytes.length) return 1
    const segmentLength = u16be(bytes, offset + 2)
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) return 1
    if (marker === 0xe1) {
      const payload = offset + 4
      if (ascii(bytes, payload, 6) === 'Exif\u0000\u0000') {
        const tiff = payload + 6
        const orientation = readOrientation(bytes, tiff)
        if (orientation > 1 && orientation <= 8) return orientation
      }
    }
    offset += 2 + segmentLength
  }
  return 1
}

function readOrientation(bytes: Uint8Array, tiff: number): number {
  if (tiff + 8 > bytes.length) return 1
  const little = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49
  const big = bytes[tiff] === 0x4d && bytes[tiff + 1] === 0x4d
  if (!little && !big) return 1
  const read16 = (offset: number) => (little ? u16le(bytes, offset) : u16be(bytes, offset))
  const read32 = (offset: number) => (little ? u32le(bytes, offset) : u32be(bytes, offset))
  if (read16(tiff + 2) !== 42) return 1
  const ifd = tiff + read32(tiff + 4)
  if (ifd + 2 > bytes.length) return 1
  const entries = read16(ifd)
  for (let index = 0; index < entries; index += 1) {
    const entry = ifd + 2 + index * 12
    if (entry + 12 > bytes.length) return 1
    if (read16(entry) === 0x0112) {
      return read16(entry + 8) || 1
    }
  }
  return 1
}

function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  let offset = 2
  while (offset + 9 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null
    let marker = bytes[offset + 1]
    while (marker === 0xff && offset + 2 < bytes.length) {
      offset += 1
      marker = bytes[offset + 1]
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    if (marker === 0xda || marker === 0xd9) return null
    if (offset + 4 > bytes.length) return null
    const segmentLength = u16be(bytes, offset + 2)
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) return null
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isSof) {
      return { height: u16be(bytes, offset + 5), width: u16be(bytes, offset + 7) }
    }
    offset += 2 + segmentLength
  }
  return null
}

function webpSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 30) return null
  const chunk = ascii(bytes, 12, 4)
  if (chunk === 'VP8X') {
    if (bytes.length < 30) return null
    const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16))
    const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16))
    return { width, height }
  }
  if (chunk === 'VP8 ') return { width: u16le(bytes, 26) & 0x3fff, height: u16le(bytes, 28) & 0x3fff }
  if (chunk === 'VP8L') {
    const bits = u32le(bytes, 21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  return null
}

export function readRasterMetadata(bytes: Uint8Array): ImageMetadata | null {
  const format = sniffFormat(bytes)
  let size: { width: number; height: number } | null = null
  let orientation = 1

  if (format === 'png' || format === 'apng') {
    if (bytes.length >= 24) size = { width: u32be(bytes, 16), height: u32be(bytes, 20) }
  } else if (format === 'jpeg') {
    size = jpegSize(bytes)
    orientation = jpegOrientation(bytes)
  } else if (format === 'gif') {
    if (bytes.length >= 10) size = { width: u16le(bytes, 6), height: u16le(bytes, 8) }
  } else if (format === 'bmp') {
    if (bytes.length >= 26) {
      const dib = u32le(bytes, 14)
      if (dib === 12) size = { width: u16le(bytes, 18), height: u16le(bytes, 20) }
      else size = { width: u32le(bytes, 18), height: Math.abs(u32le(bytes, 22)) }
    }
  } else if (format === 'webp') {
    size = webpSize(bytes)
  }

  if (!size || size.width < 1 || size.height < 1) return null
  const swaps = orientation >= 5 && orientation <= 8
  return {
    format,
    width: swaps ? size.height : size.width,
    height: swaps ? size.width : size.height,
    orientation,
  }
}
