import type { ConfigWarning } from './exif'

export type IccInputFormat = 'jpeg' | 'png' | 'webp'

export interface IccTag {
  signature: string
  offset: number
  size: number
}

export interface IccProfile {
  declaredBytes: number
  actualBytes: number
  truncated: boolean
  warnings: string[]
  version: string | null
  deviceClass: string | null
  colorSpace: string | null
  pcs: string | null
  created: string | null
  platform: string | null
  renderingIntent: number | null
  description: string | null
  copyright: string | null
  whitePoint: [number, number, number] | null
  tags: IccTag[]
}

export interface IccInspection {
  inputFormat: IccInputFormat
  hasProfile: boolean
  profile: IccProfile | null
  warnings: string[]
}

export type IccConfig = Record<string, never>
export const DEFAULT_ICC_CONFIG: IccConfig = {}

export function normalizeIccConfig(
  input: unknown,
  base: IccConfig = DEFAULT_ICC_CONFIG,
): { config: IccConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: { ...base }, warnings }
}

export const MAX_ICC_FILE_BYTES = 32 * 1024 * 1024
export const MAX_ICC_PROFILE_BYTES = 1024 * 1024

const u16be = (bytes: Uint8Array, offset: number): number => ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0)
const u32be = (bytes: Uint8Array, offset: number): number =>
  (((bytes[offset] ?? 0) << 24) | ((bytes[offset + 1] ?? 0) << 16) | ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0)) >>> 0
const i32be = (bytes: Uint8Array, offset: number): number => {
  const value = u32be(bytes, offset)
  return value & 0x80000000 ? value - 0x100000000 : value
}
const u32le = (bytes: Uint8Array, offset: number): number =>
  ((bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8) | ((bytes[offset + 2] ?? 0) << 16) | ((bytes[offset + 3] ?? 0) << 24)) >>> 0

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let text = ''
  for (let index = 0; index < length; index += 1) text += String.fromCharCode(bytes[offset + index] ?? 0)
  return text
}

function signature(bytes: Uint8Array, offset: number): string {
  return ascii(bytes, offset, 4).replace(/\0/g, ' ').trimEnd()
}

function decodeTextBytes(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) {
    if (byte === 0) break
    text += String.fromCharCode(byte)
  }
  return text.trim()
}

function decodeUtf16Be(bytes: Uint8Array): string {
  let text = ''
  for (let index = 0; index + 1 < bytes.length; index += 2) {
    const code = (bytes[index] << 8) | bytes[index + 1]
    if (code === 0) break
    text += String.fromCharCode(code)
  }
  return text.trim()
}

function parseTagText(bytes: Uint8Array, offset: number, size: number): string | null {
  if (offset + size > bytes.length || size < 8) return null
  const type = signature(bytes, offset)
  if (type === 'desc') {
    const count = u32be(bytes, offset + 8)
    const available = Math.min(count, size - 12, bytes.length - (offset + 12))
    return available > 0 ? decodeTextBytes(bytes.subarray(offset + 12, offset + 12 + available)) || null : null
  }
  if (type === 'mluc') {
    const records = u32be(bytes, offset + 8)
    const recordSize = u32be(bytes, offset + 12)
    if (records < 1 || recordSize < 12 || offset + 16 + recordSize > bytes.length) return null
    const length = u32be(bytes, offset + 20)
    const start = offset + u32be(bytes, offset + 24)
    if (start < offset || start + length > bytes.length || length < 2) return null
    return decodeUtf16Be(bytes.subarray(start, start + length)) || null
  }
  if (type === 'text') {
    return decodeTextBytes(bytes.subarray(offset + 8, offset + size)) || null
  }
  return null
}

function parseXyz(bytes: Uint8Array, offset: number, size: number): [number, number, number] | null {
  if (offset + size > bytes.length || size < 20 || signature(bytes, offset) !== 'XYZ') return null
  return [i32be(bytes, offset + 8) / 65536, i32be(bytes, offset + 12) / 65536, i32be(bytes, offset + 16) / 65536]
}

