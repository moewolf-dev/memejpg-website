import { MAX_DITHER_EDGE, MAX_DITHER_PIXELS, ditherPixels, normalizeDitherConfig } from '../core/dither'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processDitherFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizeDitherConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'DITHER',
    'dither',
    'dithered',
    (decoded) => ditherPixels(decoded.data, decoded.width, decoded.height, config, { shouldCancel: options.isCancelled }),
    { maxPixels: MAX_DITHER_PIXELS, maxEdge: MAX_DITHER_EDGE },
    () => ({ mode: config.mode, levels: config.levels }),
  )
}
