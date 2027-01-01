import { ToolkitError as E } from './errors'

export const MAX_TIFF_SPLIT_INPUT_BYTES = 64 * 1024 * 1024
export const MAX_TIFF_SPLIT_PAGES = 16
export const MAX_TIFF_SPLIT_EDGE = 4096
export const MAX_TIFF_SPLIT_PAGE_PIXELS = 4_000_000
export const MAX_TIFF_SPLIT_TOTAL_PIXELS = 16_000_000
export const MAX_TIFF_SPLIT_OUTPUT_BYTES = 80 * 1024 * 1024
export const MAX_TIFF_SPLIT_OPERATIONS = 128_000_000
export const TIFF_SPLIT_OPERATION_FACTOR = 8
export const MAX_TIFF_SPLIT_IFD_ENTRIES = 4096
export const TIFF_SPLIT_SEMANTICS =
  'classic TIFF only (II little-endian or MM big-endian, magic 42, 32-bit offsets); Compression=1 none, PhotometricInterpretation=2 RGB, SamplesPerPixel=3 (RGB opaque) or 4 (RGBA), BitsPerSample all 8, PlanarConfiguration=1 chunky, one or more strips with exact expected strip byte lengths and full row coverage; ExtraSamples missing/0/2 => unassociated alpha copied as straight RGBA (alpha=0 clears hidden RGB), ExtraSamples=1 => associated alpha un-premultiplied; IFD chain validated for bounds, odd/even alignment and cycles (no repeated/loop offsets); pages up to limit with per-page errors collected, successful pages emitted as PNG page-01.png etc and errors.json only when any page fails; no fake success: all pages failed throws, partial success reports failures; not TIFF compression (LZW/CCITT/JPEG/Deflate), planar-separated, CMYK/palette/grayscale, 16-bit or BigTIFF'

export interface TiffSplitOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface TiffSplitPageError {
  code: string
  message: string
}

export interface TiffSplitPageDescriptor {
  index: number
  ifdOffset: number
  nextIfdOffset: number
  ok: boolean
  width: number
  height: number
  samples: 3 | 4
  associatedAlpha: boolean
  rowsPerStrip: number
  stripOffsets: number[]
  stripByteCounts: number[]
  pixelBytes: number
  error?: TiffSplitPageError
}

export interface TiffSplitDirectory {
  byteOrder: 'little-endian' | 'big-endian'
  firstIfdOffset: number
  pages: TiffSplitPageDescriptor[]
  totalPixels: number
  operations: number
  semantics: string
}

export interface TiffSplitReportPage {
  index: number
  status: 'ok' | 'failed'
  file?: string
  width?: number
  height?: number
  bytes?: number
  error?: TiffSplitPageError
}

export interface TiffSplitReport {
  byteOrder: 'little-endian' | 'big-endian'
  firstIfdOffset: number
  totalPages: number
  successPages: number
  failedPages: number
  pages: TiffSplitReportPage[]
  totalPixels: number
  outputBytes: number
  operations: number
  semantics: string
}

export interface TiffSplitDecodedPage {
  index: number
  width: number
  height: number
  data: Uint8ClampedArray
}

const NEEDED_TIFF_TAGS = new Set([256, 257, 258, 259, 262, 273, 277, 278, 279, 284, 338])
const SCALAR_TIFF_TAGS = new Set([256, 257, 259, 262, 277, 278, 284, 338])
const STRIP_COUNT_TIFF_TAGS = new Set([273, 279])

function validateTagCount(tag: number, count: number): string | null {
  if (SCALAR_TIFF_TAGS.has(tag) && count !== 1) return `TIFF tag ${tag} must have count 1`
  if (tag === 258 && (count < 1 || count > 4)) return 'TIFF BitsPerSample count must be 1..4'
  if (STRIP_COUNT_TIFF_TAGS.has(tag) && (count < 1 || count > MAX_TIFF_SPLIT_EDGE)) {
    return `TIFF tag ${tag} count must be 1..${MAX_TIFF_SPLIT_EDGE}`
  }
  return null
}

