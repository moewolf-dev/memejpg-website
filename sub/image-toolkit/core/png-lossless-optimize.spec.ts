import { deflateSync, inflateSync } from 'node:zlib'

import { zlibSync } from 'fflate'
import { describe, expect, it } from 'vitest'

import {
  optimizePngLossless,
  PNG_LOSSLESS_OPTIMIZE_SEMANTICS,
} from './png-lossless-optimize'

const SIG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}
function u32be(value: number): number[] {
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = Uint8Array.from(type, (c) => c.charCodeAt(0))
  const body = new Uint8Array(4 + data.length)
  body.set(typeBytes)
  body.set(data, 4)
  const out = new Uint8Array(12 + data.length)
  out.set(u32be(data.length), 0)
  out.set(body, 4)
  out.set(u32be(crc32(body)), 8 + data.length)
  return out
}
function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}
function ihdr(width: number, height: number, colorType: number, bitDepth = 8, interlace = 0, compression = 0, filter = 0): Uint8Array {
  return Uint8Array.from([
    ...u32be(width), ...u32be(height), bitDepth, colorType, compression, filter, interlace,
  ])
}
function rawRows(width: number, height: number, channels: number, pixels: number[][], filter = 0): Uint8Array {
  const stride = width * channels
  const raw = new Uint8Array(height * (stride + 1))
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = filter
    for (let x = 0; x < stride; x += 1) raw[y * (stride + 1) + 1 + x] = pixels[y * width + Math.floor(x / channels)][x % channels]
  }
  return raw
}
function buildPng(options: {
  width: number
  height: number
  channels: 3 | 4
  colorType?: number
  pixels: number[][]
  raw?: Uint8Array
  level?: number
  before?: Array<[string, Uint8Array]>
  after?: Array<[string, Uint8Array]>
  splitIdat?: number
  ihdrOverride?: Uint8Array
}): Uint8Array {
  const colorType = options.colorType ?? (options.channels === 4 ? 6 : 2)
  const raw = options.raw ?? rawRows(options.width, options.height, options.channels, options.pixels)
  const compressed = deflateSync(Buffer.from(raw), { level: options.level ?? 0 })
  const idatParts: Uint8Array[] = []
  const split = options.splitIdat ?? 1
  if (split > 1) {
    const size = Math.ceil(compressed.length / split)
    for (let i = 0; i < compressed.length; i += size) idatParts.push(Uint8Array.from(compressed.subarray(i, i + size)))
    while (idatParts.length < split) idatParts.push(new Uint8Array(0))
  } else idatParts.push(Uint8Array.from(compressed))
  return concat([
    SIG,
    chunk('IHDR', options.ihdrOverride ?? ihdr(options.width, options.height, colorType)),
    ...(options.before ?? []).map(([type, data]) => chunk(type, data)),
    ...idatParts.map((part) => chunk('IDAT', part)),
    ...(options.after ?? []).map(([type, data]) => chunk(type, data)),
    chunk('IEND', new Uint8Array(0)),
  ])
}

interface ChunkInfo { type: string; raw: Uint8Array; data: Uint8Array }
function readChunks(bytes: Uint8Array): ChunkInfo[] {
  const chunks: ChunkInfo[] = []
  let offset = 8
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    const raw = bytes.subarray(offset, offset + 12 + length)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    expect(view.getUint32(offset + 8 + length)).toBe(crc32(bytes.subarray(offset + 4, offset + 8 + length)))
    chunks.push({ type, raw, data })
    offset += 12 + length
  }
  return chunks
}
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}
function independentDecode(bytes: Uint8Array): { width: number; height: number; colorType: number; pixels: number[]; filters: number[]; chunks: string[] } {
  const chunks = readChunks(bytes)
  const ihdrData = chunks.find((c) => c.type === 'IHDR')!.data
  const view = new DataView(ihdrData.buffer, ihdrData.byteOffset, ihdrData.byteLength)
  const width = view.getUint32(0)
  const height = view.getUint32(4)
  const colorType = ihdrData[9]
  const channels = colorType === 6 ? 4 : 3
  const stride = width * channels
  const idat = concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data))
  const raw = Uint8Array.from(inflateSync(Buffer.from(idat)))
  const pixels = new Array<number>(width * height * channels)
  const filters: number[] = []
  let previous = new Uint8Array(stride)
  for (let y = 0; y < height; y += 1) {
    const row = y * (stride + 1)
    const type = raw[row]
    filters.push(type)
    const current = new Uint8Array(stride)
    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? current[x - channels] : 0
      const up = previous[x]
      const upLeft = x >= channels ? previous[x - channels] : 0
      const predictor = type === 0 ? 0 : type === 1 ? left : type === 2 ? up : type === 3 ? (left + up) >> 1 : paeth(left, up, upLeft)
      current[x] = (raw[row + 1 + x] + predictor) & 255
    }
    for (let x = 0; x < stride; x += 1) pixels[y * stride + x] = current[x]
    previous = current
  }
  return { width, height, colorType, pixels, filters, chunks: chunks.map((c) => c.type) }
}

