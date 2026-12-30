import { MAX_DEFRINGE_EDGE, MAX_DEFRINGE_PIXELS, defringePixels } from '../core/defringe'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processDefringeFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('DEFRINGE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('DEFRINGE-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_DEFRINGE_PIXELS, maxEdge: MAX_DEFRINGE_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('DEFRINGE-9001', 'cancelled')
    const result = await defringePixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('DEFRINGE-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'DEFRINGE-1002')
    const { data: _data, ...report } = result
    void _data
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-defringed.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      modifiedPixels: result.modifiedPixels,
      totalPixels: result.totalPixels,
      semiTransparentPixels: result.semiTransparentPixels,
      transparentPixels: result.transparentPixels,
      operations: result.operations,
      defringe: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'defringe')
  }
}
