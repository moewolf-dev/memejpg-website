import { unzlibSync, zlibSync } from 'fflate'

import { ToolkitError as E } from './errors'

export const MAX_PNGOPT_INPUT_BYTES = 64 * 1024 * 1024
export const MAX_PNGOPT_CHUNKS = 4096
export const MAX_PNGOPT_EDGE = 4096
export const MAX_PNGOPT_PIXELS = 4_000_000
export const MAX_PNGOPT_DECOMPRESSED_BYTES = 20 * 1024 * 1024
export const MAX_PNGOPT_OUTPUT_BYTES = 64 * 1024 * 1024
export const MAX_PNGOPT_OPERATIONS = 128_000_000

export const PNG_LOSSLESS_OPTIMIZE_SEMANTICS =
  'true lossless PNG optimizer for static non-interlaced 8-bit RGB (colorType 2) and RGBA (colorType 6) only; strict PNG signature/chunk order/length/CRC validation and IHDR dimensions/limits; rejects APNG (acTL/fcTL/fdAT), indexed/grayscale/other bit depths/interlaced/unknown critical chunks; concatenated IDAT is one zlib stream with header checks, bounded decompression expected scanline size + hard limit, and Adler-32 checksum verification; rows unfiltered with all five PNG filters preserving every original sample byte including hidden RGB at alpha=0; chooses adaptive or fixed 0..4 refiltering and recompresses IDAT with existing fflate zlib level 9; preserves every non-IDAT chunk byte-for-byte in order (color chunks, metadata/text/EXIF/time and other ancillary chunks) and prints a privacy reminder; if optimized bytes are not smaller returns the exact original bytes unchanged with optimized=false; output never exceeds limits; no metadata stripping, no Canvas re-encode, no palette quantization, no APNG animation support'

export interface PngLosslessOptimizeOptions {
  shouldCancel?: () => boolean
}

export interface PngLosslessOptimizeReport {
  inputBytes: number
  outputBytes: number
  width: number
  height: number
  colorType: 2 | 6
  bitDepth: 8
  channels: 3 | 4
  optimized: boolean
  usedOriginal: boolean
  filterStrategy: 'adaptive' | 'fixed-0' | 'fixed-1' | 'fixed-2' | 'fixed-3' | 'fixed-4' | 'original'
  originalFilters: number[]
  preservedChunkTypes: string[]
  metadataChunkTypes: string[]
  metadataPreserved: boolean
  operations: number
  semantics: string
}

export interface PngLosslessOptimizeResult extends PngLosslessOptimizeReport {
  bytes: Uint8Array
}

interface PngChunk {
  type: string
  data: Uint8Array
  raw: Uint8Array
}

const PNG_SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let c = i
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let crc = 0xffffffff
  for (let i = start; i < end; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function adler32(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521
    b = (b + a) % 65521
  }
  return ((b << 16) | a) >>> 0
}

