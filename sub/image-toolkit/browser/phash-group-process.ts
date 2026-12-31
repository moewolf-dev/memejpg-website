import {
  blockMeanHash,
  buildPhashGroupReport,
  MAX_PHASH_EDGE,
  MAX_PHASH_FILE_BYTES,
  MAX_PHASH_FILES,
  MAX_PHASH_OPERATIONS,
  MAX_PHASH_PIXELS,
  MAX_PHASH_TOTAL_BYTES,
  MAX_PHASH_TOTAL_PIXELS,
  parsePhashConfig,
  phashGroupJson,
  type PhashFileInput,
} from '../core/phash-group'
import { asToolkitError, ToolkitError } from '../core/errors'
import { decodeFileToRgba, uniqueName } from './image-io'
import type { B14ProcessedResult } from './b14-types'

export async function processPhashGroupFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; ids?: string[]; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (!files.length) throw new ToolkitError('PHASH-1006', 'no files')
    if (files.length > MAX_PHASH_FILES) throw new ToolkitError('PHASH-1004', `at most ${MAX_PHASH_FILES} files`)
    const config = parsePhashConfig(rawConfig)
    let totalBytes = 0
    for (const file of files) {
      if (file.size > MAX_PHASH_FILE_BYTES) {
        throw new ToolkitError('PHASH-1004', `${file.name} is larger than ${Math.round(MAX_PHASH_FILE_BYTES / 1024 / 1024)} MB`)
      }
      totalBytes += file.size
      if (totalBytes > MAX_PHASH_TOTAL_BYTES) throw new ToolkitError('PHASH-1004', 'total file limit exceeded')
    }
    const inputs: PhashFileInput[] = []
    let totalPixels = 0
    let totalOperations = 0
    for (let index = 0; index < files.length; index += 1) {
      if (options.isCancelled?.()) throw new ToolkitError('PHASH-9001', 'cancelled')
      const file = files[index]
      const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_PHASH_PIXELS, maxEdge: MAX_PHASH_EDGE })
      if (options.isCancelled?.()) throw new ToolkitError('PHASH-9001', 'cancelled')
      totalPixels += decoded.width * decoded.height
      if (totalPixels > MAX_PHASH_TOTAL_PIXELS) throw new ToolkitError('PHASH-1004', 'total pixel limit exceeded')
      const hash = await blockMeanHash(decoded.data, decoded.width, decoded.height, config.bits, { shouldCancel: options.isCancelled })
      totalOperations += hash.operations
      if (totalOperations > MAX_PHASH_OPERATIONS) throw new ToolkitError('PHASH-1004', 'operation limit exceeded')
      if (options.isCancelled?.()) throw new ToolkitError('PHASH-9001', 'cancelled')
      inputs.push({
        id: options.ids?.[index] ?? `phash-${index + 1}`,
        index: index + 1,
        name: file.name,
        bytes: file.size,
        width: decoded.width,
        height: decoded.height,
        hash: hash.hash,
      })
    }
    const report = buildPhashGroupReport(inputs, config)
    const blob = new Blob([phashGroupJson(report)], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName('memejpg-phash-group.json', options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      width: 0,
      height: 0,
      blob,
      phash: report,
      totalPixels,
      operations: totalOperations,
    }
  } catch (error) {
    throw asToolkitError(error, 'phash')
  }
}
