import {
  adaptiveThresholdPixels,
  ADAPTIVE_SEMANTICS,
  MAX_ADAPTIVE_EDGE,
  MAX_ADAPTIVE_PIXELS,
  type AdaptiveThresholdReport,
} from '../core/adaptive-threshold'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processAdaptiveThresholdFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('ADAPTIVE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('ADAPTIVE-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_ADAPTIVE_PIXELS,
      maxEdge: MAX_ADAPTIVE_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('ADAPTIVE-9001', 'cancelled')
    const result = await adaptiveThresholdPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('ADAPTIVE-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'ADAPTIVE-1002')
    const report: AdaptiveThresholdReport = {
      width: result.width,
      height: result.height,
      blockSize: result.blockSize,
      offset: result.offset,
      sigma: result.sigma,
      totalPixels: result.totalPixels,
      operations: result.operations,
      transparentPixels: result.transparentPixels,
      partialPixels: result.partialPixels,
      opaquePixels: result.opaquePixels,
      blackPixels: result.blackPixels,
      whitePixels: result.whitePixels,
      localThresholdMin: result.localThresholdMin,
      localThresholdMax: result.localThresholdMax,
      otsuThreshold: result.otsuThreshold,
      otsuBlackPixels: result.otsuBlackPixels,
      differenceFromOtsuPixels: result.differenceFromOtsuPixels,
      differentFromOtsu: result.differentFromOtsu,
      semantics: ADAPTIVE_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-adaptive-threshold.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      operations: result.operations,
      adaptive: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'adaptive')
  }
}
