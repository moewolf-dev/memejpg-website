import { asToolkitError, ToolkitError } from '../core/errors'
import { circleCropPixels, normalizeCircleCropConfig, type CircleCropConfig, type CircleCropShape } from '../core/circle-crop'
import { stripPngMetadata } from '../core/png'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_CIRCLE_CROP_CONFIG, normalizeCircleCropConfig } from '../core/circle-crop'

export interface CircleCropProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  shape: CircleCropShape
  radius: number
  radiusPx: number
  offsetX: number
  offsetY: number
  side: number
  transparentPixels: number
  opaquePixels: number
  partialPixels: number
  totalPixels: number
}

export async function processCircleCropFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<CircleCropProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('CROP-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: CircleCropConfig } = normalizeCircleCropConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const result = circleCropPixels(decoded.data, decoded.width, decoded.height, config)
    const rawBlob = await rgbaToBlob(result.data, result.width, result.height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-${config.shape}.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      shape: config.shape,
      radius: config.radius,
      radiusPx: result.radiusPx,
      offsetX: result.offsetX,
      offsetY: result.offsetY,
      side: result.side,
      transparentPixels: result.transparentPixels,
      opaquePixels: result.opaquePixels,
      partialPixels: result.partialPixels,
      totalPixels: result.totalPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'crop')
  }
}
