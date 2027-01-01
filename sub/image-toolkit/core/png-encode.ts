import { zlibSync } from 'fflate'

const SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let c = i
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function u32(value: number): Uint8Array {
  return Uint8Array.from([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff])
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = Uint8Array.from(type, (char) => char.charCodeAt(0))
  const body = new Uint8Array(typeBytes.length + data.length)
  body.set(typeBytes, 0)
  body.set(data, typeBytes.length)
  const out = new Uint8Array(12 + data.length)
  out.set(u32(data.length), 0)
  out.set(body, 4)
  out.set(u32(crc32(body)), 8 + data.length)
  return out
}

function concat(parts: Uint8Array[]): Uint8Array {
  let total = 0
  for (const part of parts) total += part.length
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function ihdr(width: number, height: number, colorType: 3 | 6): Uint8Array {
  return Uint8Array.from([
    (width >>> 24) & 0xff, (width >>> 16) & 0xff, (width >>> 8) & 0xff, width & 0xff,
    (height >>> 24) & 0xff, (height >>> 16) & 0xff, (height >>> 8) & 0xff, height & 0xff,
    8, colorType, 0, 0, 0,
  ])
}

export interface PngPaletteEntry { r: number; g: number; b: number; a?: number }

/** Encode a real indexed PNG (color type 3, 8-bit indices) with PLTE and optional tRNS. */
export function encodeIndexedPng(
  width: number,
  height: number,
  indices: Uint8Array | Uint8ClampedArray,
  palette: PngPaletteEntry[],
  level: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 6,
): Uint8Array {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('invalid indexed PNG dimensions')
  if (palette.length < 1 || palette.length > 256) throw new Error('indexed PNG palette must contain 1..256 entries')
  if (indices.length < width * height) throw new Error('indexed PNG pixel buffer is too short')
  const plte = new Uint8Array(palette.length * 3)
  const trns = new Uint8Array(palette.length)
  let hasAlpha = false
  for (let i = 0; i < palette.length; i += 1) {
    const entry = palette[i]
    plte[i * 3] = entry.r & 0xff
    plte[i * 3 + 1] = entry.g & 0xff
    plte[i * 3 + 2] = entry.b & 0xff
    const alpha = entry.a === undefined ? 255 : Math.max(0, Math.min(255, Math.round(entry.a)))
    trns[i] = alpha
    if (alpha < 255) hasAlpha = true
  }
  const raw = new Uint8Array((width + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const row = y * (width + 1)
    raw[row] = 0
    for (let x = 0; x < width; x += 1) {
      const index = indices[y * width + x]
      if (index >= palette.length) throw new Error('indexed PNG palette index out of range')
      raw[row + 1 + x] = index
    }
  }
  const parts: Uint8Array[] = [
    SIGNATURE,
    chunk('IHDR', ihdr(width, height, 3)),
    chunk('PLTE', plte),
  ]
  if (hasAlpha) parts.push(chunk('tRNS', trns))
  parts.push(chunk('IDAT', zlibSync(raw, { level })), chunk('IEND', new Uint8Array(0)))
  return concat(parts)
}

/** Encode an opaque/alpha truecolor RGBA PNG (color type 6, 8-bit) with no metadata. */
export function encodeRgbaPng(
  width: number,
  height: number,
  data: Uint8Array | Uint8ClampedArray,
  level: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 6,
): Uint8Array {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('invalid RGBA PNG dimensions')
  if (data.length < width * height * 4) throw new Error('RGBA PNG pixel buffer is too short')
  const stride = width * 4
  const raw = new Uint8Array((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1)
  }
  return concat([
    SIGNATURE,
    chunk('IHDR', ihdr(width, height, 6)),
    chunk('IDAT', zlibSync(raw, { level })),
    chunk('IEND', new Uint8Array(0)),
  ])
}
