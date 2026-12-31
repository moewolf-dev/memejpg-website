import {
  detectDocumentQuadPixels,
  MAX_STRAIGHTEN_EDGE,
  MAX_STRAIGHTEN_PIXELS,
  STRAIGHTEN_SEMANTICS,
  straightenPixels,
  type DocumentQuadDetection,
  type StraightenReport,
} from '../core/perspective-straighten'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function detectPerspectiveFile(file: File): Promise<DocumentQuadDetection | null> {
  if (file.size > MAX_TOOLKIT_FILE_BYTES) {
    throw new ToolkitError('STRAIGHTEN-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
  }
  const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_STRAIGHTEN_PIXELS, maxEdge: MAX_STRAIGHTEN_EDGE })
  return detectDocumentQuadPixels(decoded.data, decoded.width, decoded.height)
}

export async function processPerspectiveStraightenFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('STRAIGHTEN-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('STRAIGHTEN-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_STRAIGHTEN_PIXELS, maxEdge: MAX_STRAIGHTEN_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('STRAIGHTEN-9001', 'cancelled')
    const result = await straightenPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('STRAIGHTEN-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'STRAIGHTEN-1002')
    const report: StraightenReport = {
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      width: result.width,
      height: result.height,
      corners: result.corners,
      autoDetected: result.autoDetected,
      areaRatio: result.areaRatio,
      operations: result.operations,
      homography: result.homography,
      outputWidth: result.width,
      outputHeight: result.height,
      semantics: STRAIGHTEN_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-straightened.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      operations: result.operations,
      straighten: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'straighten')
  }
}
