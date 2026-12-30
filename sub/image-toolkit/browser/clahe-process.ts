import { MAX_CLAHE_EDGE, MAX_CLAHE_PIXELS, clahePixels, normalizeClaheConfig } from '../core/clahe'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processClaheFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizeClaheConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'CLAHE',
    'clahe',
    'clahe',
    (decoded) => clahePixels(decoded.data, decoded.width, decoded.height, config, { shouldCancel: options.isCancelled }),
    { maxPixels: MAX_CLAHE_PIXELS, maxEdge: MAX_CLAHE_EDGE },
    (result) => ({
      clipLimit: result.clipLimit,
      tiles: result.tiles,
      tileWidth: result.tileWidth,
      tileHeight: result.tileHeight,
      operations: result.operations,
    }),
  )
}
