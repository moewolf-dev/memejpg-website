import {
  deskewPixels,
  DESKEW_SEMANTICS,
  MAX_DESKEW_EDGE,
  MAX_DESKEW_PIXELS,
  type DeskewReport,
} from '../core/deskew'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processDeskewFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('DESKEW-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('DESKEW-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_DESKEW_PIXELS,
      maxEdge: MAX_DESKEW_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('DESKEW-9001', 'cancelled')
    const result = await deskewPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('DESKEW-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'DESKEW-1002')
    const report: DeskewReport = {
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      width: result.width,
      height: result.height,
      skewAngle: result.skewAngle,
      correctionAngle: result.correctionAngle,
      skewDirection: result.skewDirection,
      correctionDirection: result.correctionDirection,
      confidence: result.confidence,
      mode: result.mode,
      background: result.background,
      threshold: result.threshold,
      inkRatio: result.inkRatio,
      sampleWidth: result.sampleWidth,
      sampleHeight: result.sampleHeight,
      analysisReason: result.analysisReason,
      totalPixels: result.totalPixels,
      operations: result.operations,
      semantics: DESKEW_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-deskewed.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      totalPixels: result.totalPixels,
      operations: result.operations,
      deskew: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'deskew')
  }
}
