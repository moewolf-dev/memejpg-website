import {
  MAX_REFLECTION_EDGE,
  MAX_REFLECTION_PIXELS,
  reflectionPixels,
  REFLECTION_SEMANTICS,
  type ReflectionReport,
} from '../core/reflection'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processReflectionFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('REFLECT-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('REFLECT-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_REFLECTION_PIXELS,
      maxEdge: MAX_REFLECTION_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('REFLECT-9001', 'cancelled')
    const result = await reflectionPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('REFLECT-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'REFLECT-1002')
    const report: ReflectionReport = {
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      width: result.width,
      height: result.height,
      gap: result.gap,
      reflectionHeight: result.reflectionHeight,
      opacity: result.opacity,
      totalPixels: result.totalPixels,
      operations: result.operations,
      semantics: REFLECTION_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-reflection.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      totalPixels: result.totalPixels,
      operations: result.operations,
      reflection: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'reflect')
  }
}
