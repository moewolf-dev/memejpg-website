import { asToolkitError, ToolkitError } from '../core/errors'
import { extractExifThumbnail, MAX_THUMBNAIL_BYTES, type ThumbnailExtractionReason } from '../core/exif'
import { baseName, uniqueName } from './image-io'

export const MAX_THUMBNAIL_FILE_BYTES = 32 * 1024 * 1024
export { MAX_THUMBNAIL_BYTES }

export interface ThumbnailProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  found: boolean
  reason: ThumbnailExtractionReason
  warnings: string[]
  declaredLength: number | null
  availableLength: number | null
  offset: number | null
}

export async function processThumbnailFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<ThumbnailProcessedResult> {
  try {
    void rawConfig
    if (file.size > MAX_THUMBNAIL_FILE_BYTES) {
      throw new ToolkitError('THUMB-1004', `${file.name} is larger than ${Math.round(MAX_THUMBNAIL_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    const extracted = extractExifThumbnail(bytes, MAX_THUMBNAIL_BYTES)
    if (extracted.reason === 'invalid-jpeg') throw new ToolkitError('THUMB-1003', 'not a valid JPEG file')
    if (extracted.reason === 'too-large') {
      throw new ToolkitError('THUMB-1004', `embedded thumbnail exceeds ${MAX_THUMBNAIL_BYTES} bytes`)
    }
    if (extracted.found && extracted.bytes) {
      const blob = new Blob([extracted.bytes], { type: 'image/jpeg' })
      return {
        id: options.id,
        name: uniqueName(`${baseName(file.name)}-thumbnail.jpg`, options.usedNames),
        mime: 'image/jpeg',
        bytes: blob.size,
        width: extracted.width ?? 0,
        height: extracted.height ?? 0,
        blob,
        found: true,
        reason: 'found',
        warnings: [],
        declaredLength: extracted.declaredLength,
        availableLength: extracted.availableLength,
        offset: extracted.offset,
      }
    }
    const report = JSON.stringify(
      {
        tool: 'extract-thumbnail',
        inputFormat: 'jpeg',
        found: false,
        reason: extracted.reason,
        warnings: extracted.warnings,
        declaredLength: extracted.declaredLength,
        availableLength: extracted.availableLength,
        offset: extracted.offset,
      },
      null,
      2,
    )
    const blob = new Blob([report], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-thumbnail-report.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      width: 0,
      height: 0,
      blob,
      found: false,
      reason: extracted.reason,
      warnings: extracted.warnings,
      declaredLength: extracted.declaredLength,
      availableLength: extracted.availableLength,
      offset: extracted.offset,
    }
  } catch (error) {
    throw asToolkitError(error, 'thumb')
  }
}
