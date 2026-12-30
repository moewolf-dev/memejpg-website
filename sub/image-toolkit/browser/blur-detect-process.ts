import { analyzeBlurPixels, BLUR_ALGORITHM, BLUR_ALPHA_SEMANTICS, BLUR_NOTICE, normalizeBlurDetectConfig, type BlurDetectConfig } from '../core/blur-detect'
import { asToolkitError, ToolkitError } from '../core/errors'
import { decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES } from './image-io'
import type { B13ProcessedResult } from './b13-types'

export async function processBlurDetectFile(
  file: File,
  rawConfig: unknown,
  options: { id: string },
): Promise<B13ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('FOCUS-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: BlurDetectConfig } = normalizeBlurDetectConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const analysis = analyzeBlurPixels(decoded.data, decoded.width, decoded.height, config.threshold)
    const entry = {
      tool: 'blur-detect',
      file: file.name,
      algorithm: BLUR_ALGORITHM,
      alphaSemantics: BLUR_ALPHA_SEMANTICS,
      notice: BLUR_NOTICE,
      ...analysis,
    }
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name: file.name,
      mime: 'application/json',
      bytes: blob.size,
      width: analysis.width,
      height: analysis.height,
      blob,
      score: analysis.score,
      threshold: analysis.threshold,
      blurred: analysis.blurred,
      kind: analysis.kind,
      validNeighborhoods: analysis.validNeighborhoods,
      sampleWidth: analysis.sampleWidth,
      sampleHeight: analysis.sampleHeight,
      transparentPixels: analysis.transparentPixels,
      visiblePixels: analysis.visiblePixels,
      partialPixels: analysis.partialPixels,
      totalPixels: analysis.totalPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'focus')
  }
}
