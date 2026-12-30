import { normalizeRotateExpandConfig, rotateExpandPixels } from '../core/rotate-expand'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processRotateExpandFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizeRotateExpandConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'ROTATE',
    'rotate',
    'rotated',
    (decoded) => Promise.resolve(rotateExpandPixels(decoded.data, decoded.width, decoded.height, config)),
    undefined,
    (result, _file, _name, _used, decoded) => ({
      sourceWidth: decoded.width,
      sourceHeight: decoded.height,
      angle: result.angle,
      background: 'transparent',
      interpolation: 'nearest-neighbor',
      mappedPixels: result.mappedPixels,
      backgroundPixels: result.backgroundPixels,
    }),
  )
}