function malformed(message: string): never {
  throw new E('TIFFSPLIT-1005', message)
}

function unsupported(message: string): never {
  throw new E('TIFFSPLIT-1003', message)
}

function readValues(
  view: DataView,
  bytes: Uint8Array,
  entryOffset: number,
  type: number,
  count: number,
  littleEndian: boolean,
): number[] {
  if (type !== 3 && type !== 4) unsupported(`unsupported TIFF tag type ${type}`)
  const unit = type === 3 ? 2 : 4
  const byteLength = unit * count
  if (byteLength > bytes.length) malformed('TIFF tag value length exceeds file')
  let valueOffset: number
  if (byteLength <= 4) {
    valueOffset = entryOffset + 8
  } else {
    valueOffset = view.getUint32(entryOffset + 8, littleEndian)
    if (valueOffset + byteLength > bytes.length) malformed('TIFF tag value offset out of bounds')
  }
  if (valueOffset < 0 || valueOffset + byteLength > bytes.length) malformed('TIFF tag value out of bounds')
  const values: number[] = []
  for (let i = 0; i < count; i += 1) {
    values.push(type === 3 ? view.getUint16(valueOffset + i * 2, littleEndian) : view.getUint32(valueOffset + i * 4, littleEndian))
  }
  return values
}

function readSingleValue(tags: Map<number, { type: number; count: number; values: number[] }>, tag: number, label: string): number | undefined {
  const entry = tags.get(tag)
  if (!entry) return undefined
  if (entry.count !== 1 || entry.values.length !== 1) malformed(`TIFF ${label} (${tag}) must have count 1`)
  return entry.values[0]
}

