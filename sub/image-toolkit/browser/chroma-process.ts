import { asToolkitError, ToolkitError } from '../core/errors'
import { normalizeChromaKeyConfig, chromaKeyPixels, type ChromaKeyConfig } from '../core/chroma'
import { stripPngMetadata } from '../core/png'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export {
  CHROMA_EDGE_MODES,
  DEFAULT_CHROMA_CONFIG,
  normalizeChromaKeyConfig,
} from '../core/chroma'

export interface ChromaProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  keyColor: string
  tolerance: number
  edgeMode: string
  softness: number
  keyedPixels: number
  softPixels: number
  totalPixels: number
}

export async function processChromaFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<ChromaProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('CHROMA-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: ChromaKeyConfig } = normalizeChromaKeyConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const result = chromaKeyPixels(decoded.data, decoded.width, decoded.height, config)
    const rawBlob = await rgbaToBlob(result.data, decoded.width, decoded.height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-transparent.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      keyColor: config.keyColor,
      tolerance: config.tolerance,
      edgeMode: config.edgeMode,
      softness: config.softness,
      keyedPixels: result.keyedPixels,
      softPixels: result.softPixels,
      totalPixels: result.totalPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'chroma')
  }
}
