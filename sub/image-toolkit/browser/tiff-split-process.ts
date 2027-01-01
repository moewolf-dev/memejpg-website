import { zipStore } from '../../../src/lib/zip-store'
import {
  decodeTiffPage,
  MAX_TIFF_SPLIT_INPUT_BYTES,
  MAX_TIFF_SPLIT_OUTPUT_BYTES,
  parseTiffForSplit,
  TIFF_SPLIT_SEMANTICS,
  type TiffSplitPageError,
} from '../core/tiff-split'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, readFileBytes, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'
import type { TiffSplitReport, TiffSplitReportPage } from '../core/tiff-split'

export async function processTiffSplitFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    void rawConfig
    if (file.size > MAX_TIFF_SPLIT_INPUT_BYTES) throw new ToolkitError('TIFFSPLIT-1004', 'input TIFF size limit exceeded')
    if (options.isCancelled?.()) throw new ToolkitError('TIFFSPLIT-9001', 'cancelled')
    const bytes = await readFileBytes(file, MAX_TIFF_SPLIT_INPUT_BYTES)
    if (options.isCancelled?.()) throw new ToolkitError('TIFFSPLIT-9001', 'cancelled')
    const directory = parseTiffForSplit(bytes)
    if (options.isCancelled?.()) throw new ToolkitError('TIFFSPLIT-9001', 'cancelled')
    const zipFiles: Record<string, Uint8Array> = {}
    const reportPages: TiffSplitReportPage[] = []
    const failures: Array<{ page: number; code: string; message: string }> = []
    let firstOk: { width: number; height: number } | null = null
    for (const page of directory.pages) {
      if (options.isCancelled?.()) throw new ToolkitError('TIFFSPLIT-9001', 'cancelled')
      const fileName = `page-${String(page.index).padStart(2, '0')}.png`
      if (!page.ok) {
        const error = page.error ?? { code: 'TIFFSPLIT-1005', message: 'page failed validation' }
        failures.push({ page: page.index, ...error })
        reportPages.push({ index: page.index, status: 'failed', error })
        continue
      }
      try {
        const decoded = await decodeTiffPage(bytes, page, { shouldCancel: options.isCancelled })
        if (options.isCancelled?.()) throw new ToolkitError('TIFFSPLIT-9001', 'cancelled')
        const blob = await sanitizedPng(decoded.data, decoded.width, decoded.height, 'TIFFSPLIT-1002')
        const png = new Uint8Array(await blob.arrayBuffer())
        zipFiles[fileName] = png
        reportPages.push({ index: page.index, status: 'ok', file: fileName, width: page.width, height: page.height, bytes: png.length })
        if (!firstOk) firstOk = { width: page.width, height: page.height }
      } catch (error) {
        if (error instanceof ToolkitError && error.code === 'TIFFSPLIT-9001') throw error
        if (error instanceof ToolkitError && error.code === 'TIFFSPLIT-1004') throw error
        const failure: TiffSplitPageError = {
          code: error instanceof ToolkitError ? error.code : 'TIFFSPLIT-1005',
          message: error instanceof Error ? error.message : String(error),
        }
        failures.push({ page: page.index, ...failure })
        reportPages.push({ index: page.index, status: 'failed', error: failure })
      }
    }
    if (failures.length === directory.pages.length) {
      const first = failures[0] ?? { code: 'TIFFSPLIT-1005', message: 'no decodable TIFF pages' }
      throw new ToolkitError(first.code as 'TIFFSPLIT-1005', first.message)
    }
    if (failures.length > 0) {
      zipFiles['tiff-split-errors.json'] = new TextEncoder().encode(JSON.stringify({
        supported: TIFF_SPLIT_SEMANTICS,
        failures,
      }, null, 2))
    }
    if (options.isCancelled?.()) throw new ToolkitError('TIFFSPLIT-9001', 'cancelled')
    const zipBytes = zipStore(zipFiles)
    if (zipBytes.length > MAX_TIFF_SPLIT_OUTPUT_BYTES) throw new ToolkitError('TIFFSPLIT-1004', 'output ZIP byte limit exceeded')
    const blob = new Blob([zipBytes], { type: 'application/zip' })
    const report: TiffSplitReport = {
      byteOrder: directory.byteOrder,
      firstIfdOffset: directory.firstIfdOffset,
      totalPages: directory.pages.length,
      successPages: directory.pages.length - failures.length,
      failedPages: failures.length,
      pages: reportPages,
      totalPixels: directory.totalPixels,
      outputBytes: zipBytes.length,
      operations: directory.operations,
      semantics: TIFF_SPLIT_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-pages.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: blob.size,
      width: firstOk?.width ?? 0,
      height: firstOk?.height ?? 0,
      blob,
      frameCount: directory.pages.length,
      sourceCount: directory.pages.length,
      totalPixels: directory.totalPixels,
      operations: directory.operations,
      tiffSplit: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'tiffsplit')
  }
}
