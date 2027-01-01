import {
  MAX_MOTION_EDGE,
  MAX_MOTION_PIXELS,
  motionBlurPixels,
  MOTION_SEMANTICS,
  type MotionReport,
} from '../core/motion-blur'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processMotionBlurFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('MOTION-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('MOTION-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_MOTION_PIXELS,
      maxEdge: MAX_MOTION_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('MOTION-9001', 'cancelled')
    const result = await motionBlurPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('MOTION-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'MOTION-1002')
    const report: MotionReport = {
      width: result.width,
      height: result.height,
      angle: result.angle,
      length: result.length,
      totalPixels: result.totalPixels,
      operations: result.operations,
      premultipliedAlpha: result.premultipliedAlpha,
      semantics: MOTION_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-motion-blur.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      operations: result.operations,
      motion: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'motion')
  }
}
