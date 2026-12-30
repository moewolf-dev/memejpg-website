import { edgeDetectPixels, MAX_EDGE_EDGE, MAX_EDGE_PIXELS } from '../core/edge-detect'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processEdgeDetectFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('EDGE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('EDGE-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_EDGE_PIXELS, maxEdge: MAX_EDGE_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('EDGE-9001', 'cancelled')
    const result = await edgeDetectPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('EDGE-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'EDGE-1002')
    const { data: _data, ...report } = result
    void _data
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-edges.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      operations: result.operations,
      edge: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'edge')
  }
}
