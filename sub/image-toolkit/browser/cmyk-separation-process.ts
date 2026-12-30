import {
  CMYK_CHANNEL_KEYS,
  CMYK_INK_SCALE,
  CMYK_PNG_SCALE,
  CMYK_SEMANTICS,
  MAX_CMYK_EDGE,
  MAX_CMYK_PIXELS,
  cmykSeparatePixels,
  type CmykChannelKey,
  type CmykReport,
} from '../core/cmyk-separation'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, buildZipBlob, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export interface CmykChannelFile {
  key: CmykChannelKey
  name: string
  width: number
  height: number
  bytes: number
  blob: Blob
}

export async function processCmykSeparationFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    void rawConfig
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('CMYK-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('CMYK-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_CMYK_PIXELS, maxEdge: MAX_CMYK_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('CMYK-9001', 'cancelled')
    const separated = await cmykSeparatePixels(decoded.data, decoded.width, decoded.height, { shouldCancel: options.isCancelled })
    const base = baseName(file.name)
    const files: CmykChannelFile[] = []
    for (const key of CMYK_CHANNEL_KEYS) {
      if (options.isCancelled?.()) throw new ToolkitError('CMYK-9001', 'cancelled')
      const name = uniqueName(`${base}-cmyk-${key}.png`, options.usedNames)
      const blob = await sanitizedPng(separated[key], decoded.width, decoded.height, 'CMYK-1002')
      files.push({ key, name, width: decoded.width, height: decoded.height, bytes: blob.size, blob })
    }
    const archiveName = uniqueName(`${base}-cmyk-separation.zip`, options.usedNames)
    const archive = await buildZipBlob(files.map((channel) => ({ name: channel.name, blob: channel.blob })))
    const report: CmykReport = {
      width: decoded.width,
      height: decoded.height,
      totalPixels: separated.totalPixels,
      transparentPixels: separated.transparentPixels,
      partialAlphaPixels: separated.partialAlphaPixels,
      operations: separated.operations,
      channels: files.map((channel) => ({ key: channel.key, name: channel.name, width: channel.width, height: channel.height, bytes: channel.bytes })),
      inkScale: CMYK_INK_SCALE,
      pngScale: CMYK_PNG_SCALE,
      semantics: CMYK_SEMANTICS,
    }
    return {
      id: options.id,
      name: archiveName,
      mime: 'application/zip',
      bytes: archive.size,
      width: decoded.width,
      height: decoded.height,
      blob: files[0].blob,
      cmyk: report,
      cmykFiles: files,
      cmykZip: archive,
    }
  } catch (error) {
    throw asToolkitError(error, 'cmyk')
  }
}
