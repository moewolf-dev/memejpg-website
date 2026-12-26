import type { ConfigWarning } from './exif'

export type MagicConfig = Record<string, never>
export const DEFAULT_MAGIC_CONFIG: MagicConfig = {}
export const MAGIC_HEAD_BYTES = 4096
export const MAX_MAGIC_FILE_BYTES = 64 * 1024 * 1024

export function normalizeMagicConfig(
  input: unknown,
  base: MagicConfig = DEFAULT_MAGIC_CONFIG,
): { config: MagicConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: { ...base }, warnings }
}

export interface SignatureMatch {
  format: string
  label: string
  mime: string
  extensions: string[]
}

export interface SignatureReport {
  detected: SignatureMatch | null
  declaredExtension: string | null
  declaredMime: string | null
  extensionMatches: boolean | null
  mimeMatches: boolean | null
  warnings: string[]
  headerBytesRead: number
}

const MATCHES: Array<{ format: string; label: string; mime: string; extensions: string[]; aliases: string[]; test: (b: Uint8Array) => boolean }> = [
  {
    format: 'png',
    label: 'PNG',
    mime: 'image/png',
    extensions: ['png'],
    aliases: ['image/png'],
    test: (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  },
  {
    format: 'jpeg',
    label: 'JPEG',
    mime: 'image/jpeg',
    extensions: ['jpg', 'jpeg'],
    aliases: ['image/jpeg', 'image/jpg'],
    test: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    format: 'gif',
    label: 'GIF',
    mime: 'image/gif',
    extensions: ['gif'],
    aliases: ['image/gif'],
    test: (b) => b.length >= 6 && String.fromCharCode(...b.subarray(0, 6)) === 'GIF87a' || b.length >= 6 && String.fromCharCode(...b.subarray(0, 6)) === 'GIF89a',
  },
  {
    format: 'webp',
    label: 'WebP',
    mime: 'image/webp',
    extensions: ['webp'],
    aliases: ['image/webp'],
    test: (b) => b.length >= 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP',
  },
  {
    format: 'bmp',
    label: 'BMP',
    mime: 'image/bmp',
    extensions: ['bmp'],
    aliases: ['image/bmp', 'image/x-ms-bmp'],
    test: (b) => b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d,
  },
  {
    format: 'tiff',
    label: 'TIFF',
    mime: 'image/tiff',
    extensions: ['tif', 'tiff'],
    aliases: ['image/tiff'],
    test: (b) => b.length >= 4 && ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0x00) || (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0x00 && b[3] === 0x2a)),
  },
  {
    format: 'ico',
    label: 'ICO',
    mime: 'image/x-icon',
    extensions: ['ico'],
    aliases: ['image/x-icon', 'image/vnd.microsoft.icon'],
    test: (b) => b.length >= 4 && b[0] === 0x00 && b[1] === 0x00 && b[2] === 0x01 && b[3] === 0x00,
  },
  {
    format: 'avif',
    label: 'AVIF',
    mime: 'image/avif',
    extensions: ['avif'],
    aliases: ['image/avif'],
    test: (b) => b.length >= 12 && String.fromCharCode(...b.subarray(4, 8)) === 'ftyp' && ['avif', 'avis'].includes(String.fromCharCode(...b.subarray(8, 12))),
  },
  {
    format: 'heif',
    label: 'HEIF',
    mime: 'image/heif',
    extensions: ['heic', 'heif'],
    aliases: ['image/heif', 'image/heic'],
    test: (b) => b.length >= 12 && String.fromCharCode(...b.subarray(4, 8)) === 'ftyp' && ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(String.fromCharCode(...b.subarray(8, 12))),
  },
]

export function detectImageSignature(head: Uint8Array): SignatureMatch | null {
  for (const match of MATCHES) {
    if (match.test(head)) return { format: match.format, label: match.label, mime: match.mime, extensions: [...match.extensions] }
  }
  return null
}

function declaredExtension(name: string): string | null {
  const dot = name.lastIndexOf('.')
  if (dot <= 0 || dot === name.length - 1) return null
  return name.slice(dot + 1).toLowerCase()
}

/** Header-only classification; mismatches are reported, never treated as proof of safety or integrity. */
export function inspectSignature(fileName: string, declaredMime: string, head: Uint8Array): SignatureReport {
  const detected = detectImageSignature(head)
  const extension = declaredExtension(fileName)
  const mime = declaredMime ? declaredMime.toLowerCase().split(';')[0].trim() : null
  const warnings: string[] = []
  if (head.length < 4) warnings.push('header-too-short')
  if (!detected) warnings.push('unknown-signature')
  let extensionMatches: boolean | null = null
  let mimeMatches: boolean | null = null
  if (detected) {
    if (extension !== null) {
      extensionMatches = detected.extensions.includes(extension)
      if (!extensionMatches) warnings.push('extension-mismatch')
    }
    if (mime !== null) {
      const aliases = MATCHES.find((match) => match.format === detected.format)?.aliases ?? [detected.mime]
      mimeMatches = aliases.includes(mime)
      if (!mimeMatches) warnings.push('mime-mismatch')
    }
  }
  return {
    detected,
    declaredExtension: extension,
    declaredMime: mime,
    extensionMatches,
    mimeMatches,
    warnings,
    headerBytesRead: head.length,
  }
}
