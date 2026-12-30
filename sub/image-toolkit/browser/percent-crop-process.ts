import { cropPercentPixels, normalizePercentCropConfig } from '../core/percent-crop'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processPercentCropFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizePercentCropConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'CROP',
    'crop',
    'cropped',
    (decoded) => Promise.resolve(cropPercentPixels(decoded.data, decoded.width, decoded.height, config)),
    undefined,
    (result) => ({
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      rect: { x: result.x, y: result.y, width: result.width, height: result.height },
    }),
  )
}
