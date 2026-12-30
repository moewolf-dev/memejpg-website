import { mergeChannels, normalizeChannelMergeConfig, type ChannelMergeConfig, type GrayChannelSource } from '../core/channel-merge'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import { assertFileSize } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export async function processChannelMergeFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    const { config }: { config: ChannelMergeConfig } = normalizeChannelMergeConfig(rawConfig)
    const expected = config.alpha ? 4 : 3
    if (files.length !== expected) throw new ToolkitError('MERGE-1006', `channel-merge needs exactly ${expected} files`)
    for (const file of files) assertFileSize(file, 'MERGE')
    const sources: GrayChannelSource[] = []
    for (const file of files) {
      const decoded = await decodeFileToRgba(file)
      if (options.isCancelled?.()) throw new ToolkitError('MERGE-9001', 'cancelled')
      sources.push({ data: decoded.data, width: decoded.width, height: decoded.height })
    }
    const result = mergeChannels(sources, config)
    const blob = await sanitizedPng(result.data, result.width, result.height, 'MERGE-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-merged.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      channels: result.channels,
      hasAlpha: result.hasAlpha,
      transparentPixels: result.transparentPixels,
      partialAlphaPixels: result.partialAlphaPixels,
      opaquePixels: result.opaquePixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'merge')
  }
}
