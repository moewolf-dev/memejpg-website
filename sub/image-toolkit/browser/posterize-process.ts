import {
  MAX_POSTERIZE_EDGE,
  MAX_POSTERIZE_PIXELS,
  posterizePixels,
  POSTERIZE_SEMANTICS,
  type PosterizeReport,
} from '../core/posterize'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processPosterizeFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('POSTERIZE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('POSTERIZE-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_POSTERIZE_PIXELS,
      maxEdge: MAX_POSTERIZE_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('POSTERIZE-9001', 'cancelled')
    const result = await posterizePixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('POSTERIZE-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'POSTERIZE-1002')
    const report: PosterizeReport = {
      width: result.width,
      height: result.height,
      levels: result.levels,
      totalPixels: result.totalPixels,
      operations: result.operations,
      semantics: POSTERIZE_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-posterized.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      operations: result.operations,
      posterize: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'posterize')
  }
}