function readU32be(bytes: Uint8Array, offset: number): number {
  return (((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0)
}

function u32be(value: number): Uint8Array {
  return Uint8Array.from([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff])
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = Uint8Array.from(type, (char) => char.charCodeAt(0))
  const body = new Uint8Array(4 + data.length)
  body.set(typeBytes, 0)
  body.set(data, 4)
  const out = new Uint8Array(12 + data.length)
  out.set(u32be(data.length), 0)
  out.set(body, 4)
  out.set(u32be(crc32(body)), 8 + data.length)
  return out
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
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

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}

function parsePng(input: Uint8Array): {
  chunks: PngChunk[]
  width: number
  height: number
  colorType: 2 | 6
  channels: 3 | 4
  idat: Uint8Array
} {
  if (input.length < 8 || input.length > MAX_PNGOPT_INPUT_BYTES) {
    if (input.length > MAX_PNGOPT_INPUT_BYTES) throw new E('PNGOPT-1004', 'PNG input byte limit exceeded')
    throw new E('PNGOPT-1002', 'not a PNG file')
  }
  for (let i = 0; i < 8; i += 1) if (input[i] !== PNG_SIGNATURE[i]) throw new E('PNGOPT-1002', 'not a PNG file')
  const chunks: PngChunk[] = []
  let offset = 8
  let sawIend = false
  while (offset < input.length) {
    // Bound object and view allocation independently of file bytes.
    if (chunks.length >= MAX_PNGOPT_CHUNKS) throw new E('PNGOPT-1004', 'PNG chunk count limit exceeded')
    if (offset + 12 > input.length) throw new E('PNGOPT-1002', 'truncated PNG chunk header')
    const length = readU32be(input, offset)
    if (length > 0x7fffffff) throw new E('PNGOPT-1002', 'invalid PNG chunk length')
    const end = offset + 12 + length
    if (end > input.length) throw new E('PNGOPT-1002', 'truncated PNG chunk data')
    const typeBytes = input.subarray(offset + 4, offset + 8)
    for (const byte of typeBytes) {
      if (!((byte >= 65 && byte <= 90) || (byte >= 97 && byte <= 122))) {
        throw new E('PNGOPT-1002', 'invalid PNG chunk type')
      }
    }
    const type = String.fromCharCode(...typeBytes)
    const data = input.subarray(offset + 8, offset + 8 + length)
    const storedCrc = readU32be(input, offset + 8 + length)
    if (crc32(input, offset + 4, offset + 8 + length) !== storedCrc) {
      throw new E('PNGOPT-1002', `PNG chunk CRC mismatch: ${type}`)
    }
    chunks.push({ type, data, raw: input.subarray(offset, end) })
    offset = end
    if (type === 'IEND') {
      if (length !== 0) throw new E('PNGOPT-1002', 'IEND must be empty')
      sawIend = true
      if (offset !== input.length) throw new E('PNGOPT-1002', 'trailing bytes after IEND')
      break
    }
  }
  if (!sawIend) throw new E('PNGOPT-1002', 'missing IEND chunk')
  if (chunks.length === 0 || chunks[0].type !== 'IHDR') throw new E('PNGOPT-1002', 'IHDR must be the first chunk')
  const ihdr = chunks[0].data
  if (ihdr.length !== 13) throw new E('PNGOPT-1002', 'invalid IHDR length')
  const width = readU32be(ihdr, 0)
  const height = readU32be(ihdr, 4)
  const bitDepth = ihdr[8]
  const colorType = ihdr[9]
  const compression = ihdr[10]
  const filter = ihdr[11]
  const interlace = ihdr[12]
  if (width < 1 || height < 1 || width > MAX_PNGOPT_EDGE || height > MAX_PNGOPT_EDGE || width * height > MAX_PNGOPT_PIXELS) {
    throw new E('PNGOPT-1004', 'PNG dimensions exceed limits')
  }
  if (bitDepth !== 8) throw new E('PNGOPT-1003', 'only 8-bit PNG is supported')
  if (colorType !== 2 && colorType !== 6) throw new E('PNGOPT-1003', 'only 8-bit RGB (colorType 2) and RGBA (colorType 6) PNG are supported')
  if (compression !== 0) throw new E('PNGOPT-1003', 'unsupported PNG compression method')
  if (filter !== 0) throw new E('PNGOPT-1003', 'unsupported PNG filter method')
  if (interlace !== 0) throw new E('PNGOPT-1003', 'interlaced PNG is not supported')
  let seenIdat = false
  let idatEnded = false
  let seenPlte = false
  const idatParts: Uint8Array[] = []
  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index]
    if (index === 0) continue
    if (chunk.type === 'IHDR') throw new E('PNGOPT-1002', 'duplicate IHDR chunk')
    if (chunk.type === 'acTL' || chunk.type === 'fcTL' || chunk.type === 'fdAT') {
      throw new E('PNGOPT-1003', 'APNG is not supported')
    }
    if (chunk.type === 'IEND') {
      if (index !== chunks.length - 1) throw new E('PNGOPT-1002', 'IEND must be last')
      continue
    }
    if (chunk.type === 'IDAT') {
      if (idatEnded) throw new E('PNGOPT-1002', 'IDAT chunks must be consecutive')
      seenIdat = true
      idatParts.push(chunk.data)
      continue
    }
    if (seenIdat) idatEnded = true
    const first = chunk.type.charCodeAt(0)
    const critical = (first & 0x20) === 0
    if (chunk.type === 'PLTE') {
      if (seenIdat || seenPlte) throw new E('PNGOPT-1002', 'invalid PLTE chunk order')
      if (chunk.data.length < 3 || chunk.data.length > 768 || chunk.data.length % 3 !== 0) {
        throw new E('PNGOPT-1002', 'invalid PLTE length')
      }
      seenPlte = true
      continue
    }
    if (chunk.type === 'tRNS') {
      if (seenIdat) throw new E('PNGOPT-1002', 'tRNS must precede IDAT')
      if (colorType === 6) throw new E('PNGOPT-1003', 'tRNS is not valid for RGBA PNG')
      if (chunk.data.length !== 6) throw new E('PNGOPT-1002', 'invalid RGB tRNS length')
      continue
    }
    if (critical) throw new E('PNGOPT-1003', `unsupported critical PNG chunk: ${chunk.type}`)
  }
  if (!seenIdat || idatParts.length === 0) throw new E('PNGOPT-1002', 'missing IDAT chunk')
  return {
    chunks,
    width,
    height,
    colorType: colorType as 2 | 6,
    channels: colorType === 6 ? 4 : 3,
    idat: concatBytes(idatParts),
  }
}

