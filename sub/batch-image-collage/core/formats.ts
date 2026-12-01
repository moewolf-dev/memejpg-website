/**
 * Input format detection and the P0 support matrix (§19 / C-02 / C-09 / C-16).
 *
 * Detection is signature-first on purpose: extensions lie, MIME types are often
 * empty for files dragged from a folder, and a renamed `.jpg` must not reach the
 * decoder and produce a confusing error. Decoding still has the final say, but
 * this layer is what the UI reports.
 */

export type InputFormat =
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'gif'
  | 'apng'
  | 'svg'
  | 'avif'
  | 'bmp'
  | 'heic'
  | 'tiff'
  | 'psd'
  | 'unknown'

/** §19.2 support levels. */
export type SupportLevel = 'L0' | 'L1' | 'L2' | 'L3'

export type DecodePath = 'createImageBitmap' | 'img-fallback' | 'none'

export interface FormatCapability {
  format: InputFormat
  level: SupportLevel
  mime: string
  extensions: string[]
  decodePath: DecodePath
  transparent: boolean
  /** P0 decodes only the first frame; animation output is P1 (H). */
  animated: boolean
  /** i18n key suffix, resolved under `collage.input.formats.<format>`. */
  labelKey: string
  notes?: string
}

export const FORMAT_CAPABILITIES: Record<InputFormat, FormatCapability> = {
  png: {
    format: 'png',
    level: 'L0',
    mime: 'image/png',
    extensions: ['.png'],
    decodePath: 'createImageBitmap',
    transparent: true,
    animated: false,
    labelKey: 'collage.input.formats.png',
  },
  jpeg: {
    format: 'jpeg',
    level: 'L0',
    mime: 'image/jpeg',
    extensions: ['.jpg', '.jpeg', '.jpe'],
    decodePath: 'createImageBitmap',
    transparent: false,
    animated: false,
    labelKey: 'collage.input.formats.jpeg',
    notes: 'EXIF orientation is normalised on decode (C-11).',
  },
  webp: {
    format: 'webp',
    level: 'L0',
    mime: 'image/webp',
    extensions: ['.webp'],
    decodePath: 'createImageBitmap',
    transparent: true,
    animated: false,
    labelKey: 'collage.input.formats.webp',
  },
  gif: {
    format: 'gif',
    level: 'L1',
    mime: 'image/gif',
    extensions: ['.gif'],
    decodePath: 'createImageBitmap',
    transparent: true,
    animated: true,
    labelKey: 'collage.input.formats.gif',
    notes: 'P0 uses the first frame and says so in the UI.',
  },
  apng: {
    format: 'apng',
    level: 'L1',
    mime: 'image/apng',
    extensions: ['.png', '.apng'],
    decodePath: 'createImageBitmap',
    transparent: true,
    animated: true,
    labelKey: 'collage.input.formats.apng',
    notes: 'Detected via the acTL chunk; first frame only in P0.',
  },
  svg: {
    format: 'svg',
    level: 'L1',
    mime: 'image/svg+xml',
    extensions: ['.svg'],
    decodePath: 'img-fallback',
    transparent: true,
    animated: false,
    labelKey: 'collage.input.formats.svg',
    notes: 'Sanitised then rasterised (C-07); no scripts, events or external refs.',
  },
  avif: {
    format: 'avif',
    level: 'L1',
    mime: 'image/avif',
    extensions: ['.avif'],
    decodePath: 'createImageBitmap',
    transparent: true,
    animated: true,
    labelKey: 'collage.input.formats.avif',
    notes: 'Depends on browser support; falls back to L2 messaging when absent.',
  },
  bmp: {
    format: 'bmp',
    level: 'L1',
    mime: 'image/bmp',
    extensions: ['.bmp'],
    decodePath: 'createImageBitmap',
    transparent: false,
    animated: false,
    labelKey: 'collage.input.formats.bmp',
  },
  heic: {
    format: 'heic',
    level: 'L2',
    mime: 'image/heic',
    extensions: ['.heic', '.heif'],
    decodePath: 'none',
    transparent: true,
    animated: false,
    labelKey: 'collage.input.formats.heic',
    notes: 'Not decodable in browsers; ask the user to export JPG/PNG first.',
  },
  tiff: {
    format: 'tiff',
    level: 'L2',
    mime: 'image/tiff',
    extensions: ['.tif', '.tiff'],
    decodePath: 'none',
    transparent: true,
    animated: false,
    labelKey: 'collage.input.formats.tiff',
  },
  psd: {
    format: 'psd',
    level: 'L2',
    mime: 'image/vnd.adobe.photoshop',
    extensions: ['.psd', '.psb'],
    decodePath: 'none',
    transparent: true,
    animated: false,
    labelKey: 'collage.input.formats.psd',
  },
  unknown: {
    format: 'unknown',
    level: 'L3',
    mime: 'application/octet-stream',
    extensions: [],
    decodePath: 'none',
    transparent: false,
    animated: false,
    labelKey: 'collage.input.formats.unknown',
    notes: 'Not an image, or the file is truncated.',
  },
}

