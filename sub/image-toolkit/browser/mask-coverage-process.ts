import { analyzeMaskCoverage, MASK_ALPHA_SEMANTICS } from '../core/mask-coverage'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, uniqueName } from './image-io'
import { assertFileSize } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export async function processMaskCoverageFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    assertFileSize(file, 'MASK')
    void rawConfig
    const decoded = await decodeFileToRgba(file)
    if (options.isCancelled?.()) throw new ToolkitError('MASK-9001', 'cancelled')
    const result = analyzeMaskCoverage(decoded.data, decoded.width, decoded.height)
    const payload = { tool: 'mask-coverage', version: '1.0', file: file.name, ...result, alphaSemantics: MASK_ALPHA_SEMANTICS }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-mask-coverage.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      blob,
      ...result,
      tool: 'mask-coverage',
      version: '1.0',
    }
  } catch (error) {
    throw asToolkitError(error, 'mask')
  }
}
