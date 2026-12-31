import { ToolkitError as E } from './errors'

export const MAX_TIFF_PAGES = 12
export const MAX_TIFF_EDGE = 4096
export const MAX_TIFF_PAGE_PIXELS = 4_000_000
export const MAX_TIFF_TOTAL_PIXELS = 8_000_000
export const MAX_TIFF_OUTPUT_BYTES = 40 * 1024 * 1024
export const MAX_TIFF_OPERATIONS = 128_000_000
export const TIFF_OPERATION_FACTOR = 8

export const TIFF_SEMANTICS =
  'classic little-endian TIFF (II, magic 42, 32-bit offsets); one IFD per input page in selection order linked by real next-IFD offsets ending in 0; uncompressed baseline RGB with 8 bits/channel RGBA (SamplesPerPixel=4, BitsPerSample=[8,8,8,8], PhotometricInterpretation=2, PlanarConfiguration=1, ExtraSamples=2 unassociated alpha, Compression=1, RowsPerStrip=height); strip offsets/byte counts and pixel bytes preserve decoded RGBA including alpha byte-for-byte; limits pages/edge/pixels/output bytes/operations'

export interface TiffPageInput {
  name: string
  width: number
  height: number
  data: Uint8ClampedArray | Uint8Array
}

export interface TiffOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface TiffPageReport {
  index: number
  name: string
  width: number
  height: number
  ifdOffset: number
  bitsPerSampleOffset: number
  dataOffset: number
  pixelBytes: number
  nextIfdOffset: number
}

export interface TiffReport {
  pages: TiffPageReport[]
  totalPages: number
  totalPixels: number
  outputBytes: number
  firstIfdOffset: number
  byteOrder: 'little-endian'
  compression: 'none'
  photometricInterpretation: 2
  samplesPerPixel: 4
  bitsPerSample: [8, 8, 8, 8]
  extraSamples: 2
  operations: number
  semantics: string
}

export interface TiffEncodeResult {
  bytes: Uint8Array
  report: TiffReport
}

const IFD_ENTRY_COUNT = 11
const IFD_BYTES = 2 + IFD_ENTRY_COUNT * 12 + 4
const BITS_BYTES = 8
const PAGE_OVERHEAD = IFD_BYTES + BITS_BYTES

function writeShort(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 0xffff, true)
}

function writeLong(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true)
}

function writeEntry(view: DataView, offset: number, tag: number, type: number, count: number, value: number): void {
  writeShort(view, offset, tag)
  writeShort(view, offset + 2, type)
  writeLong(view, offset + 4, count)
  if (type === 3 && count === 1) {
    writeShort(view, offset + 8, value)
    writeShort(view, offset + 10, 0)
  } else {
    writeLong(view, offset + 8, value)
  }
}

/** Pure standard multipage uncompressed RGBA TIFF encoder; no external codec/runtime. */
export async function encodeMultipageTiff(pages: TiffPageInput[], options: TiffOptions = {}): Promise<TiffEncodeResult> {
  if (!Array.isArray(pages) || pages.length < 1) throw new E('TIFF-1006', 'no pages')
  if (pages.length > MAX_TIFF_PAGES) throw new E('TIFF-1004', `at most ${MAX_TIFF_PAGES} pages`)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('TIFF-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  let totalPixels = 0
  for (const page of pages) {
    if (
      !Number.isInteger(page.width) || !Number.isInteger(page.height) || page.width < 1 || page.height < 1 ||
      page.width > MAX_TIFF_EDGE || page.height > MAX_TIFF_EDGE
    ) throw new E('TIFF-1001', 'invalid page dimensions')
    const pixels = page.width * page.height
    if (pixels > MAX_TIFF_PAGE_PIXELS) throw new E('TIFF-1004', 'page pixel limit exceeded')
    if (!page.data || page.data.length < pixels * 4) throw new E('TIFF-1001', 'invalid page pixel buffer')
    totalPixels += pixels
    if (totalPixels > MAX_TIFF_TOTAL_PIXELS) throw new E('TIFF-1004', 'total pixel/memory limit exceeded')
  }
  const outputBytes = 8 + pages.length * PAGE_OVERHEAD + totalPixels * 4
  if (outputBytes > MAX_TIFF_OUTPUT_BYTES) throw new E('TIFF-1004', 'output byte limit exceeded')
  const operations = totalPixels * TIFF_OPERATION_FACTOR
  if (!Number.isFinite(operations) || operations > MAX_TIFF_OPERATIONS) throw new E('TIFF-1004', 'operation limit exceeded')
  await yieldPoint()
  const out = new Uint8Array(outputBytes)
  const view = new DataView(out.buffer)
  out[0] = 0x49
  out[1] = 0x49
  writeShort(view, 2, 42)
  writeLong(view, 4, 8)
  const reportPages: TiffPageReport[] = []
  let ifdOffset = 8
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index]
    const pixelBytes = page.width * page.height * 4
    const bitsOffset = ifdOffset + IFD_BYTES
    const dataOffset = bitsOffset + BITS_BYTES
    const nextIfdOffset = index === pages.length - 1 ? 0 : dataOffset + pixelBytes
    writeShort(view, ifdOffset, IFD_ENTRY_COUNT)
    let entry = ifdOffset + 2
    writeEntry(view, entry, 256, 4, 1, page.width)
    entry += 12
    writeEntry(view, entry, 257, 4, 1, page.height)
    entry += 12
    writeEntry(view, entry, 258, 3, 4, bitsOffset)
    entry += 12
    writeEntry(view, entry, 259, 3, 1, 1)
    entry += 12
    writeEntry(view, entry, 262, 3, 1, 2)
    entry += 12
    writeEntry(view, entry, 273, 4, 1, dataOffset)
    entry += 12
    writeEntry(view, entry, 277, 3, 1, 4)
    entry += 12
    writeEntry(view, entry, 278, 4, 1, page.height)
    entry += 12
    writeEntry(view, entry, 279, 4, 1, pixelBytes)
    entry += 12
    writeEntry(view, entry, 284, 3, 1, 1)
    entry += 12
    writeEntry(view, entry, 338, 3, 1, 2)
    writeLong(view, ifdOffset + 2 + IFD_ENTRY_COUNT * 12, nextIfdOffset)
    for (let bit = 0; bit < 4; bit += 1) writeShort(view, bitsOffset + bit * 2, 8)
    for (let y = 0; y < page.height; y += 1) {
      if (y > 0 && y % 64 === 0) await yieldPoint()
      const start = (y * page.width) * 4
      out.set(page.data.subarray(start, start + page.width * 4), dataOffset + y * page.width * 4)
    }
    reportPages.push({
      index: index + 1,
      name: page.name,
      width: page.width,
      height: page.height,
      ifdOffset,
      bitsPerSampleOffset: bitsOffset,
      dataOffset,
      pixelBytes,
      nextIfdOffset,
    })
    ifdOffset = nextIfdOffset
    if (index < pages.length - 1) await yieldPoint()
  }
  check()
  return {
    bytes: out,
    report: {
      pages: reportPages,
      totalPages: pages.length,
      totalPixels,
      outputBytes,
      firstIfdOffset: 8,
      byteOrder: 'little-endian',
      compression: 'none',
      photometricInterpretation: 2,
      samplesPerPixel: 4,
      bitsPerSample: [8, 8, 8, 8],
      extraSamples: 2,
      operations,
      semantics: TIFF_SEMANTICS,
    },
  }
}
