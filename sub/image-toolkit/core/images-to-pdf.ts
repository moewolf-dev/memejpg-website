import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export type PdfPageSize = 'a4' | 'letter'
export type PdfOrientation = 'portrait' | 'landscape'

export const MAX_PDF_PAGES = 20
export const MAX_PDF_EDGE = 4096
export const MAX_PDF_PAGE_PIXELS = 4_000_000
export const MAX_PDF_TOTAL_PIXELS = 16_000_000
export const MAX_PDF_OUTPUT_BYTES = 80 * 1024 * 1024
export const MAX_PDF_OPERATIONS = 128_000_000
export const PDF_OPERATION_FACTOR = 8
export const PDF_MARGIN_MM_MIN = 0
export const PDF_MARGIN_MM_MAX = 50
export const PDF_QUALITY_MIN = 0.5
export const PDF_QUALITY_MAX = 1
export const PDF_PAGE_SIZES_PT: Record<PdfPageSize, { widthPt: number; heightPt: number }> = {
  a4: { widthPt: 595.2756, heightPt: 841.8898 },
  letter: { widthPt: 612, heightPt: 792 },
}
export const DEFAULT_PDF_CONFIG: PdfConfig = { pageSize: 'a4', orientation: 'portrait', marginMm: 10, quality: 0.9 }
export const PDF_SEMANTICS =
  'classic PDF 1.4 with exact xref byte offsets; one page per selected image in selection order; page sizes A4 (595.2756x841.8898 pt) or Letter (612x792 pt) with portrait/landscape swap; margin 0..50 mm per side; image aspect-fit centered in content box (uniform scale=min(contentW/imgW, contentH/imgH)), effectiveDpi=72/scale; transparent pixels composited over opaque white before JPEG (DCTDecode DeviceRGB 8-bit) encoding; JPEG APP1..APP13/APP15/COM metadata segments stripped; no Info dictionary, original metadata, filenames, scripts, links or actions embedded; limits pages/edge/pixels/output/operations'

export interface PdfConfig {
  pageSize: PdfPageSize
  orientation: PdfOrientation
  marginMm: number
  quality: number
}

export interface PdfOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface PdfPlacement {
  pageWidthPt: number
  pageHeightPt: number
  marginPt: number
  placedX: number
  placedY: number
  placedWidthPt: number
  placedHeightPt: number
  effectiveDpi: number
}

export interface PdfImageDimensions {
  width: number
  height: number
}

export interface PdfPlanEntry extends PdfPlacement {
  index: number
  sourceWidth: number
  sourceHeight: number
}

export interface PdfPlan {
  config: PdfConfig
  pageWidthPt: number
  pageHeightPt: number
  marginPt: number
  pages: PdfPlanEntry[]
  totalPixels: number
  operations: number
}

export interface PdfPageReport extends PdfPlacement {
  index: number
  sourceWidth: number
  sourceHeight: number
  jpegBytes: number
}

export interface PdfReport {
  pageSize: PdfPageSize
  orientation: PdfOrientation
  marginMm: number
  quality: number
  pageWidthPt: number
  pageHeightPt: number
  marginPt: number
  pages: PdfPageReport[]
  totalPages: number
  totalPixels: number
  outputBytes: number
  operations: number
  semantics: string
}

export interface PdfPageInput {
  width: number
  height: number
  jpeg: Uint8Array
  placement: PdfPlacement
}

export interface PdfBuildResult {
  bytes: Uint8Array
  report: PdfReport
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isMargin(value: number): boolean {
  return Number.isInteger(value) && value >= PDF_MARGIN_MM_MIN && value <= PDF_MARGIN_MM_MAX
}

function isQuality(value: number): boolean {
  return Number.isFinite(value) && value >= PDF_QUALITY_MIN && value <= PDF_QUALITY_MAX
}

export function normalizePdfConfig(input: unknown, base: PdfConfig = DEFAULT_PDF_CONFIG): { config: PdfConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.pageSize !== undefined) {
    if (patch.pageSize === 'a4' || patch.pageSize === 'letter') config.pageSize = patch.pageSize
    else warnings.push({ field: 'pageSize', reason: 'expected-a4-or-letter' })
  }
  if (patch.orientation !== undefined) {
    if (patch.orientation === 'portrait' || patch.orientation === 'landscape') config.orientation = patch.orientation
    else warnings.push({ field: 'orientation', reason: 'expected-portrait-or-landscape' })
  }
  if (patch.marginMm !== undefined) {
    const value = toNumber(patch.marginMm)
    if (isMargin(value)) config.marginMm = value
    else warnings.push({ field: 'marginMm', reason: `expected-integer-${PDF_MARGIN_MM_MIN}-${PDF_MARGIN_MM_MAX}` })
  }
  if (patch.quality !== undefined) {
    const value = toNumber(patch.quality)
    if (isQuality(value)) config.quality = value
    else warnings.push({ field: 'quality', reason: `expected-number-${PDF_QUALITY_MIN}-${PDF_QUALITY_MAX}` })
  }
  return { config, warnings }
}

