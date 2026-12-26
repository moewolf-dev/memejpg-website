import { asToolkitError, ToolkitError } from '../core/errors'
import {
  inspectSignature,
  MAGIC_HEAD_BYTES,
  MAX_MAGIC_FILE_BYTES,
  normalizeMagicConfig,
  type SignatureMatch,
} from '../core/magic-detect'
import { baseName, uniqueName } from './image-io'

export {
  DEFAULT_MAGIC_CONFIG,
  MAGIC_HEAD_BYTES,
  MAX_MAGIC_FILE_BYTES,
  normalizeMagicConfig,
} from '../core/magic-detect'

export interface MagicProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  detected: SignatureMatch | null
  declaredExtension: string | null
  declaredMime: string | null
  extensionMatches: boolean | null
  mimeMatches: boolean | null
  warnings: string[]
  headerBytesRead: number
}

export async function processMagicFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<MagicProcessedResult> {
  try {
    normalizeMagicConfig(rawConfig)
    if (file.size > MAX_MAGIC_FILE_BYTES) {
      throw new ToolkitError('MAGIC-1004', `${file.name} is larger than ${Math.round(MAX_MAGIC_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const head = new Uint8Array(await file.slice(0, Math.min(file.size, MAGIC_HEAD_BYTES)).arrayBuffer())
    const report = inspectSignature(file.name, file.type, head)
    const payload = {
      tool: 'magic-format-detect',
      headerOnly: true,
      executed: false,
      previewed: false,
      integrityGuaranteed: false,
      securityGuaranteed: false,
      headerBytesRead: report.headerBytesRead,
      headerLimitBytes: MAGIC_HEAD_BYTES,
      file: {
        name: file.name,
        size: file.size,
        declaredExtension: report.declaredExtension,
        declaredMime: report.declaredMime,
      },
      detected: report.detected,
      matches: { extension: report.extensionMatches, mime: report.mimeMatches },
      warnings: report.warnings,
      disclaimer: 'Magic bytes identify only the leading signature; they do not prove the file is complete, valid, or safe.',
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-signature.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      width: 0,
      height: 0,
      blob,
      detected: report.detected,
      declaredExtension: report.declaredExtension,
      declaredMime: report.declaredMime,
      extensionMatches: report.extensionMatches,
      mimeMatches: report.mimeMatches,
      warnings: report.warnings,
      headerBytesRead: report.headerBytesRead,
    }
  } catch (error) {
    throw asToolkitError(error, 'magic')
  }
}