function decompressAndUnfilter(
  compressed: Uint8Array,
  width: number,
  height: number,
  channels: 3 | 4,
  options: PngLosslessOptimizeOptions,
): { pixels: Uint8Array; filters: number[]; operations: number } {
  if (compressed.length < 6) throw new E('PNGOPT-1002', 'truncated zlib stream')
  const cmf = compressed[0]
  const flg = compressed[1]
  if ((cmf & 0x0f) !== 8 || (cmf >> 4) > 7 || ((cmf * 256 + flg) % 31) !== 0) {
    throw new E('PNGOPT-1002', 'invalid zlib header')
  }
  if ((flg & 0x20) !== 0) throw new E('PNGOPT-1002', 'zlib preset dictionary is not supported')
  const stride = width * channels
  const expected = height * (stride + 1)
  if (expected > MAX_PNGOPT_DECOMPRESSED_BYTES) throw new E('PNGOPT-1004', 'decompressed PNG scanline limit exceeded')
  const outBuffer = new Uint8Array(expected + 1)
  let raw: Uint8Array
  try {
    raw = unzlibSync(compressed, { out: outBuffer })
  } catch {
    throw new E('PNGOPT-1002', 'invalid zlib deflate stream')
  }
  if (raw.length > expected) throw new E('PNGOPT-1004', 'decompressed data exceeds PNG scanline size')
  if (raw.length !== expected) throw new E('PNGOPT-1002', 'decompressed size does not match IHDR')
  const expectedAdler = readU32be(compressed, compressed.length - 4)
  if (adler32(raw) !== expectedAdler) throw new E('PNGOPT-1002', 'zlib Adler-32 checksum mismatch')
  if (options.shouldCancel?.()) throw new E('PNGOPT-9001', 'cancelled')
  const pixels = new Uint8Array(height * stride)
  const filters: number[] = []
  let previous = new Uint8Array(stride)
  let current = new Uint8Array(stride)
  let operations = 0
  for (let y = 0; y < height; y += 1) {
    if (options.shouldCancel?.() && y > 0 && y % 16 === 0) throw new E('PNGOPT-9001', 'cancelled')
    const rowOffset = y * (stride + 1)
    const filterType = raw[rowOffset]
    if (filterType > 4) throw new E('PNGOPT-1002', `unsupported PNG row filter ${filterType}`)
    filters.push(filterType)
    const source = raw.subarray(rowOffset + 1, rowOffset + 1 + stride)
    for (let x = 0; x < stride; x += 1) {
      const value = source[x]
      const left = x >= channels ? current[x - channels] : 0
      const up = previous[x]
      const upLeft = x >= channels ? previous[x - channels] : 0
      let reconstructed: number
      if (filterType === 0) reconstructed = value
      else if (filterType === 1) reconstructed = value + left
      else if (filterType === 2) reconstructed = value + up
      else if (filterType === 3) reconstructed = value + ((left + up) >> 1)
      else reconstructed = value + paeth(left, up, upLeft)
      current[x] = reconstructed & 0xff
    }
    pixels.set(current, y * stride)
    const swap = previous
    previous = current
    current = swap
    operations += stride
  }
  return { pixels, filters: [...new Set(filters)].sort((a, b) => a - b), operations }
}

function filterRow(
  current: Uint8Array,
  previous: Uint8Array | null,
  stride: number,
  bpp: number,
  filterType: number,
  out: Uint8Array,
  outOffset: number,
): number {
  let score = 0
  for (let x = 0; x < stride; x += 1) {
    const value = current[x]
    const left = x >= bpp ? current[x - bpp] : 0
    const up = previous ? previous[x] : 0
    const upLeft = previous && x >= bpp ? previous[x - bpp] : 0
    let predictor: number
    if (filterType === 0) predictor = 0
    else if (filterType === 1) predictor = left
    else if (filterType === 2) predictor = up
    else if (filterType === 3) predictor = (left + up) >> 1
    else predictor = paeth(left, up, upLeft)
    const encoded = (value - predictor) & 0xff
    out[outOffset + x] = encoded
    score += encoded < 128 ? encoded : 256 - encoded
  }
  return score
}