function validatePage(
  index: number,
  ifdOffset: number,
  nextIfdOffset: number,
  tags: Map<number, { type: number; count: number; values: number[] }>,
  bytes: Uint8Array,
): TiffSplitPageDescriptor {
  const width = readSingleValue(tags, 256, 'ImageWidth')
  const height = readSingleValue(tags, 257, 'ImageLength')
  if (width === undefined || height === undefined || width < 1 || height < 1) malformed('TIFF page missing valid ImageWidth/ImageLength')
  if (width > MAX_TIFF_SPLIT_EDGE || height > MAX_TIFF_SPLIT_EDGE) throw new E('TIFFSPLIT-1004', 'page edge limit exceeded')
  const pixels = width * height
  if (pixels > MAX_TIFF_SPLIT_PAGE_PIXELS) throw new E('TIFFSPLIT-1004', 'page pixel limit exceeded')
  const samplesValue = readSingleValue(tags, 277, 'SamplesPerPixel')
  if (samplesValue !== 3 && samplesValue !== 4) unsupported('only SamplesPerPixel 3 (RGB) or 4 (RGBA) is supported')
  const samples = samplesValue as 3 | 4
  const bits = tags.get(258)
  if (!bits || bits.count !== samples || bits.values.length !== samples || bits.values.some((value) => value !== 8)) {
    unsupported('BitsPerSample must be eight for all RGB/RGBA channels')
  }
  const compression = readSingleValue(tags, 259, 'Compression')
  if (compression !== 1) unsupported('only uncompressed TIFF (Compression=1) is supported')
  const photometric = readSingleValue(tags, 262, 'PhotometricInterpretation')
  if (photometric !== 2) unsupported('only PhotometricInterpretation=2 (RGB) is supported')
  const planar = readSingleValue(tags, 284, 'PlanarConfiguration')
  if (planar !== 1) unsupported('only PlanarConfiguration=1 (chunky) is supported')
  const rowsPerStrip = readSingleValue(tags, 278, 'RowsPerStrip')
  if (rowsPerStrip === undefined || rowsPerStrip < 1) malformed('TIFF page missing valid RowsPerStrip')
  const stripOffsetsTag = tags.get(273)
  const stripByteCountsTag = tags.get(279)
  if (!stripOffsetsTag || !stripByteCountsTag) malformed('TIFF page missing StripOffsets/StripByteCounts')
  if (stripOffsetsTag.count < 1 || stripOffsetsTag.count !== stripByteCountsTag.count) malformed('TIFF strip offsets/counts mismatch')
  const stripOffsets = stripOffsetsTag.values
  const stripByteCounts = stripByteCountsTag.values
  const expectedStrips = Math.ceil(height / rowsPerStrip)
  if (stripOffsets.length !== expectedStrips) malformed('TIFF strip count does not match height/RowsPerStrip')
  let associatedAlpha = false
  if (samples === 4) {
    const extra = tags.get(338)
    if (extra) {
      if (extra.count !== 1 || extra.values.length !== 1) unsupported('only a single ExtraSamples value is supported')
      const value = extra.values[0]
      if (value === 1) associatedAlpha = true
      else if (value === 0 || value === 2) associatedAlpha = false
      else unsupported(`unsupported ExtraSamples value ${value}`)
    }
  }
  const intervals: Array<[number, number]> = []
  for (let strip = 0; strip < expectedStrips; strip += 1) {
    const rowsInStrip = Math.min(rowsPerStrip, height - strip * rowsPerStrip)
    const expectedBytes = rowsInStrip * width * samples
    if (stripByteCounts[strip] !== expectedBytes) malformed('TIFF strip byte length does not match exact expected row bytes')
    const offset = stripOffsets[strip]
    const count = stripByteCounts[strip]
    if (offset < 8 || count < 1 || offset + count > bytes.length) malformed('TIFF strip offset range out of bounds')
    intervals.push([offset, offset + count])
  }
  intervals.sort((a, b) => a[0] - b[0])
  for (let i = 1; i < intervals.length; i += 1) {
    if (intervals[i][0] < intervals[i - 1][1]) malformed('TIFF strips overlap')
  }
  return {
    index,
    ifdOffset,
    nextIfdOffset,
    ok: true,
    width,
    height,
    samples,
    associatedAlpha,
    rowsPerStrip,
    stripOffsets,
    stripByteCounts,
    pixelBytes: pixels * samples,
  }
}