export function parsePdfConfig(input: unknown): PdfConfig {
  if (input == null) return { ...DEFAULT_PDF_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('PDF-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: PdfConfig = { ...DEFAULT_PDF_CONFIG }
  if (patch.pageSize !== undefined) {
    if (patch.pageSize === 'a4' || patch.pageSize === 'letter') config.pageSize = patch.pageSize
    else throw new E('PDF-1001', 'pageSize must be a4 or letter')
  }
  if (patch.orientation !== undefined) {
    if (patch.orientation === 'portrait' || patch.orientation === 'landscape') config.orientation = patch.orientation
    else throw new E('PDF-1001', 'orientation must be portrait or landscape')
  }
  if (patch.marginMm !== undefined) {
    const value = toNumber(patch.marginMm)
    if (!isMargin(value)) throw new E('PDF-1001', `marginMm must be an integer ${PDF_MARGIN_MM_MIN}..${PDF_MARGIN_MM_MAX}`)
    config.marginMm = value
  }
  if (patch.quality !== undefined) {
    const value = toNumber(patch.quality)
    if (!isQuality(value)) throw new E('PDF-1001', `quality must be a number ${PDF_QUALITY_MIN}..${PDF_QUALITY_MAX}`)
    config.quality = value
  }
  return config
}

export function pdfPageDimensions(config: PdfConfig): { widthPt: number; heightPt: number } {
  const size = PDF_PAGE_SIZES_PT[config.pageSize]
  return config.orientation === 'landscape'
    ? { widthPt: size.heightPt, heightPt: size.widthPt }
    : { widthPt: size.widthPt, heightPt: size.heightPt }
}

/** Plan classic PDF pages with aspect-fit centering and explicit effective DPI. */
export function planPdfPages(dimensions: PdfImageDimensions[], rawConfig: unknown = DEFAULT_PDF_CONFIG): PdfPlan {
  const config = parsePdfConfig(rawConfig)
  if (!Array.isArray(dimensions) || dimensions.length < 1) throw new E('PDF-1006', 'no pages')
  if (dimensions.length > MAX_PDF_PAGES) throw new E('PDF-1004', `at most ${MAX_PDF_PAGES} pages`)
  const pageSize = pdfPageDimensions(config)
  const marginPt = (config.marginMm * 72) / 25.4
  const contentWidthPt = pageSize.widthPt - marginPt * 2
  const contentHeightPt = pageSize.heightPt - marginPt * 2
  if (contentWidthPt <= 0 || contentHeightPt <= 0) throw new E('PDF-1004', 'margins leave no printable area')
  const pages: PdfPlanEntry[] = []
  let totalPixels = 0
  for (let index = 0; index < dimensions.length; index += 1) {
    const dim = dimensions[index]
    if (
      !Number.isInteger(dim.width) || !Number.isInteger(dim.height) || dim.width < 1 || dim.height < 1 ||
      dim.width > MAX_PDF_EDGE || dim.height > MAX_PDF_EDGE
    ) throw new E('PDF-1001', 'invalid page image dimensions')
    const pixels = dim.width * dim.height
    if (pixels > MAX_PDF_PAGE_PIXELS) throw new E('PDF-1004', 'page image pixel limit exceeded')
    totalPixels += pixels
    if (totalPixels > MAX_PDF_TOTAL_PIXELS) throw new E('PDF-1004', 'total pixel/memory limit exceeded')
    const scale = Math.min(contentWidthPt / dim.width, contentHeightPt / dim.height)
    const placedWidthPt = dim.width * scale
    const placedHeightPt = dim.height * scale
    const placedX = marginPt + (contentWidthPt - placedWidthPt) / 2
    const placedY = marginPt + (contentHeightPt - placedHeightPt) / 2
    const effectiveDpi = Math.round((72 / scale) * 100) / 100
    pages.push({
      index: index + 1,
      sourceWidth: dim.width,
      sourceHeight: dim.height,
      pageWidthPt: pageSize.widthPt,
      pageHeightPt: pageSize.heightPt,
      marginPt,
      placedX,
      placedY,
      placedWidthPt,
      placedHeightPt,
      effectiveDpi,
    })
  }
  const operations = totalPixels * PDF_OPERATION_FACTOR
  if (!Number.isFinite(operations) || operations > MAX_PDF_OPERATIONS) throw new E('PDF-1004', 'operation limit exceeded')
  const estimatedBytes = 2048 + pages.length * 2048 + totalPixels * 3
  if (estimatedBytes > MAX_PDF_OUTPUT_BYTES * 4) throw new E('PDF-1004', 'output byte estimate exceeds limit')
  return {
    config,
    pageWidthPt: pageSize.widthPt,
    pageHeightPt: pageSize.heightPt,
    marginPt,
    pages,
    totalPixels,
    operations,
  }
}

/** Composite straight RGBA over opaque white; alpha=0 never reads hidden RGB. */
export function compositeOverWhitePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options: PdfOptions = {},
): Uint8ClampedArray {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('PDF-1001', 'invalid dimensions')
  if (data.length < width * height * 4) throw new E('PDF-1001', 'invalid pixel buffer')
  const total = width * height
  const out = new Uint8ClampedArray(total * 4)
  for (let i = 0; i < total; i += 1) {
    if (options.shouldCancel?.() && i > 0 && i % 65536 === 0) throw new E('PDF-9001', 'cancelled')
    const at = i * 4
    const alpha = data[at + 3]
    if (alpha === 0) {
      out[at] = 255
      out[at + 1] = 255
      out[at + 2] = 255
      out[at + 3] = 255
      continue
    }
    if (alpha === 255) {
      out[at] = data[at]
      out[at + 1] = data[at + 1]
      out[at + 2] = data[at + 2]
      out[at + 3] = 255
      continue
    }
    const inverse = 255 - alpha
    out[at] = Math.round((data[at] * alpha + 255 * inverse) / 255)
    out[at + 1] = Math.round((data[at + 1] * alpha + 255 * inverse) / 255)
    out[at + 2] = Math.round((data[at + 2] * alpha + 255 * inverse) / 255)
    out[at + 3] = 255
  }
  return out
}

/** Keep JPEG SOI/EOI and image segments while removing COM and APP1..APP13/APP15 metadata. */
export function sanitizeJpegBytes(input: Uint8Array): Uint8Array {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) throw new E('PDF-1002', 'encoder did not return a JPEG')
  const chunks: Uint8Array[] = [input.subarray(0, 2)]
  let offset = 2
  let copiedRest = false
  while (offset < input.length) {
    if (input[offset] !== 0xff) break
    let marker = input[offset + 1]
    const markerStart = offset
    while (marker === 0xff && offset + 1 < input.length) {
      offset += 1
      marker = input[offset + 1]
    }
    if (marker === 0xd9) {
      chunks.push(input.subarray(markerStart, offset + 2))
      copiedRest = true
      break
    }
    if (marker === 0xda) {
      chunks.push(input.subarray(markerStart))
      copiedRest = true
      break
    }
    if (offset + 3 >= input.length) throw new E('PDF-1002', 'truncated JPEG segment')
    const length = (input[offset + 2] << 8) | input[offset + 3]
    if (length < 2 || offset + 2 + length > input.length) throw new E('PDF-1002', 'invalid JPEG segment length')
    const end = offset + 2 + length
    const skip = marker === 0xfe || (marker >= 0xe1 && marker <= 0xed) || marker === 0xef
    if (!skip) chunks.push(input.subarray(markerStart, end))
    offset = end
  }
  if (!copiedRest) throw new E('PDF-1002', 'JPEG has no scan data')
  let total = 0
  for (const chunk of chunks) total += chunk.length
  const out = new Uint8Array(total)
  let position = 0
  for (const chunk of chunks) {
    out.set(chunk, position)
    position += chunk.length
  }
  return out
}

