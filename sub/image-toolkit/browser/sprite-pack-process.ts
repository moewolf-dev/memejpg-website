import { normalizeSpritePackConfig, packSprites, safeSpritePackName, type SpritePackConfig } from '../core/sprite-pack'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, buildZipBlob, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processSpritePackFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (files.length < 1 || files.length > 20) throw new ToolkitError('PACK-1001', 'sprite-pack accepts 1-20 files')
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('PACK-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const { config }: { config: SpritePackConfig } = normalizeSpritePackConfig(rawConfig)
    const sprites = []
    for (const file of files) {
      const decoded = await decodeFileToRgba(file)
      if (options.isCancelled?.()) throw new ToolkitError('PACK-9001', 'cancelled')
      sprites.push({ name: file.name, width: decoded.width, height: decoded.height, data: decoded.data })
    }
    const packed = packSprites(sprites, config)
    const atlas = await sanitizedPng(packed.data, packed.width, packed.height, 'PACK-1002')
    const json = new Blob([JSON.stringify({ frames: packed.frames }, null, 2)], { type: 'application/json' })
    const zip = await buildZipBlob([
      { name: 'atlas.png', blob: atlas },
      { name: 'atlas.json', blob: json },
    ])
    const stem = safeSpritePackName(baseName(files[0].name), new Set())
    return {
      id: options.id,
      name: uniqueName(`${stem}-sprite-pack.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: zip.size,
      width: packed.width,
      height: packed.height,
      blob: zip,
      frameCount: packed.frames.length,
      frames: packed.frames,
      sourceCount: packed.sourceCount,
      padding: packed.padding,
      maxWidth: packed.maxWidth,
    }
  } catch (error) {
    throw asToolkitError(error, 'pack')
  }
}
