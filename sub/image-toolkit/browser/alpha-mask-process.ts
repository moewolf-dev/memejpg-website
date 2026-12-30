import { applyAlphaMaskPixels } from '../core/alpha-mask'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import { assertFileSize } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export async function processAlphaMaskFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    void rawConfig
    if (files.length !== 2) throw new ToolkitError('ALPHAMASK-1006', 'need base then mask')
    for (const file of files) assertFileSize(file, 'ALPHAMASK')
    const base = await decodeFileToRgba(files[0])
    if (options.isCancelled?.()) throw new ToolkitError('ALPHAMASK-9001', 'cancelled')
    const mask = await decodeFileToRgba(files[1])
    if (options.isCancelled?.()) throw new ToolkitError('ALPHAMASK-9001', 'cancelled')
    const result = await applyAlphaMaskPixels(base.data, base.width, base.height, mask.data, mask.width, mask.height, { shouldCancel: options.isCancelled })
    const blob = await sanitizedPng(result.data, result.width, result.height, 'ALPHAMASK-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-alpha-mask.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
    }
  } catch (error) {
    throw asToolkitError(error, 'alphamask')
  }
}
