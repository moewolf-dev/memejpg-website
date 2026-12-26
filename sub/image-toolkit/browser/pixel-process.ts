import { asToolkitError, ToolkitError } from '../core/errors'
import {
  MAX_PIXEL_OUTPUT_EDGE,
  MAX_PIXEL_OUTPUT_PIXELS,
  nearestUpscale,
  normalizePixelNearestConfig,
  type PixelNearestConfig,
} from '../core/pixel-nearest'
import { stripPngMetadata } from '../core/png'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export {
  DEFAULT_PIXEL_NEAREST_CONFIG,
  MAX_PIXEL_FACTOR,
  MAX_PIXEL_OUTPUT_EDGE,
  MAX_PIXEL_OUTPUT_PIXELS,
  MIN_PIXEL_FACTOR,
  normalizePixelNearestConfig,
} from '../core/pixel-nearest'

export interface PixelProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  factor: number
  outputWidth: number
  outputHeight: number
  totalPixels: number
}

export async function processPixelFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<PixelProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('PIXEL-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: PixelNearestConfig } = normalizePixelNearestConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const outputWidth = decoded.width * config.factor
    const outputHeight = decoded.height * config.factor
    if (
      outputWidth > MAX_PIXEL_OUTPUT_EDGE ||
      outputHeight > MAX_PIXEL_OUTPUT_EDGE ||
      outputWidth * outputHeight > MAX_PIXEL_OUTPUT_PIXELS
    ) {
      throw new ToolkitError('PIXEL-1004', `output ${outputWidth}×${outputHeight} exceeds ${MAX_PIXEL_OUTPUT_EDGE}px edge or ${MAX_PIXEL_OUTPUT_PIXELS} pixels`)
    }
    const result = nearestUpscale(decoded.data, decoded.width, decoded.height, config.factor)
    const rawBlob = await rgbaToBlob(result.data, result.width, result.height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-x${config.factor}.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      factor: config.factor,
      outputWidth: result.width,
      outputHeight: result.height,
      totalPixels: result.width * result.height,
    }
  } catch (error) {
    throw asToolkitError(error, 'pixel')
  }
}