/** Strict classic TIFF directory parser with explicit per-page failures and no fake success. */
export function parseTiffForSplit(bytes: Uint8Array): TiffSplitDirectory {
  if (!(bytes instanceof Uint8Array)) throw new E('TIFFSPLIT-1001', 'expected TIFF bytes')
  if (bytes.length < 8) malformed('TIFF header is truncated')
  if (bytes.length > MAX_TIFF_SPLIT_INPUT_BYTES) throw new E('TIFFSPLIT-1004', 'input TIFF size limit exceeded')
  const little = bytes[0] === 0x49 && bytes[1] === 0x49
  const big = bytes[0] === 0x4d && bytes[1] === 0x4d
  if (!little && !big) malformed('TIFF byte order must be II or MM')
  const littleEndian = little
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const magic = view.getUint16(2, littleEndian)
  if (magic !== 42) unsupported('only classic TIFF magic 42 is supported (BigTIFF is not supported)')
  const firstIfdOffset = view.getUint32(4, littleEndian)
  if (firstIfdOffset === 0) malformed('TIFF has no pages')
  if (firstIfdOffset < 8 || firstIfdOffset % 2 !== 0 || firstIfdOffset + 2 > bytes.length) malformed('first IFD offset is invalid')
  const pages: TiffSplitPageDescriptor[] = []
  const visited = new Set<number>()
  let ifdOffset = firstIfdOffset
  let totalPixels = 0
  while (ifdOffset !== 0) {
    if (visited.has(ifdOffset)) malformed('TIFF IFD chain contains a cycle/repeated offset')
    visited.add(ifdOffset)
    if (pages.length >= MAX_TIFF_SPLIT_PAGES) throw new E('TIFFSPLIT-1004', `at most ${MAX_TIFF_SPLIT_PAGES} pages`)
    if (ifdOffset % 2 !== 0 || ifdOffset + 2 > bytes.length) malformed('IFD offset out of bounds or unaligned')
    const entryCount = view.getUint16(ifdOffset, littleEndian)
    if (entryCount > MAX_TIFF_SPLIT_IFD_ENTRIES) throw new E('TIFFSPLIT-1004', 'IFD entry limit exceeded')
    const tableEnd = ifdOffset + 2 + entryCount * 12 + 4
    if (tableEnd > bytes.length) malformed('IFD table exceeds file bounds')
    const tags = new Map<number, { type: number; count: number; values: number[] }>()
    const seenNeededTags = new Set<number>()
    let tagFailure: TiffSplitPageError | null = null
    for (let i = 0; i < entryCount; i += 1) {
      const entryOffset = ifdOffset + 2 + i * 12
      const tag = view.getUint16(entryOffset, littleEndian)
      if (!NEEDED_TIFF_TAGS.has(tag)) continue
      if (seenNeededTags.has(tag)) {
        if (tagFailure === null) {
          tagFailure = { code: 'TIFFSPLIT-1005', message: `duplicate TIFF tag ${tag}` }
        }
        continue
      }
      seenNeededTags.add(tag)
      const type = view.getUint16(entryOffset + 2, littleEndian)
      const count = view.getUint32(entryOffset + 4, littleEndian)
      const countFailure = validateTagCount(tag, count)
      if (countFailure !== null) {
        if (tagFailure === null) tagFailure = { code: 'TIFFSPLIT-1005', message: countFailure }
        continue
      }
      if (count > MAX_TIFF_SPLIT_PAGE_PIXELS * 4) {
        throw new E('TIFFSPLIT-1004', 'TIFF tag value count limit exceeded')
      }
      try {
        const values = readValues(view, bytes, entryOffset, type, count, littleEndian)
        tags.set(tag, { type, count, values })
      } catch (error) {
        if (error instanceof E && error.code === 'TIFFSPLIT-1004') throw error
        if (tagFailure === null) {
          tagFailure = {
            code: error instanceof E ? error.code : 'TIFFSPLIT-1005',
            message: error instanceof Error ? error.message : String(error),
          }
        }
      }
    }
    const nextIfdOffset = view.getUint32(ifdOffset + 2 + entryCount * 12, littleEndian)
    if (nextIfdOffset !== 0 && (nextIfdOffset % 2 !== 0 || nextIfdOffset + 2 > bytes.length)) {
      malformed('next IFD offset out of bounds or unaligned')
    }
    if (nextIfdOffset !== 0 && visited.has(nextIfdOffset)) malformed('TIFF IFD chain contains a cycle/repeated offset')
    const index = pages.length + 1
    if (tagFailure) {
      pages.push({
        index, ifdOffset, nextIfdOffset, ok: false, width: 0, height: 0, samples: 3,
        associatedAlpha: false, rowsPerStrip: 0, stripOffsets: [], stripByteCounts: [], pixelBytes: 0,
        error: tagFailure,
      })
    } else {
      const width = tags.get(256)?.values[0]
      const height = tags.get(257)?.values[0]
      if (width !== undefined && height !== undefined && width >= 1 && height >= 1) {
        const pixels = width * height
        if (width > MAX_TIFF_SPLIT_EDGE || height > MAX_TIFF_SPLIT_EDGE) throw new E('TIFFSPLIT-1004', 'page edge limit exceeded')
        if (pixels > MAX_TIFF_SPLIT_PAGE_PIXELS) throw new E('TIFFSPLIT-1004', 'page pixel limit exceeded')
        totalPixels += pixels
        if (totalPixels > MAX_TIFF_SPLIT_TOTAL_PIXELS) throw new E('TIFFSPLIT-1004', 'total pixel/memory limit exceeded')
      }
      try {
        pages.push(validatePage(index, ifdOffset, nextIfdOffset, tags, bytes))
      } catch (error) {
        if (error instanceof E && error.code === 'TIFFSPLIT-1004') throw error
        pages.push({
          index, ifdOffset, nextIfdOffset, ok: false, width: 0, height: 0, samples: 3,
          associatedAlpha: false, rowsPerStrip: 0, stripOffsets: [], stripByteCounts: [], pixelBytes: 0,
          error: {
            code: error instanceof E ? error.code : 'TIFFSPLIT-1005',
            message: error instanceof Error ? error.message : String(error),
          },
        })
      }
    }
    ifdOffset = nextIfdOffset
  }
  const operations = totalPixels * TIFF_SPLIT_OPERATION_FACTOR
  if (!Number.isFinite(operations) || operations > MAX_TIFF_SPLIT_OPERATIONS) throw new E('TIFFSPLIT-1004', 'operation limit exceeded')
  return {
    byteOrder: littleEndian ? 'little-endian' : 'big-endian',
    firstIfdOffset,
    pages,
    totalPixels,
    operations,
    semantics: TIFF_SPLIT_SEMANTICS,
  }
}

