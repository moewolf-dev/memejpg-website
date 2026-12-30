import { MAX_MEDIAN_EDGE, MAX_MEDIAN_PIXELS, medianDenoisePixels } from '../core/median-denoise'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processMedianDenoiseFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  return processSinglePngFile(
    file,
    rawConfig,
    options,
    'MEDIAN',
    'median',
    'denoised',
    async (decoded) => {
      const result = await medianDenoisePixels(decoded.data, decoded.width, decoded.height, { shouldCancel: options.isCancelled })
      return { ...result, width: decoded.width, height: decoded.height }
    },
    { maxPixels: MAX_MEDIAN_PIXELS, maxEdge: MAX_MEDIAN_EDGE },
    (result) => ({ modifiedPixels: result.modifiedPixels, totalPixels: result.totalPixels, operations: result.operations }),
  )
}