const SVG_HEAD_LIMIT = 4096

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let out = ''
  for (let index = 0; index < length; index += 1) {
    const byte = bytes[offset + index]
    if (byte === undefined) return out
    out += String.fromCharCode(byte)
  }
  return out
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false
  return signature.every((byte, index) => bytes[index] === byte)
}

/** PNG vs APNG: an acTL chunk must appear before the first IDAT. */
function isApng(bytes: Uint8Array): boolean {
  let offset = 8
  while (offset + 8 <= bytes.length) {
    const length =
      ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
    const type = ascii(bytes, offset + 4, 4)
    if (type === 'acTL') return true
    if (type === 'IDAT' || type === 'IEND') return false
    // Chunk data + CRC; guard against absurd lengths from a corrupt file.
    if (length > bytes.length) return false
    offset += 12 + length
  }
  return false
}

function isoBrand(bytes: Uint8Array): string | null {
  if (ascii(bytes, 4, 4) !== 'ftyp') return null
  return ascii(bytes, 8, 4).toLowerCase()
}

/**
 * Detects a format from the first bytes of a file.
 * `head` only needs to be the first few KB; APNG/SVG need more than 8 bytes.
 */
export function detectFormat(head: Uint8Array): InputFormat {
  if (head.length === 0) return 'unknown'

  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return isApng(head) ? 'apng' : 'png'
  }
  if (startsWith(head, [0xff, 0xd8, 0xff])) return 'jpeg'
  if (ascii(head, 0, 4) === 'GIF8') return 'gif'
  if (ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') return 'webp'
  if (startsWith(head, [0x42, 0x4d])) return 'bmp'
  if (ascii(head, 0, 4) === '8BPS') return 'psd'
  if (startsWith(head, [0x49, 0x49, 0x2a, 0x00]) || startsWith(head, [0x4d, 0x4d, 0x00, 0x2a])) {
    return 'tiff'
  }

  const brand = isoBrand(head)
  if (brand) {
    if (brand === 'avif' || brand === 'avis') return 'avif'
    if (['heic', 'heix', 'hevc', 'mif1', 'msf1'].includes(brand)) return 'heic'
  }

  const textHead = ascii(head, 0, Math.min(head.length, SVG_HEAD_LIMIT)).trimStart().toLowerCase()
  if (textHead.startsWith('<?xml') || textHead.startsWith('<svg') || textHead.startsWith('<!doctype svg')) {
    if (textHead.includes('<svg')) return 'svg'
  }

  return 'unknown'
}

export interface Classification {
  format: InputFormat
  capability: FormatCapability
  level: SupportLevel
  /** True when the extension or MIME disagreed with the bytes. */
  mismatch: boolean
  /** Machine readable reason for L2/L3 results. */
  reason?: 'unsupported-format' | 'not-an-image' | 'mime-mismatch'
}

export interface FileHint {
  name: string
  mimeType?: string
  head: Uint8Array
}

function extensionOf(name: string): string {
  const index = name.lastIndexOf('.')
  return index === -1 ? '' : name.slice(index).toLowerCase()
}

/**
 * Combines three signals (bytes, extension, MIME) into one classification.
 * Bytes win; extension and MIME are only used to flag suspicious files.
 */
export function classifyFile(hint: FileHint): Classification {
  const format = detectFormat(hint.head)
  const capability = FORMAT_CAPABILITIES[format]
  const mimeMismatch =
    Boolean(hint.mimeType) && hint.mimeType !== capability.mime && hint.mimeType !== 'application/octet-stream'

  if (format === 'unknown') {
    return {
      format,
      capability,
      level: 'L3',
      mismatch: mimeMismatch,
      reason: 'not-an-image',
    }
  }

  return {
    format,
    capability,
    level: capability.level,
    mismatch: mimeMismatch,
    reason: capability.level === 'L2' ? 'unsupported-format' : undefined,
  }
}

/** True when the format can be decoded and placed into a collage in P0. */
export function isDecodable(format: InputFormat): boolean {
  return FORMAT_CAPABILITIES[format].decodePath !== 'none'
}

/** True when P0 can only use the first frame (and must say so). */
export function usesFirstFrameOnly(format: InputFormat): boolean {
  return FORMAT_CAPABILITIES[format].animated
}

export function formatsByLevel(level: SupportLevel): FormatCapability[] {
  return Object.values(FORMAT_CAPABILITIES).filter((capability) => capability.level === level)
}

export function extensionMatches(name: string, format: InputFormat): boolean {
  const extension = extensionOf(name)
  if (extension === '') return false
  return FORMAT_CAPABILITIES[format].extensions.includes(extension)
}
