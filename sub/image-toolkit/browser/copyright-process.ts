import { asToolkitError, ToolkitError } from '../core/errors'
import { normalizeCopyrightConfig, parseImageMetadata, writeJpegCopyright, type CopyrightConfig } from '../core/exif'
import { baseName, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'

export { DEFAULT_COPYRIGHT_CONFIG, normalizeCopyrightConfig } from '../core/exif'

export interface CopyrightProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number | null
  height: number | null
  blob: Blob
  artist: string
  copyright: string
  gpsPreserved: boolean
  bytesOutsideExifUnchanged: boolean
  verified: boolean
  reencoded: false
}

export async function processCopyrightFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<CopyrightProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('COPYRIGHT-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: CopyrightConfig } = normalizeCopyrightConfig(rawConfig)
    if (!config.artist && !config.copyright) throw new ToolkitError('COPYRIGHT-1001', 'enter Artist or Copyright')
    const bytes = new Uint8Array(await file.arrayBuffer())
    const result = writeJpegCopyright(bytes, config)
    const meta = parseImageMetadata(result.bytes, file.name, result.bytes.length)
    const blob = new Blob([result.bytes], { type: 'image/jpeg' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-copyright.jpg`, options.usedNames),
      mime: 'image/jpeg',
      bytes: result.bytes.length,
      width: meta.width,
      height: meta.height,
      blob,
      artist: result.artist,
      copyright: result.copyright,
      gpsPreserved: result.gpsPreserved,
      bytesOutsideExifUnchanged: result.bytesOutsideExifUnchanged,
      verified: result.verified,
      reencoded: false,
    }
  } catch (error) {
    throw asToolkitError(error, 'copyright')
  }
}
