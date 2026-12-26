import { asToolkitError, ToolkitError } from '../core/errors'
import {
  detectIccFormat,
  inspectIccBytes,
  MAX_ICC_FILE_BYTES,
  MAX_ICC_PROFILE_BYTES,
  normalizeIccConfig,
  type IccInspection,
} from '../core/icc'
import { baseName, uniqueName } from './image-io'
import { inflateZlib, InflateLimitError } from './inflate'

export { DEFAULT_ICC_CONFIG, normalizeIccConfig } from '../core/icc'

export interface IccProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  inspection: IccInspection
  reportText: string
  inputFormat: string
}

export async function processIccFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<IccProcessedResult> {
  try {
    normalizeIccConfig(rawConfig)
    if (file.size > MAX_ICC_FILE_BYTES) {
      throw new ToolkitError('ICC-1004', `${file.name} is larger than ${Math.round(MAX_ICC_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!detectIccFormat(bytes)) {
      throw new ToolkitError('ICC-1003', 'only JPEG, PNG and WebP colour profiles are supported')
    }
    let inspection: IccInspection
    try {
      inspection = await inspectIccBytes(bytes, async (compressed, maxBytes) => {
        try {
          return await inflateZlib(compressed, maxBytes)
        } catch (error) {
          if (error instanceof InflateLimitError) {
            throw new ToolkitError('ICC-1004', `embedded ICC profile exceeds ${MAX_ICC_PROFILE_BYTES} bytes`)
          }
          throw error
        }
      })
    } catch (error) {
      if (error instanceof ToolkitError) throw error
      throw new ToolkitError('ICC-1003', error instanceof Error ? error.message : 'invalid colour profile')
    }
    if (inspection.profile && inspection.profile.actualBytes > MAX_ICC_PROFILE_BYTES) {
      throw new ToolkitError('ICC-1004', `embedded ICC profile exceeds ${MAX_ICC_PROFILE_BYTES} bytes`)
    }
    const report = {
      tool: 'icc-viewer',
      readOnly: true,
      inputFormat: inspection.inputFormat,
      hasProfile: inspection.hasProfile,
      profile: inspection.profile,
      warnings: inspection.warnings,
    }
    const reportText = JSON.stringify(report, null, 2)
    const blob = new Blob([reportText], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-icc.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      width: 0,
      height: 0,
      blob,
      inspection,
      reportText,
      inputFormat: inspection.inputFormat,
    }
  } catch (error) {
    throw asToolkitError(error, 'icc')
  }
}
