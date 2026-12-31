import { zipStore } from '../../../src/lib/zip-store'
import {
  buildResponsiveHtml,
  MAX_RESP_OUTPUT_BYTES,
  MAX_RESP_SOURCE_EDGE,
  MAX_RESP_SOURCE_PIXELS,
  planResponsivePack,
  resampleResponsivePixels,
  RESPONSIVE_SEMANTICS,
  responsiveExtension,
  responsiveMime,
  sanitizeResponsiveStem,
  sniffResponsiveMime,
  type ResponsiveFileReport,
  type ResponsiveReport,
} from '../core/responsive-pack'
import { asToolkitError, ToolkitError } from '../core/errors'
import { decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processResponsivePackFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('RESP-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('RESP-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_RESP_SOURCE_PIXELS,
      maxEdge: MAX_RESP_SOURCE_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('RESP-9001', 'cancelled')
    const plan = planResponsivePack(decoded.width, decoded.height, rawConfig)
    const stem = sanitizeResponsiveStem(file.name)
    const ext = responsiveExtension(plan.config.format)
    const mime = responsiveMime(plan.config.format)
    const files: ResponsiveFileReport[] = []
    const zipFiles: Record<string, Uint8Array> = {}
    let totalBytes = 0
    for (const entry of plan.entries) {
      if (options.isCancelled?.()) throw new ToolkitError('RESP-9001', 'cancelled')
      const resized = await resampleResponsivePixels(
        decoded.data, decoded.width, decoded.height, entry.width, entry.height,
        { shouldCancel: options.isCancelled },
      )
      if (options.isCancelled?.()) throw new ToolkitError('RESP-9001', 'cancelled')
      const blob = plan.config.format === 'png'
        ? await sanitizedPng(resized.data, resized.width, resized.height, 'RESP-1002')
        : await rgbaToBlob(resized.data, resized.width, resized.height, mime, plan.config.quality)
      if (options.isCancelled?.()) throw new ToolkitError('RESP-9001', 'cancelled')
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const actualMime = sniffResponsiveMime(bytes)
      if (actualMime !== mime) {
        throw new ToolkitError('RESP-1002', `encoder MIME mismatch: expected ${mime}, got ${actualMime ?? 'unknown'}`)
      }
      totalBytes += bytes.length
      if (totalBytes > MAX_RESP_OUTPUT_BYTES) throw new ToolkitError('RESP-1004', 'encoded output byte limit exceeded')
      const name = `${stem}-${entry.width}w.${ext}`
      files.push({ width: entry.width, height: entry.height, file: name, mime, bytes: bytes.length })
      zipFiles[name] = bytes
    }
    const html = buildResponsiveHtml(files)
    zipFiles[`${stem}-responsive.html`] = new TextEncoder().encode(html)
    const zipBytes = zipStore(zipFiles)
    if (zipBytes.length > MAX_RESP_OUTPUT_BYTES) throw new ToolkitError('RESP-1004', 'ZIP output byte limit exceeded')
    const zipBlob = new Blob([zipBytes], { type: 'application/zip' })
    const htmlBlob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const report: ResponsiveReport = {
      sourceWidth: decoded.width,
      sourceHeight: decoded.height,
      format: plan.config.format,
      mime,
      quality: plan.config.quality,
      requestedWidths: plan.config.widths,
      skippedWidths: plan.skippedWidths,
      files,
      totalPixels: plan.totalPixels,
      totalBytes,
      zipBytes: zipBytes.length,
      operations: plan.operations,
      html,
      semantics: RESPONSIVE_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${stem}-responsive.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: zipBlob.size,
      width: 0,
      height: 0,
      blob: zipBlob,
      reportBlob: htmlBlob,
      reportName: uniqueName(`${stem}-responsive.html`, options.usedNames),
      totalPixels: plan.totalPixels,
      operations: plan.operations,
      responsive: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'resp')
  }
}