function applyFilter(
  pixels: Uint8Array,
  width: number,
  height: number,
  channels: 3 | 4,
  strategy: 'adaptive' | 'fixed-0' | 'fixed-1' | 'fixed-2' | 'fixed-3' | 'fixed-4',
): Uint8Array {
  const stride = width * channels
  const filtered = new Uint8Array(height * (stride + 1))
  const candidate = new Uint8Array(stride)
  let previous: Uint8Array | null = null
  for (let y = 0; y < height; y += 1) {
    const current = pixels.subarray(y * stride, (y + 1) * stride)
    const rowOffset = y * (stride + 1)
    let chosen = 0
    if (strategy === 'adaptive') {
      let bestScore = Number.POSITIVE_INFINITY
      for (let type = 0; type <= 4; type += 1) {
        const score = filterRow(current, previous, stride, channels, type, candidate, 0)
        if (score < bestScore) {
          bestScore = score
          chosen = type
        }
      }
    } else {
      chosen = Number(strategy.slice(-1))
    }
    filtered[rowOffset] = chosen
    filterRow(current, previous, stride, channels, chosen, filtered, rowOffset + 1)
    previous = current
  }
  return filtered
}

/** Losslessly optimize a supported static 8-bit RGB/RGBA PNG without changing pixel samples or metadata chunks. */
export function optimizePngLossless(input: Uint8Array, options: PngLosslessOptimizeOptions = {}): PngLosslessOptimizeResult {
  if (!(input instanceof Uint8Array)) throw new E('PNGOPT-1001', 'PNG input must be a Uint8Array')
  if (input.length > MAX_PNGOPT_INPUT_BYTES) throw new E('PNGOPT-1004', 'PNG input byte limit exceeded')
  const parsed = parsePng(input)
  if (options.shouldCancel?.()) throw new E('PNGOPT-9001', 'cancelled')
  const unfiltered = decompressAndUnfilter(parsed.idat, parsed.width, parsed.height, parsed.channels, options)
  let operations = unfiltered.operations + parsed.width * parsed.height
  const strategies = ['adaptive', 'fixed-0', 'fixed-1', 'fixed-2', 'fixed-3', 'fixed-4'] as const
  let best: { strategy: (typeof strategies)[number]; compressed: Uint8Array } | null = null
  for (const strategy of strategies) {
    if (options.shouldCancel?.()) throw new E('PNGOPT-9001', 'cancelled')
    const filtered = applyFilter(unfiltered.pixels, parsed.width, parsed.height, parsed.channels, strategy)
    operations += parsed.width * parsed.height * parsed.channels * 2
    if (operations > MAX_PNGOPT_OPERATIONS) throw new E('PNGOPT-1004', 'operation limit exceeded')
    const compressed = zlibSync(filtered, { level: 9 })
    if (compressed.length > MAX_PNGOPT_OUTPUT_BYTES) throw new E('PNGOPT-1004', 'PNG output byte limit exceeded')
    if (!best || compressed.length < best.compressed.length) best = { strategy, compressed }
  }
  if (!best) throw new E('PNGOPT-1002', 'PNG compression failed')
  const newIdat = makeChunk('IDAT', best.compressed)
  const parts: Uint8Array[] = [PNG_SIGNATURE]
  let inserted = false
  const preservedChunkTypes: string[] = []
  const metadataChunkTypes: string[] = []
  for (const chunk of parsed.chunks) {
    if (chunk.type === 'IDAT') {
      if (!inserted) {
        parts.push(newIdat)
        inserted = true
      }
      continue
    }
    parts.push(chunk.raw)
    if (chunk.type !== 'IHDR' && chunk.type !== 'IEND') {
      preservedChunkTypes.push(chunk.type)
      if ((chunk.type.charCodeAt(0) & 0x20) !== 0) metadataChunkTypes.push(chunk.type)
    }
  }
  const optimizedBytes = concatBytes(parts)
  if (optimizedBytes.length > MAX_PNGOPT_OUTPUT_BYTES) throw new E('PNGOPT-1004', 'PNG output byte limit exceeded')
  const optimized = optimizedBytes.length < input.length
  const bytes = optimized ? optimizedBytes : input
  const outputBytes = bytes.length
  return {
    bytes,
    inputBytes: input.length,
    outputBytes,
    width: parsed.width,
    height: parsed.height,
    colorType: parsed.colorType,
    bitDepth: 8,
    channels: parsed.channels,
    optimized,
    usedOriginal: !optimized,
    filterStrategy: optimized ? best.strategy : 'original',
    originalFilters: unfiltered.filters,
    preservedChunkTypes,
    metadataChunkTypes,
    metadataPreserved: true,
    operations,
    semantics: PNG_LOSSLESS_OPTIMIZE_SEMANTICS,
  }
}