/** Parses an ICC profile header/tag table leniently; truncation becomes warnings, never a crash. */
export function parseIccProfile(bytes: Uint8Array): IccProfile {
  const actualBytes = bytes.length
  const declaredBytes = actualBytes >= 4 ? u32be(bytes, 0) : actualBytes
  const truncated = actualBytes < declaredBytes
  const warnings: string[] = []
  if (truncated) warnings.push('truncated-profile')
  if (actualBytes < 128) warnings.push('short-header')
  if (actualBytes >= 40 && signature(bytes, 36) !== 'acsp') warnings.push('missing-acsp-signature')

  let version: string | null = null
  if (actualBytes >= 10) {
    const major = bytes[8] ?? 0
    const minor = ((bytes[9] ?? 0) >> 4) & 0x0f
    const bugfix = (bytes[9] ?? 0) & 0x0f
    version = `${major}.${minor}.${bugfix}`
  }
  let created: string | null = null
  if (actualBytes >= 36) {
    const year = u16be(bytes, 24)
    const month = u16be(bytes, 26)
    const day = u16be(bytes, 28)
    const hour = u16be(bytes, 30)
    const minute = u16be(bytes, 32)
    const second = u16be(bytes, 34)
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour <= 23 && minute <= 59 && second <= 60) {
      const pad = (value: number) => String(value).padStart(2, '0')
      created = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}`
    }
  }
  const renderingIntent = actualBytes >= 68 ? (u32be(bytes, 64) <= 3 ? u32be(bytes, 64) : null) : null
  const tags: IccTag[] = []
  if (actualBytes >= 132) {
    const count = Math.min(u32be(bytes, 128), 1024)
    const available = Math.floor((actualBytes - 132) / 12)
    if (count > available) warnings.push('tag-table-truncated')
    for (let index = 0; index < Math.min(count, available); index += 1) {
      const at = 132 + index * 12
      tags.push({ signature: signature(bytes, at), offset: u32be(bytes, at + 4), size: u32be(bytes, at + 8) })
    }
  }
  const tag = (name: string): IccTag | undefined => tags.find((entry) => entry.signature === name)
  const textTag = (name: string): string | null => {
    const entry = tag(name)
    return entry ? parseTagText(bytes, entry.offset, entry.size) : null
  }
  const xyzTag = (name: string): [number, number, number] | null => {
    const entry = tag(name)
    return entry ? parseXyz(bytes, entry.offset, entry.size) : null
  }

  return {
    declaredBytes,
    actualBytes,
    truncated,
    warnings,
    version,
    deviceClass: actualBytes >= 16 ? signature(bytes, 12) : null,
    colorSpace: actualBytes >= 20 ? signature(bytes, 16) : null,
    pcs: actualBytes >= 24 ? signature(bytes, 20) : null,
    created,
    platform: actualBytes >= 44 ? signature(bytes, 40) : null,
    renderingIntent,
    description: textTag('desc'),
    copyright: textTag('cprt'),
    whitePoint: xyzTag('wtpt'),
    tags,
  }
}

export function detectIccFormat(bytes: Uint8Array): IccInputFormat | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG' && bytes[4] === 0x0d && bytes[5] === 0x0a) return 'png'
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp'
  return null
}

function parseJpegIcc(bytes: Uint8Array): { profile: Uint8Array | null; warnings: string[] } {
  const warnings: string[] = []
  const chunks = new Map<number, Uint8Array>()
  let total = 0
  let offset = 2
  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    let marker = bytes[offset + 1]
    while (marker === 0xff && offset + 2 < bytes.length) {
      offset += 1
      marker = bytes[offset + 1]
    }
    if (marker === 0xd9 || marker === 0xda) break
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2
      continue
    }
    if (offset + 4 > bytes.length) {
      warnings.push('truncated-jpeg')
      break
    }
    const length = u16be(bytes, offset + 2)
    if (length < 2) {
      warnings.push('invalid-jpeg-segment')
      break
    }
    const end = offset + 2 + length
    if (end > bytes.length) {
      warnings.push('truncated-jpeg')
      break
    }
    if (marker === 0xe2 && length >= 16 && ascii(bytes, offset + 4, 12) === 'ICC_PROFILE\0') {
      const seq = bytes[offset + 16] ?? 0
      const count = bytes[offset + 17] ?? 0
      if (seq < 1 || count < 1 || seq > count) warnings.push('invalid-icc-segment')
      else {
        total = Math.max(total, count)
        if (!chunks.has(seq)) chunks.set(seq, bytes.subarray(offset + 18, end))
      }
    }
    offset = end
  }
  if (chunks.size === 0) return { profile: null, warnings }
  const parts: Uint8Array[] = []
  let size = 0
  for (let index = 1; index <= total; index += 1) {
    const part = chunks.get(index)
    if (!part) {
      warnings.push('missing-icc-chunks')
      continue
    }
    parts.push(part)
    size += part.length
  }
  const output = new Uint8Array(size)
  let cursor = 0
  for (const part of parts) {
    output.set(part, cursor)
    cursor += part.length
  }
  if (chunks.size < total) warnings.push('truncated-profile')
  return { profile: output, warnings }
}

function parseWebpIcc(bytes: Uint8Array): { profile: Uint8Array | null; warnings: string[] } {
  const warnings: string[] = []
  const riffEnd = Math.min(bytes.length, u32le(bytes, 4) + 8)
  if (u32le(bytes, 4) + 8 > bytes.length) warnings.push('truncated-webp')
  let offset = 12
  while (offset + 8 <= riffEnd) {
    const type = ascii(bytes, offset, 4)
    const size = u32le(bytes, offset + 4)
    const start = offset + 8
    const end = start + size
    if (end > bytes.length) {
      warnings.push('truncated-webp')
      break
    }
    if (type === 'ICCP') return { profile: bytes.subarray(start, end), warnings }
    offset = end + (size & 1)
  }
  return { profile: null, warnings }
}

/** Extracts ICC bytes from PNG iCCP chunks; `inflate` enforces the profile byte limit. */
export async function parsePngIcc(
  bytes: Uint8Array,
  inflate: (compressed: Uint8Array, maxBytes: number) => Promise<Uint8Array>,
  maxProfileBytes = MAX_ICC_PROFILE_BYTES,
): Promise<{ profile: Uint8Array | null; warnings: string[] }> {
  const warnings: string[] = []
  let offset = 8
  let found: Uint8Array | null = null
  while (offset + 12 <= bytes.length) {
    const length = u32be(bytes, offset)
    const type = ascii(bytes, offset + 4, 4)
    const start = offset + 8
    const end = start + length
    if (end + 4 > bytes.length) {
      warnings.push('truncated-png')
      break
    }
    if (type === 'iCCP') {
      const data = bytes.subarray(start, end)
      const nul = data.indexOf(0)
      if (nul < 1 || nul + 2 > data.length) warnings.push('invalid-iccp-chunk')
      else if (data[nul + 1] !== 0) warnings.push('unsupported-iccp-compression')
      else {
        const compressed = data.subarray(nul + 2)
        found = await inflate(compressed, maxProfileBytes)
      }
      break
    }
    offset = end + 4
  }
  return { profile: found, warnings }
}

export async function inspectIccBytes(
  bytes: Uint8Array,
  inflate?: (compressed: Uint8Array, maxBytes: number) => Promise<Uint8Array>,
): Promise<IccInspection> {
  const format = detectIccFormat(bytes)
  if (!format) throw new Error('unsupported colour profile container')
  let extracted: { profile: Uint8Array | null; warnings: string[] }
  if (format === 'jpeg') extracted = parseJpegIcc(bytes)
  else if (format === 'webp') extracted = parseWebpIcc(bytes)
  else {
    if (!inflate) throw new Error('PNG iCCP inflate handler is required')
    extracted = await parsePngIcc(bytes, inflate)
  }
  if (!extracted.profile || extracted.profile.length === 0) {
    return { inputFormat: format, hasProfile: false, profile: null, warnings: extracted.warnings }
  }
  const profile = parseIccProfile(extracted.profile)
  const warnings = [...new Set([...extracted.warnings, ...profile.warnings])]
  return { inputFormat: format, hasProfile: true, profile, warnings }
}
