import { ToolkitError as E } from './errors'
import { detectImageSignature } from './magic-detect'
import { probeImageSize } from './size-report'

export const MAX_DAMAGE_FILES = 20
export const MAX_DAMAGE_FILE_BYTES = 64 * 1024 * 1024
export const MAX_DAMAGE_TOTAL_BYTES = 300 * 1024 * 1024
export const MAX_DAMAGE_PIXELS = 16_777_216
export const MAX_DAMAGE_EDGE = 8192
export const DAMAGE_HEAD_BYTES = 4096
export const DAMAGE_DECODABLE_FORMATS = ['png', 'jpeg', 'gif', 'webp', 'bmp'] as const
const DECODABLE_FORMAT_SET = new Set<string>(DAMAGE_DECODABLE_FORMATS)

export type DamageStatus = 'ok' | 'unsupported' | 'unrecognized' | 'failed' | 'uncertain' | 'limited'

export type DamageReason =
  | 'decoded'
  | 'active-markup-blocked'
  | 'unknown-signature'
  | 'decoder-api-unavailable'
  | 'unsupported-header-dimensions'
  | 'dimensions-unavailable'
  | 'format-probe-unsupported'
  | 'decoder-rejected'
  | 'format-support-unknown'
  | 'decode-invalid-dimensions'
  | 'file-size-limit'
  | 'pixel-limit'
  | 'read-error'

export interface DamageSource {
  id: string
  name: string
  size: number
  readHead: () => Promise<Uint8Array>
  /** Called only after a recognized safe raster format has bounded in-limit header dimensions and a passing baseline probe. */
  decode: (mime: string) => Promise<{ width: number; height: number }>
}

