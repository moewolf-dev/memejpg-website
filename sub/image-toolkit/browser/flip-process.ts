import { asToolkitError, ToolkitError } from '../core/errors'
import { flipPixels, normalizeFlipConfig, type FlipConfig } from '../core/flip'
import { stripPngMetadata } from '../core/png'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_FLIP_CONFIG, normalizeFlipConfig } from '../core/flip'

export interface FlipProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  horizontal: boolean
  vertical: boolean
  totalPixels: number
  alphaPreserved: boolean
}

export async function processFlipFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<FlipProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('FLIP-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: FlipConfig } = normalizeFlipConfig(rawConfig)
    if (!config.horizontal && !config.vertical) throw new ToolkitError('FLIP-1001', 'choose horizontal or vertical flip')
    const decoded = await decodeFileToRgba(file)
    const result = flipPixels(decoded.data, decoded.width, decoded.height, config)
    const rawBlob = await rgbaToBlob(result.data, result.width, result.height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-flip.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      horizontal: result.horizontal,
      vertical: result.vertical,
      totalPixels: result.totalPixels,
      alphaPreserved: true,
    }
  } catch (error) {
    throw asToolkitError(error, 'flip')
  }
}
