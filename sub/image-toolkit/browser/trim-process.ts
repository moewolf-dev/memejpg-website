import { ToolkitError, asToolkitError } from '../core/errors'
import { cropRgba, DEFAULT_TRIM_CONFIG, normalizeTrimConfig, trimBounds, type TrimBounds, type TrimConfig } from '../core/trim'
import { baseName, decodeFileToRgba, isJpegLike, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_TRIM_CONFIG, normalizeTrimConfig }

export interface TrimProcessedFile {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  sourceWidth: number
  sourceHeight: number
  bounds: TrimBounds
  blob: Blob
}

export async function processTrimFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<TrimProcessedFile> {
  try {
    const { config }: { config: TrimConfig } = normalizeTrimConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const bounds = trimBounds(decoded.data, decoded.width, decoded.height, {
      mode: config.mode,
      tolerance: config.tolerance,
    })
    if (!bounds.trimmed) {
      throw new ToolkitError('TRIM-1002', 'no border was found to trim')
    }
    const cropped = cropRgba(decoded.data, decoded.width, bounds)
    const jpeg = config.format === 'jpeg' || (config.format === 'auto' && isJpegLike(file.name, file.type))
    const mime = jpeg ? 'image/jpeg' : 'image/png'
    const blob = await rgbaToBlob(cropped, bounds.width, bounds.height, mime, jpeg ? 0.92 : undefined)
    const ext = jpeg ? 'jpg' : 'png'
    const name = uniqueName(`${baseName(file.name)}-trim.${ext}`, options.usedNames)
    return {
      id: options.id,
      name,
      mime,
      bytes: blob.size,
      width: bounds.width,
      height: bounds.height,
      sourceWidth: decoded.width,
      sourceHeight: decoded.height,
      bounds,
      blob,
    }
  } catch (error) {
    throw asToolkitError(error, 'trim')
  }
}
