import { asToolkitError, ToolkitError } from '../core/errors'
import { stripPngMetadata } from '../core/png'
import {
  MAX_UNSHARP_EDGE,
  MAX_UNSHARP_OPERATIONS,
  MAX_UNSHARP_PIXELS,
  normalizeUnsharpConfig,
  unsharpMaskPixels,
  unsharpOperations,
  type UnsharpConfig,
} from '../core/unsharp'
import { baseName, decodeFileToRgba, rgbaToBlob, uniqueName } from './image-io'

export {
  DEFAULT_UNSHARP_CONFIG,
  gaussianKernel,
  MAX_UNSHARP_AMOUNT,
  MAX_UNSHARP_EDGE,
  MAX_UNSHARP_OPERATIONS,
  MAX_UNSHARP_PIXELS,
  MAX_UNSHARP_RADIUS,
  MAX_UNSHARP_THRESHOLD,
  normalizeUnsharpConfig,
  unsharpOperations,
} from '../core/unsharp'

export const MAX_UNSHARP_FILE_BYTES = 32 * 1024 * 1024

export interface UnsharpProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  radius: number
  amount: number
  threshold: number
  modifiedPixels: number
  totalPixels: number
  operations: number
}

export async function processUnsharpFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<UnsharpProcessedResult> {
  try {
    if (file.size > MAX_UNSHARP_FILE_BYTES) {
      throw new ToolkitError('USM-1004', `${file.name} is larger than ${Math.round(MAX_UNSHARP_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: UnsharpConfig } = normalizeUnsharpConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const { width, height, data } = decoded
    if (width > MAX_UNSHARP_EDGE || height > MAX_UNSHARP_EDGE || width * height > MAX_UNSHARP_PIXELS) {
      throw new ToolkitError('USM-1004', `image exceeds ${MAX_UNSHARP_EDGE} px edge or ${MAX_UNSHARP_PIXELS} pixels for unsharp mask`)
    }
    const operations = unsharpOperations(width, height, config.radius)
    if (operations > MAX_UNSHARP_OPERATIONS) {
      throw new ToolkitError('USM-1004', `estimated ${operations} operations exceeds the ${MAX_UNSHARP_OPERATIONS} budget; lower radius or pixel count`)
    }
    const result = await unsharpMaskPixels(data, width, height, config, { shouldCancel: options.isCancelled })
    if (options.isCancelled?.()) throw new Error('cancelled')
    const rawBlob = await rgbaToBlob(result.data, width, height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-sharpened.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width,
      height,
      blob,
      radius: config.radius,
      amount: config.amount,
      threshold: config.threshold,
      modifiedPixels: result.modifiedPixels,
      totalPixels: result.totalPixels,
      operations: result.operations,
    }
  } catch (error) {
    throw asToolkitError(error, 'usm')
  }
}
