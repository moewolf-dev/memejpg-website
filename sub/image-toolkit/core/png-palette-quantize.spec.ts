import { inflateSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import {
  MAX_PALETTE_COLORS,
  normalizePaletteQuantizeConfig,
  PALETTE_QUANTIZE_SEMANTICS,
  quantizePngPixels,
} from './png-palette-quantize'

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

interface DecodedIndexedPng {
  width: number
  height: number
  bitDepth: number
  colorType: number
  palette: number[][]
  trns: number[] | null
  indices: Uint8Array
  chunks: string[]
}

function decodeIndexedPng(bytes: Uint8Array): DecodedIndexedPng {
  expect(Buffer.from(bytes.subarray(0, 8)).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let palette: number[][] = []
  let trns: number[] | null = null
  const idat: Buffer[] = []
  const chunks: string[] = []
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    const data = Buffer.from(bytes.subarray(offset + 8, offset + 8 + length))
    const crc = view.getUint32(offset + 8 + length)
    expect(crc, `${type} CRC`).toBe(crc32(Buffer.concat([Buffer.from(type), data])))
    chunks.push(type)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
      expect(data[10]).toBe(0)
      expect(data[11]).toBe(0)
      expect(data[12]).toBe(0)
    } else if (type === 'PLTE') {
      const entries: number[][] = []
      for (let i = 0; i < data.length / 3; i += 1) entries.push([data[i * 3], data[i * 3 + 1], data[i * 3 + 2]])
      palette = entries
    } else if (type === 'tRNS') {
      trns = Array.from(data)
    } else if (type === 'IDAT') idat.push(data)
    offset += 12 + length
  }
  const raw = inflateSync(Buffer.concat(idat))
  const indices = new Uint8Array(width * height)
  for (let y = 0; y < height; y += 1) {
    expect(raw[y * (width + 1)]).toBe(0)
    for (let x = 0; x < width; x += 1) indices[y * width + x] = raw[y * (width + 1) + 1 + x]
  }
  return { width, height, bitDepth, colorType, palette, trns, indices, chunks }
}

function decodeRgbaPixels(png: DecodedIndexedPng): number[][] {
  return Array.from(png.indices, (index) => {
    const entry = png.palette[index]
    expect(entry, `palette index ${index}`).toBeDefined()
    return [entry[0], entry[1], entry[2], png.trns?.[index] ?? 255]
  })
}

describe('png-palette-quantize core', () => {
  it('writes a real indexed-color PNG (IHDR type 3), PLTE/tRNS and keeps palette entries <= requested colors', () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255,
      0, 255, 0, 128,
      100, 100, 100, 0,
    ])
    const result = quantizePngPixels(pixels, 3, 1, { colors: 3, transparency: 'keep' })
    const png = decodeIndexedPng(result.bytes)
    expect(png.width).toBe(3)
    expect(png.height).toBe(1)
    expect(png.bitDepth).toBe(8)
    expect(png.colorType).toBe(3)
    expect(png.chunks[0]).toBe('IHDR')
    expect(png.chunks).toContain('PLTE')
    expect(png.chunks).toContain('tRNS')
    expect(png.chunks).not.toContain('tEXt')
    expect(png.palette.length).toBeLessThanOrEqual(3)
    expect(result.paletteEntries).toBe(png.palette.length)
    expect(result.hasTrns).toBe(true)
    expect(result.lossy).toBe(true)
    expect(result.semantics).toBe(PALETTE_QUANTIZE_SEMANTICS)
    const rgba = decodeRgbaPixels(png)
    expect(rgba[0]).toEqual([255, 0, 0, 255])
    expect(Math.abs(rgba[1][1] - 255)).toBeLessThanOrEqual(1)
    expect(Math.abs(rgba[1][3] - 128)).toBeLessThanOrEqual(2)
    expect(rgba[2][3]).toBe(0)
    expect(result.meanAbsError).toBeGreaterThanOrEqual(0)
    expect(result.maxAbsError).toBeGreaterThanOrEqual(0)
  })

  it('supports flatten over white and binary transparency strategies explicitly', () => {
    const flatSource = new Uint8ClampedArray([
      255, 0, 255, 0,
      0, 0, 0, 255,
    ])
    const flat = quantizePngPixels(flatSource, 2, 1, { colors: 2, transparency: 'flatten' })
    const flatPng = decodeIndexedPng(flat.bytes)
    expect(flatPng.colorType).toBe(3)
    expect(flatPng.trns).toBeNull()
    expect(flat.hasTrns).toBe(false)
    const flatRgba = decodeRgbaPixels(flatPng)
    expect(flatRgba[0][0]).toBeGreaterThanOrEqual(250)
    expect(flatRgba[0][1]).toBeGreaterThanOrEqual(250)
    expect(flatRgba[0][2]).toBeGreaterThanOrEqual(250)
    expect(flatRgba[0][3]).toBe(255)
    expect(flatRgba[1]).toEqual([0, 0, 0, 255])

    const binarySource = new Uint8ClampedArray([
      255, 0, 0, 127,
      0, 255, 0, 128,
      0, 0, 255, 255,
    ])
    const binary = quantizePngPixels(binarySource, 3, 1, { colors: 3, transparency: 'binary' })
    const binaryPng = decodeIndexedPng(binary.bytes)
    expect(binaryPng.colorType).toBe(3)
    expect(binaryPng.trns?.[0]).toBe(0)
    expect(binaryPng.palette.length).toBeLessThanOrEqual(3)
    const binaryRgba = decodeRgbaPixels(binaryPng)
    expect(binaryPng.indices[0]).toBe(0)
    expect(binaryRgba[0][3]).toBe(0)
    expect(binaryRgba[1]).toEqual([0, 255, 0, 255])
    expect(binaryRgba[2]).toEqual([0, 0, 255, 255])
  })

  it('keeps decoded output colors bounded by the palette and validates config/limits/cancel', () => {
    const pixels = new Uint8ClampedArray(12 * 4)
    for (let i = 0; i < 12; i += 1) {
      pixels.set([(i * 37) % 256, (i * 73) % 256, (i * 109) % 256, 255], i * 4)
    }
    const result = quantizePngPixels(pixels, 4, 3, { colors: 4, transparency: 'flatten' })
    const png = decodeIndexedPng(result.bytes)
    expect(png.colorType).toBe(3)
    expect(png.palette.length).toBeLessThanOrEqual(4)
    expect(new Set(png.indices).size).toBeLessThanOrEqual(4)
    expect(result.paletteEntries).toBeLessThanOrEqual(4)
    expect(normalizePaletteQuantizeConfig({ colors: 1, transparency: 'bad' })).toEqual({
      config: { colors: 64, transparency: 'keep' },
      warnings: [
        { field: 'colors', reason: 'expected-integer-2-256' },
        { field: 'transparency', reason: 'expected-keep-binary-or-flatten' },
      ],
    })
    expect(MAX_PALETTE_COLORS).toBe(256)
    expect(() => quantizePngPixels(pixels, 4, 3, { colors: 1 })).toThrowError(/colors/)
    expect(() => quantizePngPixels(pixels, 0, 3, {})).toThrowError(/invalid dimensions/)
    expect(() => quantizePngPixels(new Uint8ClampedArray(4097 * 4), 4097, 1, {})).toThrowError(/pixel limit/)
    expect(() => quantizePngPixels(pixels, 4, 3, { colors: 4 }, { shouldCancel: () => true })).toThrowError(/cancelled/)
  })
})
