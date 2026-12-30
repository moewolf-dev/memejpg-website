import { normalizeSpriteSplitConfig, cropSpriteFrame, spriteOutputName, validateSpriteFrameBounds, type SpriteSplitConfig } from '../core/sprite-split'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, buildZipBlob, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B13ProcessedResult } from './b13-types'

export async function processSpriteSplitFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B13ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('SPRITE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config, warnings }: { config: SpriteSplitConfig; warnings: unknown[] } = normalizeSpriteSplitConfig(rawConfig)
    if (config.frames.length === 0) {
      const reason = warnings.length > 0 ? 'invalid frame table' : 'frame table is required'
      throw new ToolkitError('SPRITE-1010', reason)
    }
    const decoded = await decodeFileToRgba(file)
    validateSpriteFrameBounds(config.frames, decoded.width, decoded.height)
    const entries: Array<{ name: string; blob: Blob }> = []
    for (const frame of config.frames) {
      if (options.isCancelled?.()) throw new ToolkitError('SPRITE-1010', 'cancelled')
      const cropped = cropSpriteFrame(decoded.data, decoded.width, decoded.height, frame)
      const blob = await sanitizedPng(cropped.data, cropped.width, cropped.height, 'SPRITE-1002')
      entries.push({ name: spriteOutputName(frame), blob })
    }
    const zip = await buildZipBlob(entries)
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name) || 'sprite'}-sprites.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: zip.size,
      width: decoded.width,
      height: decoded.height,
      blob: zip,
      frameCount: entries.length,
      frames: config.frames.map((frame) => ({ ...frame, output: spriteOutputName(frame) })),
    }
  } catch (error) {
    throw asToolkitError(error, 'sprite')
  }
}
