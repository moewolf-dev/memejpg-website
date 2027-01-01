import {
  MAX_SKETCH_EDGE,
  MAX_SKETCH_PIXELS,
  sketchPixels,
  SKETCH_SEMANTICS,
  type SketchReport,
} from '../core/sketch'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processSketchFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('SKETCH-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('SKETCH-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_SKETCH_PIXELS,
      maxEdge: MAX_SKETCH_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('SKETCH-9001', 'cancelled')
    const result = await sketchPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('SKETCH-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'SKETCH-1002')
    const report: SketchReport = {
      width: result.width,
      height: result.height,
      radius: result.radius,
      sigma: result.sigma,
      totalPixels: result.totalPixels,
      operations: result.operations,
      visiblePixels: result.visiblePixels,
      transparentPixels: result.transparentPixels,
      minGray: result.minGray,
      maxGray: result.maxGray,
      distinctGrayLevels: result.distinctGrayLevels,
      semantics: SKETCH_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-sketch.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      operations: result.operations,
      sketch: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'sketch')
  }
}
