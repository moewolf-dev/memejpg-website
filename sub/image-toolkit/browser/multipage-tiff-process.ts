import {
  encodeMultipageTiff,
  MAX_TIFF_EDGE,
  MAX_TIFF_OUTPUT_BYTES,
  MAX_TIFF_PAGE_PIXELS,
  MAX_TIFF_PAGES,
  MAX_TIFF_TOTAL_PIXELS,
  type TiffPageInput,
  type TiffReport,
} from '../core/multipage-tiff'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import type { B14ProcessedResult } from './b14-types'

export async function processMultipageTiffFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    void rawConfig
    if (files.length < 1) throw new ToolkitError('TIFF-1006', 'no pages selected')
    if (files.length > MAX_TIFF_PAGES) throw new ToolkitError('TIFF-1004', `at most ${MAX_TIFF_PAGES} pages`)
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('TIFF-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const pages: TiffPageInput[] = []
    let totalPixels = 0
    for (const file of files) {
      if (options.isCancelled?.()) throw new ToolkitError('TIFF-9001', 'cancelled')
      const decoded = await decodeFileToRgba(file, 'from-image', {
        maxPixels: MAX_TIFF_PAGE_PIXELS,
        maxEdge: MAX_TIFF_EDGE,
      })
      if (options.isCancelled?.()) throw new ToolkitError('TIFF-9001', 'cancelled')
      totalPixels += decoded.width * decoded.height
      if (totalPixels > MAX_TIFF_TOTAL_PIXELS) throw new ToolkitError('TIFF-1004', 'total pixel/memory limit exceeded')
      pages.push({ name: file.name, width: decoded.width, height: decoded.height, data: decoded.data })
    }
    if (options.isCancelled?.()) throw new ToolkitError('TIFF-9001', 'cancelled')
    const encoded = await encodeMultipageTiff(pages, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('TIFF-9001', 'cancelled')
    if (encoded.bytes.length > MAX_TIFF_OUTPUT_BYTES) throw new ToolkitError('TIFF-1004', 'output byte limit exceeded')
    const blob = new Blob([encoded.bytes], { type: 'image/tiff' })
    const report: TiffReport = encoded.report
    const first = pages[0]
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-multipage.tiff`, options.usedNames),
      mime: 'image/tiff',
      bytes: blob.size,
      width: first.width,
      height: first.height,
      blob,
      frameCount: report.totalPages,
      sourceCount: files.length,
      totalPixels: report.totalPixels,
      operations: report.operations,
      tiff: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'tiff')
  }
}
