import {
  MAX_OIL_EDGE,
  MAX_OIL_PIXELS,
  oilPaintPixels,
  OIL_SEMANTICS,
  type OilReport,
} from '../core/oil-paint'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processOilPaintFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('OIL-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('OIL-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_OIL_PIXELS,
      maxEdge: MAX_OIL_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('OIL-9001', 'cancelled')
    const result = await oilPaintPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('OIL-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'OIL-1002')
    const report: OilReport = {
      width: result.width,
      height: result.height,
      radius: result.radius,
      intensity: result.intensity,
      totalPixels: result.totalPixels,
      operations: result.operations,
      alphaPreserved: result.alphaPreserved,
      semantics: OIL_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-oil-paint.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      operations: result.operations,
      oilPaint: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'oil')
  }
}
