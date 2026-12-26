import { asToolkitError, ToolkitError } from '../core/errors'
import { stripPngMetadata } from '../core/png'
import { normalizeReplaceConfig, replaceColorPixels, type ReplaceConfig } from '../core/replace'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_REPLACE_CONFIG, normalizeReplaceConfig } from '../core/replace'

export interface ReplaceProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  target: string
  replacement: string
  tolerance: number
  replaced: number
  total: number
}

export async function processReplaceFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<ReplaceProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('REPLACE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: ReplaceConfig } = normalizeReplaceConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const result = replaceColorPixels(decoded.data, decoded.width, decoded.height, config)
    const rawBlob = await rgbaToBlob(result.data, decoded.width, decoded.height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-replaced.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      target: config.target,
      replacement: config.replacement,
      tolerance: config.tolerance,
      replaced: result.replaced,
      total: result.total,
    }
  } catch (error) {
    throw asToolkitError(error, 'replace')
  }
}
