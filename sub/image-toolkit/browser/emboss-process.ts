import { embossPixels } from '../core/emboss'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processEmbossFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  return processSinglePngFile(
    file,
    rawConfig,
    options,
    'EMBOSS',
    'emboss',
    'embossed',
    (decoded) => embossPixels(decoded.data, decoded.width, decoded.height, { shouldCancel: options.isCancelled }),
    { maxPixels: 4_000_000, maxEdge: 8192 },
  )
}