function expectCode(run: () => unknown, code: string): void {
  try {
    run()
  } catch (error) {
    expect((error as { code?: string }).code).toBe(code)
    return
  }
  throw new Error(`expected ToolkitError ${code}`)
}

describe('png-lossless-optimize core', () => {
  it('counts IHDR and IEND toward the 4096 chunk limit before retaining more views', () => {
    const make = (splitIdat: number) => buildPng({
      width: 1, height: 1, channels: 3, pixels: [[1, 2, 3]], splitIdat,
    })
    expect(() => optimizePngLossless(make(4094))).not.toThrow()
    expectCode(() => optimizePngLossless(make(4095)), 'PNGOPT-1004')
  })

  it('re-filters and recompresses RGBA losslessly including hidden RGB and preserves every metadata chunk byte-for-byte', () => {
    const pixels = [
      [10, 20, 30, 0], [255, 0, 0, 255], [0, 255, 0, 128],
      [1, 2, 3, 4], [200, 100, 50, 255], [7, 8, 9, 0],
    ]
    const sRGB = Uint8Array.from([0])
    const gAMA = Uint8Array.from(u32be(45455))
    const text = Uint8Array.from(Buffer.from('Comment\0private marker', 'latin1'))
    const exif = Uint8Array.from([0x49, 0x49, 42, 0, 8, 0, 0, 0])
    const time = Uint8Array.from([7, 232, 1, 2, 3, 4, 5])
    const input = buildPng({
      width: 3, height: 2, channels: 4, pixels, level: 0,
      before: [['sRGB', sRGB], ['gAMA', gAMA], ['tEXt', text], ['eXIf', exif]],
      after: [['tIME', time]],
    })
    const result = optimizePngLossless(input)
    expect(result.optimized).toBe(true)
    expect(result.usedOriginal).toBe(false)
    expect(result.bytes.length).toBeLessThan(input.length)
    expect(result).toMatchObject({
      width: 3, height: 2, colorType: 6, bitDepth: 8, channels: 4,
      inputBytes: input.length, outputBytes: result.bytes.length,
      metadataPreserved: true, semantics: PNG_LOSSLESS_OPTIMIZE_SEMANTICS,
    })
    expect(result.preservedChunkTypes).toEqual(['sRGB', 'gAMA', 'tEXt', 'eXIf', 'tIME'])
    expect(result.metadataChunkTypes).toEqual(['sRGB', 'gAMA', 'tEXt', 'eXIf', 'tIME'])
    expect(result.originalFilters).toEqual([0])
    expect(result.bytes[0]).toBe(0x89)
    const originalChunks = readChunks(input)
    const outputChunks = readChunks(result.bytes)
    expect(outputChunks.map((c) => c.type)).toEqual(['IHDR', 'sRGB', 'gAMA', 'tEXt', 'eXIf', 'IDAT', 'tIME', 'IEND'])
    for (const type of ['sRGB', 'gAMA', 'tEXt', 'eXIf', 'tIME']) {
      const expected = originalChunks.find((c) => c.type === type)!.raw
      const actual = outputChunks.find((c) => c.type === type)!.raw
      expect(Buffer.from(actual).equals(Buffer.from(expected)), `${type} raw bytes preserved`).toBe(true)
    }
    const decoded = independentDecode(result.bytes)
    expect(decoded.filters.every((f) => f >= 0 && f <= 4)).toBe(true)
    expect(decoded.pixels).toEqual(pixels.flat())
    expect(decoded.pixels.slice(0, 4)).toEqual([10, 20, 30, 0])
  })

  it('optimizes RGB color type 2, merges split IDAT input and returns exact original bytes when not smaller', () => {
    const rgb = [[0, 0, 0], [255, 128, 1], [12, 34, 56], [78, 90, 123], [200, 201, 202], [7, 7, 7]]
    const input = buildPng({ width: 3, height: 2, channels: 3, pixels: rgb, level: 0, splitIdat: 3 })
    const result = optimizePngLossless(input)
    expect(result.colorType).toBe(2)
    expect(result.channels).toBe(3)
    expect(result.optimized).toBe(true)
    expect(result.bytes.length).toBeLessThan(input.length)
    expect(readChunks(result.bytes).filter((c) => c.type === 'IDAT')).toHaveLength(1)
    expect(independentDecode(result.bytes).pixels).toEqual(rgb.flat())

    // A 1x1 image always has the same filtered row for every strategy; matching fflate level 9 is already optimal.
    const raw = Uint8Array.from([0, 9, 8, 7, 6])
    const optimal = concat([
      SIG,
      chunk('IHDR', ihdr(1, 1, 6)),
      chunk('IDAT', zlibSync(raw, { level: 9 })),
      chunk('IEND', new Uint8Array(0)),
    ])
    const kept = optimizePngLossless(optimal)
    expect(kept.optimized).toBe(false)
    expect(kept.usedOriginal).toBe(true)
    expect(kept.filterStrategy).toBe('original')
    expect(kept.bytes).toBe(optimal)
    expect(kept.outputBytes).toBe(optimal.length)
    expect(independentDecode(kept.bytes).pixels).toEqual([9, 8, 7, 6])
  })

  it('rejects invalid PNG variants, malformed chunks/CRC/order and bad zlib streams with stable codes', () => {
    const validPixels = [[1, 2, 3, 255]]
    expectCode(() => optimizePngLossless(null as unknown as Uint8Array), 'PNGOPT-1001')
    expectCode(() => optimizePngLossless(Uint8Array.from([1, 2, 3])), 'PNGOPT-1002')
    const valid = buildPng({ width: 1, height: 1, channels: 4, pixels: validPixels })
    expectCode(() => optimizePngLossless(valid.subarray(0, 20)), 'PNGOPT-1002')
    const badSig = valid.slice(); badSig[0] = 0
    expectCode(() => optimizePngLossless(badSig), 'PNGOPT-1002')

    const badCrc = valid.slice(); badCrc[badCrc.length - 13] ^= 1
    // Flip a byte inside the IHDR data and leave CRC stale.
    expectCode(() => optimizePngLossless(badCrc), 'PNGOPT-1002')

    const trailing = concat([valid, Uint8Array.from([0])])
    expectCode(() => optimizePngLossless(trailing), 'PNGOPT-1002')

    const noIend = valid.subarray(0, valid.length - 12)
    expectCode(() => optimizePngLossless(noIend), 'PNGOPT-1002')

    // Unsupported variants.
    const indexed = concat([SIG, chunk('IHDR', ihdr(1, 1, 3)), chunk('PLTE', Uint8Array.from([0, 0, 0])), chunk('IDAT', zlibSync(Uint8Array.from([0, 0]))), chunk('IEND', new Uint8Array(0))])
    expectCode(() => optimizePngLossless(indexed), 'PNGOPT-1003')
    for (const [colorType, bitDepth, interlace] of [[0, 8, 0], [4, 8, 0], [2, 16, 0], [6, 8, 1], [2, 4, 0]]) {
      const bad = concat([SIG, chunk('IHDR', ihdr(1, 1, colorType, bitDepth, interlace)), chunk('IDAT', zlibSync(Uint8Array.from([0, 0]))), chunk('IEND', new Uint8Array(0))])
      expectCode(() => optimizePngLossless(bad), 'PNGOPT-1003')
    }
    const apng = buildPng({ width: 1, height: 1, channels: 4, pixels: validPixels, before: [['acTL', Uint8Array.from([0, 0, 0, 1, 0, 0, 0, 0])]] })
    expectCode(() => optimizePngLossless(apng), 'PNGOPT-1003')
    const unknownCritical = buildPng({ width: 1, height: 1, channels: 4, pixels: validPixels, before: [['ABCD', Uint8Array.from([1])]] })
    expectCode(() => optimizePngLossless(unknownCritical), 'PNGOPT-1003')
    const trnsOnRgba = buildPng({ width: 1, height: 1, channels: 4, pixels: validPixels, before: [['tRNS', Uint8Array.from([0, 0, 0, 0, 0, 0])]] })
    expectCode(() => optimizePngLossless(trnsOnRgba), 'PNGOPT-1003')
    const bigDims = concat([SIG, chunk('IHDR', ihdr(4097, 1, 6)), chunk('IDAT', zlibSync(Uint8Array.from([0, 0, 0, 0, 0]))), chunk('IEND', new Uint8Array(0))])
    expectCode(() => optimizePngLossless(bigDims), 'PNGOPT-1004')

    // Chunk order/length validation.
    const plteAfter = buildPng({ width: 1, height: 1, channels: 4, pixels: validPixels, after: [['PLTE', Uint8Array.from([0, 0, 0])]] })
    expectCode(() => optimizePngLossless(plteAfter), 'PNGOPT-1002')
    const idatGap = concat([
      SIG, chunk('IHDR', ihdr(1, 1, 6)), chunk('IDAT', zlibSync(Uint8Array.from([0, 1, 2, 3, 4]))),
      chunk('tEXt', Uint8Array.from([65, 0, 66])), chunk('IDAT', Uint8Array.from([0])), chunk('IEND', new Uint8Array(0)),
    ])
    expectCode(() => optimizePngLossless(idatGap), 'PNGOPT-1002')
    const emptyIend = concat([SIG, chunk('IHDR', ihdr(1, 1, 6)), chunk('IDAT', zlibSync(Uint8Array.from([0, 1, 2, 3, 4]))), chunk('IEND', Uint8Array.from([0]))])
    expectCode(() => optimizePngLossless(emptyIend), 'PNGOPT-1002')
    const badTrns = buildPng({ width: 1, height: 1, channels: 3, colorType: 2, pixels: [[1, 2, 3]], before: [['tRNS', Uint8Array.from([0, 1])]] })
    expectCode(() => optimizePngLossless(badTrns), 'PNGOPT-1002')

    // zlib header / Adler-32 / scanline mismatches.
    const goodRaw = rawRows(1, 1, 4, validPixels)
    const goodStream = Uint8Array.from(zlibSync(goodRaw, { level: 6 }))
    const badHeader = goodStream.slice(); badHeader[0] ^= 1
    const badHeaderPng = concat([SIG, chunk('IHDR', ihdr(1, 1, 6)), chunk('IDAT', badHeader), chunk('IEND', new Uint8Array(0))])
    expectCode(() => optimizePngLossless(badHeaderPng), 'PNGOPT-1002')
    const badAdler = goodStream.slice(); badAdler[badAdler.length - 1] ^= 1
    const badAdlerPng = concat([SIG, chunk('IHDR', ihdr(1, 1, 6)), chunk('IDAT', badAdler), chunk('IEND', new Uint8Array(0))])
    expectCode(() => optimizePngLossless(badAdlerPng), 'PNGOPT-1002')
    const wrongSizeRaw = rawRows(2, 1, 4, [[1, 2, 3, 4], [5, 6, 7, 8]])
    const wrongSizePng = concat([SIG, chunk('IHDR', ihdr(1, 1, 6)), chunk('IDAT', Uint8Array.from(deflateSync(Buffer.from(wrongSizeRaw)))), chunk('IEND', new Uint8Array(0))])
    expectCode(() => optimizePngLossless(wrongSizePng), 'PNGOPT-1004')
    const shortRaw = Uint8Array.from([0, 1, 2])
    const shortPng = concat([SIG, chunk('IHDR', ihdr(1, 1, 6)), chunk('IDAT', Uint8Array.from(deflateSync(Buffer.from(shortRaw)))), chunk('IEND', new Uint8Array(0))])
    expectCode(() => optimizePngLossless(shortPng), 'PNGOPT-1002')
  })

  it('supports cancellation and validates chunk lengths/bounds', () => {
    const input = buildPng({ width: 2, height: 2, channels: 4, pixels: [[1, 2, 3, 255], [4, 5, 6, 255], [7, 8, 9, 255], [10, 11, 12, 255]] })
    expectCode(() => optimizePngLossless(input, { shouldCancel: () => true }), 'PNGOPT-9001')
    const truncated = input.slice()
    // Declare a huge length on IHDR while keeping valid CRC bytes near it.
    const huge = concat([SIG, Uint8Array.from([0x7f, 0xff, 0xff, 0xff]), Uint8Array.from([73, 72, 68, 82]), input.subarray(16)])
    expectCode(() => optimizePngLossless(huge), 'PNGOPT-1002')
    const nonAsciiType = input.slice()
    nonAsciiType[12] = 0
    expectCode(() => optimizePngLossless(nonAsciiType), 'PNGOPT-1002')
    expectCode(() => optimizePngLossless(truncated.slice(0, truncated.length - 1)), 'PNGOPT-1002')
  })
})
