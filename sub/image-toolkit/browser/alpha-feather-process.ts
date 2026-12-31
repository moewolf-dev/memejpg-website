import {
  featherAlphaPixels,
  FEATHER_SEMANTICS,
  MAX_FEATHER_EDGE,
  MAX_FEATHER_PIXELS,
  type FeatherReport,
} from '../core/alpha-feather'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processAlphaFeatherFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('FEATHER-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('FEATHER-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_FEATHER_PIXELS,
      maxEdge: MAX_FEATHER_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('FEATHER-9001', 'cancelled')
    const result = await featherAlphaPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new ToolkitError('FEATHER-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'FEATHER-1002')
    const report: FeatherReport = {
      width: result.width,
      height: result.height,
      radius: result.radius,
      sigma: result.sigma,
      totalPixels: result.totalPixels,
      operations: result.operations,
      sourceVisiblePixels: result.sourceVisiblePixels,
      newlyVisiblePixels: result.newlyVisiblePixels,
      clearedTransparentPixels: result.clearedTransparentPixels,
      alphaChangedPixels: result.alphaChangedPixels,
      semantics: FEATHER_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-feathered.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      operations: result.operations,
      feather: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'feather')
  }
}
