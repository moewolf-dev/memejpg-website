import { MAX_POLAR_OUTPUT_PIXELS, warpPolarPixels } from '../core/warp-polar'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processWarpPolarFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  return processSinglePngFile(
    file,
    rawConfig,
    options,
    'POLAR',
    'polar',
    'polar',
    (decoded) => warpPolarPixels(decoded.data, decoded.width, decoded.height, rawConfig, { shouldCancel: options.isCancelled }),
    undefined,
    (result) => {
      const { data: _data, ...meta } = result
      void _data
      return { polar: meta }
    },
  )
}

export const MAX_POLAR_PROCESS_PIXELS = MAX_POLAR_OUTPUT_PIXELS
