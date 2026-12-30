import { analyzeExposurePixels, normalizeExposureConfig, type ExposureConfig, type ExposureResult } from '../core/exposure-detect'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processExposureFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('EXPOSE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: ExposureConfig } = normalizeExposureConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const result: ExposureResult = analyzeExposurePixels(decoded.data, decoded.width, decoded.height, config)
    const blob = await sanitizedPng(result.data, result.width, result.height, 'EXPOSE-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-exposure.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      low: result.low,
      high: result.high,
      totalPixels: result.totalPixels,
      transparentPixels: result.transparentPixels,
      partialPixels: result.partialPixels,
      opaquePixels: result.opaquePixels,
      evaluatedPixels: result.evaluatedPixels,
      highlightPixels: result.highlightPixels,
      shadowPixels: result.shadowPixels,
      normalPixels: result.normalPixels,
      highlightRatio: result.highlightRatio,
      shadowRatio: result.shadowRatio,
      luma: result.luma,
      alphaSemantics: result.alphaSemantics,
      highlightMarker: result.highlightMarker,
      shadowMarker: result.shadowMarker,
    }
  } catch (error) {
    throw asToolkitError(error, 'expose')
  }
}
