import { MAX_LEVELS_EDGE, MAX_LEVELS_PIXELS, levelsPixels } from '../core/levels'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processLevelsFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('LEVELS-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('LEVELS-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_LEVELS_PIXELS, maxEdge: MAX_LEVELS_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('LEVELS-9001', 'cancelled')
    const result = await levelsPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('LEVELS-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'LEVELS-1002')
    const { data: _data, ...report } = result
    void _data
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-levels.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      modifiedPixels: result.modifiedPixels,
      totalPixels: result.totalPixels,
      transparentPixels: result.transparentPixels,
      operations: result.operations,
      levelsReport: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'levels')
  }
}
