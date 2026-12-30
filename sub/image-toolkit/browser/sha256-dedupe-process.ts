import { detectImageSignature } from '../core/magic-detect'
import { MAX_DEDUPE_FILE_BYTES, MAX_DEDUPE_FILES, MAX_DEDUPE_TOTAL_BYTES, dedupeCsv, dedupeJson, sha256DedupeSources, type DedupeSource } from '../core/sha256-dedupe'
import { ToolkitError } from '../core/errors'
import { isSupportedRasterFile, uniqueName } from './image-io'
import type { B14ProcessedResult } from './b14-types'

async function readDedupeBlob(blob: Blob): Promise<Uint8Array> {
  try {
    return new Uint8Array(await blob.arrayBuffer())
  } catch {
    throw new ToolkitError('SHA256-1002', 'cannot read file')
  }
}

export async function processSha256DedupeFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; ids?: string[]; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  void rawConfig
  if (!files.length) throw new ToolkitError('SHA256-1006', 'no files')
  if (files.length > MAX_DEDUPE_FILES) throw new ToolkitError('SHA256-1004', 'limit exceeded')
  let total = 0
  for (const file of files) {
    if (!isSupportedRasterFile(file)) throw new ToolkitError('SHA256-1003', 'unsupported')
    if (file.size > MAX_DEDUPE_FILE_BYTES) throw new ToolkitError('SHA256-1004', 'limit exceeded')
    total += file.size
    if (total > MAX_DEDUPE_TOTAL_BYTES) throw new ToolkitError('SHA256-1004', 'limit exceeded')
  }
  const sources: DedupeSource[] = files.map((file, index) => ({
    id: options.ids?.[index] || `dedupe-${index + 1}`,
    name: file.name,
    size: file.size,
    readBytes: async () => {
      const bytes = await readDedupeBlob(file)
      const sig = detectImageSignature(bytes)
      if (!sig || sig.format === 'tiff' || sig.format === 'ico' || sig.format === 'heif') throw new ToolkitError('SHA256-1003', 'unsupported')
      return bytes
    },
    readChunk: (offset, length) => readDedupeBlob(file.slice(offset, offset + length)),
  }))
  const report = await sha256DedupeSources(sources, { shouldCancel: options.isCancelled })
  const json = new Blob([dedupeJson(report)], { type: 'application/json' })
  const csvName = uniqueName('memejpg-sha256-dedupe.csv', options.usedNames)
  return {
    id: options.id,
    name: uniqueName('memejpg-sha256-dedupe.json', options.usedNames),
    mime: 'application/json',
    bytes: json.size,
    width: 0,
    height: 0,
    blob: json,
    csvBlob: new Blob([dedupeCsv(report)], { type: 'text/csv;charset=utf-8' }),
    csvName,
    dedupe: report,
  }
}