/** Decode one validated page to straight RGBA, clearing hidden RGB at alpha=0. */
export async function decodeTiffPage(
  bytes: Uint8Array,
  page: TiffSplitPageDescriptor,
  options: TiffSplitOptions = {},
): Promise<TiffSplitDecodedPage> {
  if (!page.ok) throw new E((page.error?.code ?? 'TIFFSPLIT-1005') as 'TIFFSPLIT-1005', page.error?.message ?? 'page failed')
  const totalPixels = page.width * page.height
  if (totalPixels > MAX_TIFF_SPLIT_PAGE_PIXELS) throw new E('TIFFSPLIT-1004', 'page pixel limit exceeded')
  const out = new Uint8ClampedArray(totalPixels * 4)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('TIFFSPLIT-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  let destinationRow = 0
  for (let strip = 0; strip < page.stripOffsets.length; strip += 1) {
    if (options.shouldCancel?.()) throw new E('TIFFSPLIT-9001', 'cancelled')
    const rowsInStrip = Math.min(page.rowsPerStrip, page.height - destinationRow)
    const sourceBase = page.stripOffsets[strip]
    for (let row = 0; row < rowsInStrip; row += 1) {
      if (row > 0 && row % 32 === 0) await yieldPoint()
      const sourceRow = sourceBase + row * page.width * page.samples
      const destRow = (destinationRow + row) * page.width * 4
      for (let x = 0; x < page.width; x += 1) {
        const sourceAt = sourceRow + x * page.samples
        const destAt = destRow + x * 4
        if (page.samples === 3) {
          out[destAt] = bytes[sourceAt]
          out[destAt + 1] = bytes[sourceAt + 1]
          out[destAt + 2] = bytes[sourceAt + 2]
          out[destAt + 3] = 255
        } else {
          const alpha = bytes[sourceAt + 3]
          if (alpha === 0) continue
          if (page.associatedAlpha && alpha < 255) {
            out[destAt] = Math.min(255, Math.round((bytes[sourceAt] * 255) / alpha))
            out[destAt + 1] = Math.min(255, Math.round((bytes[sourceAt + 1] * 255) / alpha))
            out[destAt + 2] = Math.min(255, Math.round((bytes[sourceAt + 2] * 255) / alpha))
          } else {
            out[destAt] = bytes[sourceAt]
            out[destAt + 1] = bytes[sourceAt + 1]
            out[destAt + 2] = bytes[sourceAt + 2]
          }
          out[destAt + 3] = alpha
        }
      }
    }
    destinationRow += rowsInStrip
    if (strip < page.stripOffsets.length - 1) await yieldPoint()
  }
  check()
  return { index: page.index, width: page.width, height: page.height, data: out }
}