function ascii(text: string): Uint8Array {
  const out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff
  return out
}

function fmt(value: number): string {
  const rounded = Math.round(value * 10000) / 10000
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

/** Build a classic PDF 1.4 file with exact xref offsets, embedded DCTDecode images and no metadata/scripts/links. */
export function buildPdfBytes(pages: PdfPageInput[], plan: PdfPlan): PdfBuildResult {
  if (pages.length < 1) throw new E('PDF-1006', 'no pages')
  if (pages.length !== plan.pages.length) throw new E('PDF-1001', 'page count mismatch')
  const header = new Uint8Array([
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
    0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
  ])
  const objects: Uint8Array[] = []
  const pageCount = pages.length
  const totalObjects = 2 + pageCount * 3
  const kids = pages.map((_, index) => `${3 + index * 3} 0 R`).join(' ')
  objects[1] = ascii(`<< /Type /Catalog /Pages 2 0 R >>`)
  objects[2] = ascii(`<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`)
  const reports: PdfPageReport[] = []
  let totalJpegBytes = 0
  for (let index = 0; index < pageCount; index += 1) {
    const page = pages[index]
    const placement = page.placement
    if (placement.pageWidthPt !== plan.pageWidthPt || placement.pageHeightPt !== plan.pageHeightPt) {
      throw new E('PDF-1001', 'page placement mismatch')
    }
    const jpeg = sanitizeJpegBytes(page.jpeg)
    if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) throw new E('PDF-1002', 'invalid JPEG magic')
    totalJpegBytes += jpeg.length
    if (totalJpegBytes > MAX_PDF_OUTPUT_BYTES) throw new E('PDF-1004', 'output byte limit exceeded')
    const pageObj = 3 + index * 3
    const contentObj = pageObj + 1
    const imageObj = pageObj + 2
    const content = `q\n${fmt(placement.placedWidthPt)} 0 0 ${fmt(placement.placedHeightPt)} ${fmt(placement.placedX)} ${fmt(placement.placedY)} cm\n/Im0 Do\nQ\n`
    const contentBytes = ascii(content)
    objects[pageObj] = ascii(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmt(plan.pageWidthPt)} ${fmt(plan.pageHeightPt)}] ` +
      `/Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 ${imageObj} 0 R >> >> /Contents ${contentObj} 0 R >>`,
    )
    objects[contentObj] = concat([
      ascii(`<< /Length ${contentBytes.length} >>\nstream\n`),
      contentBytes,
      ascii(`endstream`),
    ])
    objects[imageObj] = concat([
      ascii(
        `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      ),
      jpeg,
      ascii(`\nendstream`),
    ])
    reports.push({
      index: index + 1,
      sourceWidth: page.width,
      sourceHeight: page.height,
      pageWidthPt: placement.pageWidthPt,
      pageHeightPt: placement.pageHeightPt,
      marginPt: placement.marginPt,
      placedX: placement.placedX,
      placedY: placement.placedY,
      placedWidthPt: placement.placedWidthPt,
      placedHeightPt: placement.placedHeightPt,
      effectiveDpi: placement.effectiveDpi,
      jpegBytes: jpeg.length,
    })
  }
  const chunks: Uint8Array[] = [header]
  let offset = header.length
  const offsets: number[] = new Array(totalObjects + 1).fill(0)
  for (let i = 1; i <= totalObjects; i += 1) {
    offsets[i] = offset
    const prefix = ascii(`${i} 0 obj\n`)
    const body = objects[i]
    const suffix = ascii(`\nendobj\n`)
    chunks.push(prefix, body, suffix)
    offset += prefix.length + body.length + suffix.length
  }
  const xrefOffset = offset
  let xref = `xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= totalObjects; i += 1) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  xref += `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  chunks.push(ascii(xref))
  let totalBytes = 0
  for (const chunk of chunks) totalBytes += chunk.length
  if (totalBytes > MAX_PDF_OUTPUT_BYTES) throw new E('PDF-1004', 'output byte limit exceeded')
  const bytes = new Uint8Array(totalBytes)
  let pos = 0
  for (const chunk of chunks) {
    bytes.set(chunk, pos)
    pos += chunk.length
  }
  return {
    bytes,
    report: {
      pageSize: plan.config.pageSize,
      orientation: plan.config.orientation,
      marginMm: plan.config.marginMm,
      quality: plan.config.quality,
      pageWidthPt: plan.pageWidthPt,
      pageHeightPt: plan.pageHeightPt,
      marginPt: plan.marginPt,
      pages: reports,
      totalPages: pageCount,
      totalPixels: plan.totalPixels,
      outputBytes: bytes.length,
      operations: plan.operations,
      semantics: PDF_SEMANTICS,
    },
  }
}

function concat(chunks: Uint8Array[]): Uint8Array {
  let total = 0
  for (const chunk of chunks) total += chunk.length
  const out = new Uint8Array(total)
  let pos = 0
  for (const chunk of chunks) {
    out.set(chunk, pos)
    pos += chunk.length
  }
  return out
}
