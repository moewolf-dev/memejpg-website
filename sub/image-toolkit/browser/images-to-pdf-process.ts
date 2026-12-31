import {
  buildPdfBytes,
  compositeOverWhitePixels,
  MAX_PDF_EDGE,
  MAX_PDF_OUTPUT_BYTES,
  MAX_PDF_PAGE_PIXELS,
  MAX_PDF_PAGES,
  MAX_PDF_TOTAL_PIXELS,
  parsePdfConfig,
  planPdfPages,
  type PdfPageInput,
  type PdfReport,
} from '../core/images-to-pdf'
import { asToolkitError, ToolkitError } from '../core/errors'
import { decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'
import type { B14ProcessedResult } from './b14-types'

export async function processImagesToPdfFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (files.length < 1) throw new ToolkitError('PDF-1006', 'no pages selected')
    if (files.length > MAX_PDF_PAGES) throw new ToolkitError('PDF-1004', `at most ${MAX_PDF_PAGES} pages`)
    const config = parsePdfConfig(rawConfig)
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('PDF-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const decodedPages: Array<{ width: number; height: number; data: Uint8ClampedArray }> = []
    let totalPixels = 0
    for (const file of files) {
      if (options.isCancelled?.()) throw new ToolkitError('PDF-9001', 'cancelled')
      const decoded = await decodeFileToRgba(file, 'from-image', {
        maxPixels: MAX_PDF_PAGE_PIXELS,
        maxEdge: MAX_PDF_EDGE,
      })
      if (options.isCancelled?.()) throw new ToolkitError('PDF-9001', 'cancelled')
      totalPixels += decoded.width * decoded.height
      if (totalPixels > MAX_PDF_TOTAL_PIXELS) throw new ToolkitError('PDF-1004', 'total pixel/memory limit exceeded')
      decodedPages.push(decoded)
    }
    const plan = planPdfPages(decodedPages.map((page) => ({ width: page.width, height: page.height })), config)
    const inputs: PdfPageInput[] = []
    for (let index = 0; index < decodedPages.length; index += 1) {
      if (options.isCancelled?.()) throw new ToolkitError('PDF-9001', 'cancelled')
      const page = decodedPages[index]
      const white = compositeOverWhitePixels(page.data, page.width, page.height, { shouldCancel: options.isCancelled })
      if (options.isCancelled?.()) throw new ToolkitError('PDF-9001', 'cancelled')
      const blob = await rgbaToBlob(white, page.width, page.height, 'image/jpeg', config.quality)
      if (options.isCancelled?.()) throw new ToolkitError('PDF-9001', 'cancelled')
      const jpeg = new Uint8Array(await blob.arrayBuffer())
      inputs.push({ width: page.width, height: page.height, jpeg, placement: plan.pages[index] })
    }
    if (options.isCancelled?.()) throw new ToolkitError('PDF-9001', 'cancelled')
    const built = buildPdfBytes(inputs, plan)
    if (built.bytes.length > MAX_PDF_OUTPUT_BYTES) throw new ToolkitError('PDF-1004', 'output byte limit exceeded')
    const blob = new Blob([built.bytes], { type: 'application/pdf' })
    const report: PdfReport = built.report
    return {
      id: options.id,
      name: uniqueName('images-print.pdf', options.usedNames),
      mime: 'application/pdf',
      bytes: blob.size,
      width: plan.pages[0].sourceWidth,
      height: plan.pages[0].sourceHeight,
      blob,
      frameCount: report.totalPages,
      sourceCount: files.length,
      totalPixels: report.totalPixels,
      operations: report.operations,
      pdf: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'pdf')
  }
}
