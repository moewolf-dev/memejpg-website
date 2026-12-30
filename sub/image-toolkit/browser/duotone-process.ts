import { duotonePixels, normalizeDuotoneConfig } from '../core/duotone'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B11ProcessedResult } from './b11-types'

export async function processDuotoneFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<B11ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('DUOTONE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const decoded = await decodeFileToRgba(file)
    const { config } = normalizeDuotoneConfig(rawConfig)
    const out = duotonePixels(decoded.data, decoded.width, decoded.height, config)
    const blob = await sanitizedPng(out.data, out.width, out.height, 'DUOTONE-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-duotone.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: out.width,
      height: out.height,
      blob,
      totalPixels: out.totalPixels,
      shadow: out.shadow,
      highlight: out.highlight,
      alphaPreserved: out.alphaPreserved,
    }
  } catch (error) {
    throw asToolkitError(error, 'duotone')
  }
}
