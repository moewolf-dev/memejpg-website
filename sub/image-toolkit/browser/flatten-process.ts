import { asToolkitError, ToolkitError } from '../core/errors'
import { flattenPixels, normalizeFlattenConfig, type FlattenConfig } from '../core/flatten'
import { stripPngMetadata } from '../core/png'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_FLATTEN_CONFIG, normalizeFlattenConfig } from '../core/flatten'

export interface FlattenProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  background: string
  format: string
  blendedPixels: number
  transparentPixels: number
  opaquePixels: number
  totalPixels: number
}

export async function processFlattenFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<FlattenProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('FLATTEN-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: FlattenConfig } = normalizeFlattenConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const result = flattenPixels(decoded.data, decoded.width, decoded.height, config.background)
    const mime = config.format === 'jpeg' ? 'image/jpeg' : 'image/png'
    const ext = config.format === 'jpeg' ? 'jpg' : 'png'
    const rawBlob = await rgbaToBlob(result.data, decoded.width, decoded.height, mime, mime === 'image/jpeg' ? 0.92 : undefined)
    let blob = rawBlob
    if (mime === 'image/png') {
      const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
      blob = new Blob([sanitized], { type: mime })
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-flattened.${ext}`, options.usedNames),
      mime,
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      background: config.background,
      format: config.format,
      blendedPixels: result.blendedPixels,
      transparentPixels: result.transparentPixels,
      opaquePixels: result.opaquePixels,
      totalPixels: result.totalPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'flatten')
  }
}
