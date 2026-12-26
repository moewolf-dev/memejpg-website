import { asToolkitError, ToolkitError } from '../core/errors'
import { normalizeSizeConfig, probeImageSize, type ImageSizeFormat } from '../core/size-report'
import { MAX_TOOLKIT_FILE_BYTES } from './image-io'

export { DEFAULT_SIZE_CONFIG, normalizeSizeConfig } from '../core/size-report'

export const MAX_SIZE_REPORT_FILES = 100
const HEADER_BYTES = 1024 * 1024

export interface SizeReportResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  format: ImageSizeFormat
  blob: Blob
}

export async function processSizeFile(
  file: File,
  rawConfig: unknown,
  options: { id: string },
): Promise<SizeReportResult> {
  try {
    normalizeSizeConfig(rawConfig)
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('SIZE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const head = new Uint8Array(await file.slice(0, Math.min(file.size, HEADER_BYTES)).arrayBuffer())
    const info = probeImageSize(head)
    if (!info) throw new ToolkitError('SIZE-1003', 'unsupported or corrupt image header')
    const record = { name: file.name, format: info.format, width: info.width, height: info.height, bytes: file.size }
    return {
      id: options.id,
      name: file.name,
      mime: 'application/json',
      bytes: file.size,
      width: info.width,
      height: info.height,
      format: info.format,
      blob: new Blob([JSON.stringify(record)], { type: 'application/json' }),
    }
  } catch (error) {
    throw asToolkitError(error, 'size')
  }
}
