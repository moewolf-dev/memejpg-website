import { blendPixels, normalizeBlendConfig, type BlendConfig } from '../core/blend-modes'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B13ProcessedResult } from './b13-types'

export async function processBlendFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B13ProcessedResult> {
  try {
    if (files.length !== 2) throw new ToolkitError('BLEND-1006', 'blend modes need exactly two files: base then top')
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('BLEND-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const { config }: { config: BlendConfig } = normalizeBlendConfig(rawConfig)
    const base = await decodeFileToRgba(files[0])
    const top = await decodeFileToRgba(files[1])
    if (options.isCancelled?.()) throw new ToolkitError('BLEND-9001', 'cancelled')
    const result = blendPixels(base.data, base.width, base.height, top.data, top.width, top.height, config)
    const blob = await sanitizedPng(result.data, result.width, result.height, 'BLEND-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-blended.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      mode: result.mode,
      align: result.align,
      offsetX: result.offsetX,
      offsetY: result.offsetY,
      baseWidth: base.width,
      baseHeight: base.height,
      topWidth: top.width,
      topHeight: top.height,
      blendedPixels: result.blendedPixels,
      totalPixels: result.totalPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'blend')
  }
}
