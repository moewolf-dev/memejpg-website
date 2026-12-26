import { asToolkitError, ToolkitError } from '../core/errors'
import { stripPngMetadata } from '../core/png'
import { normalizeRgbSplitConfig, RGB_CHANNEL_KEYS, splitRgbChannels, type RgbChannelKey } from '../core/rgb-split'
import { baseName, buildZipBlob, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_RGB_SPLIT_CONFIG, normalizeRgbSplitConfig, RGB_CHANNEL_KEYS } from '../core/rgb-split'

export interface RgbChannelTile {
  key: RgbChannelKey
  name: string
  width: number
  height: number
  bytes: number
  blob: Blob
}

export interface RgbSplitProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  archive: Blob
  channels: RgbChannelTile[]
  transparentPixels: number
  partialAlphaPixels: number
  totalPixels: number
}

export async function processRgbSplitFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<RgbSplitProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('RGB-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    normalizeRgbSplitConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const split = splitRgbChannels(decoded.data, decoded.width, decoded.height)
    const base = baseName(file.name)
    const channels: RgbChannelTile[] = []
    for (const key of RGB_CHANNEL_KEYS) {
      const rawBlob = await rgbaToBlob(split[key], decoded.width, decoded.height, 'image/png')
      const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
      const blob = new Blob([sanitized], { type: 'image/png' })
      channels.push({
        key,
        name: uniqueName(`${base}-${key}.png`, options.usedNames),
        width: decoded.width,
        height: decoded.height,
        bytes: blob.size,
        blob,
      })
    }
    const archive = await buildZipBlob(channels.map((channel) => ({ name: channel.name, blob: channel.blob })))
    return {
      id: options.id,
      name: uniqueName(`${base}-rgb-channels.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: archive.size,
      width: decoded.width,
      height: decoded.height,
      blob: channels[0].blob,
      archive,
      channels,
      transparentPixels: split.transparentPixels,
      partialAlphaPixels: split.partialAlphaPixels,
      totalPixels: split.totalPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'rgb')
  }
}