export interface DamageOptions {
  decoderAvailable?: boolean
  probeSupport?: () => Promise<Record<string, boolean>>
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface DamageFileResult {
  id: string
  index: number
  name: string
  bytes: number
  status: DamageStatus
  reason: DamageReason
  format: string | null
  width: number | null
  height: number | null
  error: string | null
}

export interface DamageReport {
  tool: 'damaged-detect'
  version: '1.0'
  decoder: 'browser-createImageBitmap'
  probeSupport: Record<string, boolean>
  notice: string
  files: DamageFileResult[]
  summary: {
    totalFiles: number
    totalBytes: number
    ok: number
    unsupported: number
    unrecognized: number
    failed: number
    uncertain: number
    limited: number
    decodedPixels: number
  }
}

function errorText(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  return text.length > 200 ? `${text.slice(0, 197)}...` : text
}

/** Conservative check for SVG/HTML/script markup; these are never handed to a decoder. */
export function isActiveMarkup(head: Uint8Array): boolean {
  let prefix = ''
  const length = Math.min(head.length, 2048)
  for (let i = 0; i < length; i += 1) prefix += String.fromCharCode(head[i])
  const text = prefix.replace(/^\uFEFF/, '').trimStart().toLowerCase()
  if (!text) return false
  if (/^<!doctype\s+html\b/.test(text)) return true
  if (/<\s*(?:script|html|head|body)\b/.test(text)) return true
  if (/<\s*svg\b/.test(text)) return true
  return false
}

/**
 * Sequential local classification using an injected actual decoder. Only
 * PNG/JPEG/GIF/WebP/BMP headers with dimensions parsed inside the hard 4096-byte
 * read boundary and within the pixel/edge limits are ever handed to the decoder,
 * and only after the runtime baseline probe for that format succeeds. Formats
 * without a bounded dimension parser, unknown/unparsed dimensions, failed probes
 * and unavailable decoders never invoke decode(); those files are reported as
 * unsupported/uncertain rather than corrupt.
 */
export async function runDamagedDetect(sources: DamageSource[], options: DamageOptions = {}): Promise<DamageReport> {
  if (!Array.isArray(sources)) throw new E('DAMAGE-1001', 'invalid source')
  if (sources.length === 0) throw new E('DAMAGE-1006', 'no files')
  if (sources.length > MAX_DAMAGE_FILES) throw new E('DAMAGE-1004', 'limit exceeded')
  const ids = new Set<string>()
  let totalBytes = 0
  for (const source of sources) {
    if (!source || typeof source.id !== 'string' || !source.id || ids.has(source.id) || typeof source.name !== 'string' || !Number.isInteger(source.size) || source.size < 0) {
      throw new E('DAMAGE-1001', 'invalid source')
    }
    ids.add(source.id)
    totalBytes += source.size
  }
  if (totalBytes > MAX_DAMAGE_TOTAL_BYTES) throw new E('DAMAGE-1004', 'limit exceeded')
  const decoderAvailable = options.decoderAvailable ?? true
  let support: Record<string, boolean> = {}
  if (options.probeSupport) {
    try {
      support = (await options.probeSupport()) ?? {}
    } catch {
      support = {}
    }
  }
  const probeSupport: Record<string, boolean> = {}
  for (const key of Object.keys(support).filter((name) => typeof support[name] === 'boolean').sort()) {
    probeSupport[key] = support[key]
  }
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('DAMAGE-9001', 'cancelled')
  }
  const tick = async (index: number) => {
    if (index > 0) {
      check()
      await yieldEvery()
    }
    check()
  }
  const files: DamageFileResult[] = []
  const add = (
    source: DamageSource,
    index: number,
    status: DamageStatus,
    reason: DamageReason,
    extra: Partial<Pick<DamageFileResult, 'format' | 'width' | 'height' | 'error'>> = {},
  ) => {
    files.push({
      id: source.id,
      index: index + 1,
      name: source.name,
      bytes: source.size,
      status,
      reason,
      format: extra.format ?? null,
      width: extra.width ?? null,
      height: extra.height ?? null,
      error: extra.error ?? null,
    })
  }
  await tick(0)
  for (let index = 0; index < sources.length; index += 1) {
    await tick(index)
    const source = sources[index]
    let head: Uint8Array
    try {
      head = await source.readHead()
    } catch (error) {
      check()
      add(source, index, 'uncertain', 'read-error', { error: errorText(error) })
      continue
    }
    check()
    const signature = detectImageSignature(head)
    if (source.size > MAX_DAMAGE_FILE_BYTES) {
      add(source, index, 'limited', 'file-size-limit', { format: signature?.format ?? null })
      continue
    }
    if (isActiveMarkup(head)) {
      add(source, index, 'unsupported', 'active-markup-blocked', { format: signature?.format ?? null })
      continue
    }
    if (!signature) {
      add(source, index, 'unrecognized', 'unknown-signature')
      continue
    }
    if (!DECODABLE_FORMAT_SET.has(signature.format)) {
      add(source, index, 'unsupported', 'unsupported-header-dimensions', { format: signature.format })
      continue
    }
    const headerSize = probeImageSize(head)
    if (!headerSize) {
      add(source, index, 'uncertain', 'dimensions-unavailable', { format: signature.format })
      continue
    }
    if (
      headerSize.width > MAX_DAMAGE_EDGE ||
      headerSize.height > MAX_DAMAGE_EDGE ||
      headerSize.width * headerSize.height > MAX_DAMAGE_PIXELS
    ) {
      add(source, index, 'limited', 'pixel-limit', {
        format: signature.format,
        width: headerSize.width,
        height: headerSize.height,
      })
      continue
    }
    if (!decoderAvailable) {
      add(source, index, 'unsupported', 'decoder-api-unavailable', { format: signature.format })
      continue
    }
    const probed = probeSupport[signature.format]
    if (probed === false) {
      add(source, index, 'unsupported', 'format-probe-unsupported', { format: signature.format })
      continue
    }
    if (probed !== true) {
      add(source, index, 'uncertain', 'format-support-unknown', { format: signature.format })
      continue
    }
    try {
      const decoded = await source.decode(signature.mime)
      check()
      if (!decoded || !Number.isInteger(decoded.width) || !Number.isInteger(decoded.height) || decoded.width < 1 || decoded.height < 1) {
        add(source, index, 'uncertain', 'decode-invalid-dimensions', { format: signature.format })
        continue
      }
      if (decoded.width > MAX_DAMAGE_EDGE || decoded.height > MAX_DAMAGE_EDGE || decoded.width * decoded.height > MAX_DAMAGE_PIXELS) {
        add(source, index, 'limited', 'pixel-limit', {
          format: signature.format,
          width: decoded.width,
          height: decoded.height,
        })
        continue
      }
      add(source, index, 'ok', 'decoded', {
        format: signature.format,
        width: decoded.width,
        height: decoded.height,
      })
    } catch (error) {
      check()
      add(source, index, 'failed', 'decoder-rejected', { format: signature.format, error: errorText(error) })
    }
  }
  const summary = {
    totalFiles: files.length,
    totalBytes,
    ok: 0,
    unsupported: 0,
    unrecognized: 0,
    failed: 0,
    uncertain: 0,
    limited: 0,
    decodedPixels: 0,
  }
  for (const file of files) {
    summary[file.status] += 1
    if (file.status === 'ok' && file.width && file.height) summary.decodedPixels += file.width * file.height
  }
  return {
    tool: 'damaged-detect',
    version: '1.0',
    decoder: 'browser-createImageBitmap',
    probeSupport,
    notice:
      'Actual local browser decode only after bounded in-limit dimensions are parsed from the first 4096 bytes and the format baseline probe passes; decoder receives a safe raster MIME Blob slice. Animated images expose only the first/default frame and whole-file integrity, trailing data, losslessness or safety are not proven. Unsupported, unrecognized or uncertain files are not proven corrupt. Source files are never modified.',
    files,
    summary,
  }
}

export function damagedJson(report: DamageReport): string {
  return JSON.stringify(report, null, 2)
}

function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value)
  // Guard ASCII and full-width spreadsheet formula prefixes, including after
  // leading whitespace/newlines, without changing the original JSON name.
  if (/^(?:[\t\r]|\s*[=+\-@＝＋－＠−])/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function damagedCsv(report: DamageReport): string {
  const lines = ['index,file_id,name,bytes,status,reason,format,width,height,error']
  for (const file of report.files) {
    lines.push(
      [
        file.index,
        file.id,
        file.name,
        file.bytes,
        file.status,
        file.reason,
        file.format,
        file.width,
        file.height,
        file.error,
      ]
        .map(csvCell)
        .join(','),
    )
  }
  return `${lines.join('\n')}\n`
}
