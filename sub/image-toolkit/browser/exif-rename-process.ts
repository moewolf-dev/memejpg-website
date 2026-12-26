import { asToolkitError, ToolkitError } from '../core/errors'
import {
  buildRenamePlan,
  normalizeExifRenameConfig,
  type RenamePlanEntry,
} from '../core/exif-rename'
import { parseImageMetadata } from '../core/exif'
import { buildZipBlob, datedName, uniqueName } from './image-io'

export {
  DEFAULT_EXIF_RENAME_CONFIG,
  MAX_RENAME_BASE,
  MAX_RENAME_PREFIX,
  normalizeExifRenameConfig,
} from '../core/exif-rename'

export const MAX_RENAME_FILES = 50
export const MAX_RENAME_FILE_BYTES = 32 * 1024 * 1024
export const MAX_RENAME_TOTAL_BYTES = 200 * 1024 * 1024
const RENAME_PREVIEW_BYTES = 1024 * 1024

export interface RenameProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  entries: RenamePlanEntry[]
  fallbackCount: number
  noTimeZoneCount: number
  fileCount: number
  totalInputBytes: number
}

export async function processExifRenameFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<RenameProcessedResult> {
  try {
    const { config } = normalizeExifRenameConfig(rawConfig)
    if (files.length === 0) throw new ToolkitError('RENAME-1006', 'no files selected')
    if (files.length > MAX_RENAME_FILES) {
      throw new ToolkitError('RENAME-1004', `too many files (max ${MAX_RENAME_FILES})`)
    }
    let totalInputBytes = 0
    for (const file of files) {
      if (file.size > MAX_RENAME_FILE_BYTES) {
        throw new ToolkitError('RENAME-1004', `${file.name} is larger than ${Math.round(MAX_RENAME_FILE_BYTES / 1024 / 1024)} MB`)
      }
      totalInputBytes += file.size
    }
    if (totalInputBytes > MAX_RENAME_TOTAL_BYTES) {
      throw new ToolkitError('RENAME-1004', `total input exceeds ${Math.round(MAX_RENAME_TOTAL_BYTES / 1024 / 1024)} MB`)
    }
    const inputs = []
    for (const file of files) {
      if (options.isCancelled?.()) throw new Error('cancelled')
      const head = new Uint8Array(await file.slice(0, Math.min(file.size, RENAME_PREVIEW_BYTES)).arrayBuffer())
      const metadata = parseImageMetadata(head, file.name, file.size)
      if (metadata.format !== 'jpeg') throw new ToolkitError('RENAME-1003', `${file.name} is not a JPEG file`)
      inputs.push({ name: file.name, lastModified: file.lastModified, tags: metadata.tags })
    }
    const plan = buildRenamePlan(inputs, config)
    const archive = await buildZipBlob(
      plan.entries.map((entry) => ({ name: entry.targetName, blob: files[entry.inputIndex] })),
    )
    if (options.isCancelled?.()) throw new Error('cancelled')
    return {
      id: options.id,
      name: uniqueName(datedName('renamed-photos', 'zip'), options.usedNames),
      mime: 'application/zip',
      bytes: archive.size,
      width: 0,
      height: 0,
      blob: archive,
      entries: plan.entries,
      fallbackCount: plan.entries.filter((entry) => entry.source === 'file-mtime').length,
      noTimeZoneCount: plan.entries.filter((entry) => entry.source !== 'file-mtime' && !entry.timeZoneKnown).length,
      fileCount: plan.entries.length,
      totalInputBytes,
    }
  } catch (error) {
    throw asToolkitError(error, 'rename')
  }
}
