import { equalizeHistogramPixels } from '../core/histogram-equalize'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processHistogramEqualizeFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  return processSinglePngFile(file, rawConfig, options, 'HISTEQ', 'histeq', 'equalized', (decoded) =>
    equalizeHistogramPixels(decoded.data, decoded.width, decoded.height, { shouldCancel: options.isCancelled }),
  )
}
