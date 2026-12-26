import { ToolkitError } from './errors'

/**
 * Compact EXIF metadata reader and lossless JPEG cleaner.
 *
 * The first-batch EXIF tool runs without a third-party parser: exifr/piexifjs
 * are the verified upstream references in docs/open-source-image-tools-catalog.json,
 * but pulling either bundle would exceed the strict JS budget. The TIFF/IFD
 * parser below implements the subset needed for viewing tags and removing the
 * GPS IFD while preserving the rest of the camera EXIF.
 */

export type ExifMode = 'gps' | 'all'

export interface ExifConfig {
  mode: ExifMode
  fixOrientation: boolean
  keepColorProfile: boolean
}

export const DEFAULT_EXIF_CONFIG: ExifConfig = {
  mode: 'all',
  fixOrientation: true,
  keepColorProfile: true,
}

export interface ConfigWarning {
  field: string
  reason: string
}

export interface MetadataTag {
  group: 'IFD0' | 'EXIF' | 'GPS'
  key: string
  value: string
}

export interface GpsCoordinates {
  latitude: number
  longitude: number
}

export interface ImageMetadata {
  format: 'jpeg' | 'unsupported'
  fileName: string
  bytes: number
  width: number | null
  height: number | null
  orientation: number | null
  hasExif: boolean
  hasGps: boolean
  gps: GpsCoordinates | null
  hasXmp: boolean
  hasIptc: boolean
  hasIcc: boolean
  hasComments: boolean
  hasThumbnail: boolean
  tags: MetadataTag[]
}

export function normalizeExifConfig(input: unknown, base: ExifConfig = DEFAULT_EXIF_CONFIG): { config: ExifConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config: ExifConfig = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.mode !== undefined) {
    if (patch.mode === 'gps' || patch.mode === 'all') config.mode = patch.mode
    else warnings.push({ field: 'mode', reason: 'expected-gps-or-all' })
  }
  for (const field of ['fixOrientation', 'keepColorProfile'] as const) {
    if (patch[field] === undefined) continue
    if (typeof patch[field] === 'boolean') config[field] = patch[field] as boolean
    else warnings.push({ field, reason: 'expected-boolean' })
  }
  return { config, warnings }
}

export function sniffDeclaredFormat(bytes: Uint8Array): 'jpeg' | 'unsupported' {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? 'jpeg' : 'unsupported'
}

function u16be(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function u16(bytes: Uint8Array, offset: number, little: boolean): number {
  return little ? bytes[offset] | (bytes[offset + 1] << 8) : (bytes[offset] << 8) | bytes[offset + 1]
}

function u32(bytes: Uint8Array, offset: number, little: boolean): number {
  if (little) {
    return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
  }
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
}

const TYPE_SIZES: Record<number, number> = {
  1: 1,
  2: 1,
  3: 2,
  4: 4,
  5: 8,
  6: 1,
  7: 1,
  8: 2,
  9: 4,
  10: 8,
  11: 4,
  12: 8,
  13: 4,
}

interface RawEntry {
  tag: number
  type: number
  count: number
  valueBytes: Uint8Array
  entryOffset: number
  child?: RawNode
  pointerType?: number
}

interface RawNode {
  entries: RawEntry[]
  nextIfd: number
}

interface ParsedTiff {
  little: boolean
  ifd0: RawNode
  ifd1Offset: number
}

const MAX_IFD_ENTRIES = 2048
const MAX_IFD_DEPTH = 4

function parseRawNode(bytes: Uint8Array, offset: number, little: boolean, depth: number, seen: Set<number>): RawNode {
  if (!Number.isInteger(offset) || offset < 0 || offset + 2 > bytes.length) throw new Error('TIFF IFD offset out of range')
  if (seen.has(offset) || depth > MAX_IFD_DEPTH) throw new Error('TIFF IFD recursion limit')
  seen.add(offset)
  const count = u16(bytes, offset, little)
  if (count > MAX_IFD_ENTRIES) throw new Error('TIFF IFD has too many entries')
  const entriesEnd = offset + 2 + count * 12
  if (entriesEnd + 4 > bytes.length) throw new Error('TIFF IFD is truncated')
  const entries: RawEntry[] = []
  for (let index = 0; index < count; index += 1) {
    const at = offset + 2 + index * 12
    const tag = u16(bytes, at, little)
    const type = u16(bytes, at + 2, little)
    const itemCount = u32(bytes, at + 4, little)
    const itemSize = TYPE_SIZES[type]
    if (itemSize === undefined) throw new Error(`unsupported TIFF type ${type}`)
    const total = itemSize * itemCount
    if (!Number.isSafeInteger(total) || total > 64 * 1024 * 1024) throw new Error('TIFF value is too large')
    let valueBytes: Uint8Array
    if (total <= 4) {
      valueBytes = bytes.slice(at + 8, at + 8 + total)
    } else {
      const valueOffset = u32(bytes, at + 8, little)
      if (valueOffset + total > bytes.length) throw new Error('TIFF value offset out of range')
      valueBytes = bytes.subarray(valueOffset, valueOffset + total)
    }
    const entry: RawEntry = { tag, type, count: itemCount, valueBytes, entryOffset: at }
    const isPointer = (tag === 0x8769 || tag === 0x8825 || tag === 0xa005) && (type === 4 || type === 13) && itemCount === 1
    if (isPointer) {
      const childOffset = u32(bytes, at + 8, little)
      if (childOffset !== 0) {
        try {
          entry.child = parseRawNode(bytes, childOffset, little, depth + 1, new Set(seen))
          entry.pointerType = type
        } catch {
          // Keep malformed child blocks out of the parsed tree rather than rejecting readable tags.
        }
      }
    }
    entries.push(entry)
  }
  return { entries, nextIfd: u32(bytes, entriesEnd, little) }
}

function parseTiff(bytes: Uint8Array): ParsedTiff {
  if (bytes.length < 8) throw new Error('TIFF header is missing')
  const order = bytes[0] === 0x49 && bytes[1] === 0x49 ? 'II' : bytes[0] === 0x4d && bytes[1] === 0x4d ? 'MM' : ''
  if (order === '') throw new Error('unsupported TIFF byte order')
  const little = order === 'II'
  if (u16(bytes, 2, little) !== 42) throw new Error('invalid TIFF magic')
  const ifd0Offset = u32(bytes, 4, little)
  const ifd0 = parseRawNode(bytes, ifd0Offset, little, 0, new Set())
  return { little, ifd0, ifd1Offset: ifd0.nextIfd }
}

function numbersFromEntry(entry: RawEntry, little: boolean): number[] {
  const values: number[] = []
  const data = entry.valueBytes
  const size = TYPE_SIZES[entry.type] ?? 1
  for (let index = 0; index < entry.count; index += 1) {
    const at = index * size
    if (at + size > data.length) break
    switch (entry.type) {
      case 1:
      case 6:
      case 7:
        values.push(data[at])
        break
      case 3:
        values.push(u16(data, at, little))
        break
      case 8:
        values.push(little ? (data[at] | (data[at + 1] << 8)) << 16 >> 16 : ((data[at] << 8) | data[at + 1]) << 16 >> 16)
        break
      case 4:
      case 13:
        values.push(u32(data, at, little))
        break
      case 9:
        values.push(little ? (data[at] | (data[at + 1] << 8) | (data[at + 2] << 16) | (data[at + 3] << 24)) : (data[at] << 24) | (data[at + 1] << 16) | (data[at + 2] << 8) | data[at + 3])
        break
      case 5:
        values.push(u32(data, at + 4, little) === 0 ? 0 : u32(data, at, little) / u32(data, at + 4, little))
        break
      case 10: {
        const den = little ? (data[at + 4] | (data[at + 5] << 8) | (data[at + 6] << 16) | (data[at + 7] << 24)) : (data[at + 4] << 24) | (data[at + 5] << 16) | (data[at + 6] << 8) | data[at + 7]
        values.push(den === 0 ? 0 : u32(data, at, little) / den)
        break
      }
      default:
        break
    }
  }
  return values
}

function asciiFromEntry(entry: RawEntry): string {
  const bytes = entry.valueBytes
  let end = bytes.length
  for (let index = 0; index < bytes.length; index += 1) {
    if (bytes[index] === 0) {
      end = index
      break
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, end)).trim()
}

function entryText(entry: RawEntry, little: boolean): string {
  if (entry.type === 2) return asciiFromEntry(entry)
  if (entry.type === 5 || entry.type === 10) {
    const values = numbersFromEntry(entry, little)
    return values.map((value) => formatNumber(value)).join(', ')
  }
  const values = numbersFromEntry(entry, little)
  if (values.length === 0) return ''
  if (values.length <= 8) return values.map((value) => formatNumber(value)).join(', ')
  return `${values.slice(0, 8).map((value) => formatNumber(value)).join(', ')} … (${values.length})`
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  if (Number.isInteger(value)) return String(value)
  return String(Number(value.toFixed(6)))
}

const IFD0_TAGS: Record<number, string> = {
  0x010e: 'ImageDescription',
  0x010f: 'Make',
  0x0110: 'Model',
  0x0112: 'Orientation',
  0x011a: 'XResolution',
  0x011b: 'YResolution',
  0x0128: 'ResolutionUnit',
  0x0131: 'Software',
  0x0132: 'DateTime',
  0x013b: 'Artist',
  0x8298: 'Copyright',
}

const EXIF_TAGS: Record<number, string> = {
  0x829a: 'ExposureTime',
  0x829d: 'FNumber',
  0x8822: 'ExposureProgram',
  0x8827: 'ISOSpeedRatings',
  0x9000: 'ExifVersion',
  0x9003: 'DateTimeOriginal',
  0x9004: 'DateTimeDigitized',
  0x9010: 'OffsetTime',
  0x9011: 'OffsetTimeOriginal',
  0x9012: 'OffsetTimeDigitized',
  0x9201: 'ShutterSpeedValue',
  0x9202: 'ApertureValue',
  0x9204: 'ExposureBiasValue',
  0x9207: 'MeteringMode',
  0x9209: 'Flash',
  0x920a: 'FocalLength',
  0x9291: 'SubSecTimeOriginal',
  0xa002: 'ExifImageWidth',
  0xa003: 'ExifImageHeight',
  0xa403: 'WhiteBalance',
  0xa405: 'FocalLengthIn35mmFilm',
  0xa406: 'SceneCaptureType',
  0xa420: 'ImageUniqueID',
  0xa430: 'CameraOwnerName',
  0xa431: 'BodySerialNumber',
  0xa433: 'LensMake',
  0xa434: 'LensModel',
  0xa435: 'LensSerialNumber',
}

const GPS_TAGS: Record<number, string> = {
  0x0000: 'GPSVersionID',
  0x0001: 'GPSLatitudeRef',
  0x0002: 'GPSLatitude',
  0x0003: 'GPSLongitudeRef',
  0x0004: 'GPSLongitude',
  0x0005: 'GPSAltitudeRef',
  0x0006: 'GPSAltitude',
  0x0007: 'GPSTimeStamp',
  0x001d: 'GPSDateStamp',
}

function findEntry(node: RawNode, tag: number): RawEntry | undefined {
  return node.entries.find((entry) => entry.tag === tag)
}

function dmsToDecimal(values: number[], ref: string): number | null {
  if (values.length < 3 || values.some((value) => !Number.isFinite(value))) return null
  const decimal = values[0] + values[1] / 60 + values[2] / 3600
  if (!Number.isFinite(decimal)) return null
  const upper = ref.toUpperCase()
  return upper === 'S' || upper === 'W' ? -decimal : decimal
}

function dmsText(values: number[], ref: string): string {
  if (values.length < 3) return values.join(', ')
  const hemisphere = ref ? ` ${ref.toUpperCase()}` : ''
  return `${values[0]}° ${values[1]}′ ${Number(values[2].toFixed(3))}″${hemisphere}`
}

function parseGps(gps: RawNode | undefined, little: boolean, tags: MetadataTag[]): { hasGps: boolean; gps: GpsCoordinates | null } {
  if (!gps || gps.entries.length === 0) return { hasGps: false, gps: null }
  let latRef = ''
  let lonRef = ''
  let latValues: number[] = []
  let lonValues: number[] = []
  for (const entry of gps.entries) {
    const key = GPS_TAGS[entry.tag]
    if (!key) continue
    if (entry.tag === 0x0001) latRef = asciiFromEntry(entry)
    else if (entry.tag === 0x0003) lonRef = asciiFromEntry(entry)
    else if (entry.tag === 0x0002) latValues = numbersFromEntry(entry, little)
    else if (entry.tag === 0x0004) lonValues = numbersFromEntry(entry, little)
    let value = entryText(entry, little)
    if (entry.tag === 0x0002) value = dmsText(latValues, latRef)
    else if (entry.tag === 0x0004) value = dmsText(lonValues, lonRef)
    tags.push({ group: 'GPS', key, value })
  }
  const lat = dmsToDecimal(latValues, latRef)
  const lon = dmsToDecimal(lonValues, lonRef)
  return {
    hasGps: true,
    gps: lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { latitude: lat, longitude: lon } : null,
  }
}

interface TiffMetadataResult {
  little: boolean
  orientation: number | null
  hasGps: boolean
  gps: GpsCoordinates | null
  hasThumbnail: boolean
  tags: MetadataTag[]
}

function readTiffMetadata(tiff: Uint8Array): TiffMetadataResult {
  const parsed = parseTiff(tiff)
  const { little } = parsed
  const tags: MetadataTag[] = []
  let orientation: number | null = null
  for (const entry of parsed.ifd0.entries) {
    if (entry.tag === 0x0112) {
      const values = numbersFromEntry(entry, little)
      if (values.length > 0 && values[0] >= 1 && values[0] <= 8) orientation = values[0]
    }
    const key = IFD0_TAGS[entry.tag]
    if (key) tags.push({ group: 'IFD0', key, value: entryText(entry, little) })
  }
  const exifNode = findEntry(parsed.ifd0, 0x8769)?.child
  if (exifNode) {
    for (const entry of exifNode.entries) {
      const key = EXIF_TAGS[entry.tag]
      if (key) tags.push({ group: 'EXIF', key, value: entryText(entry, little) })
    }
  }
  const gpsNode = findEntry(parsed.ifd0, 0x8825)?.child
  const gps = parseGps(gpsNode, little, tags)
  return {
    little,
    orientation,
    hasGps: gps.hasGps,
    gps: gps.gps,
    hasThumbnail: parsed.ifd1Offset !== 0,
    tags,
  }
}

/** Losslessly rebuilds the TIFF block without the GPS IFD (and without IFD1 thumbnails). */
export function stripGpsFromTiff(tiff: Uint8Array): Uint8Array {
  const parsed = parseTiff(tiff)
  const little = parsed.little

  function cleanNode(node: RawNode): RawNode {
    return {
      entries: node.entries
        .filter((entry) => entry.tag !== 0x8825)
        .map((entry) => (entry.child ? { ...entry, child: cleanNode(entry.child) } : { ...entry })),
      nextIfd: 0,
    }
  }

  const root = cleanNode(parsed.ifd0)
  const out = new ByteWriter(Math.max(256, tiff.length))
  out.writeBytes(tiff.subarray(0, 2))
  out.u16(42, little)
  out.u32(8, little)

  const writeNode = (node: RawNode): number => {
    const offset = out.length
    out.u16(node.entries.length, little)
    const slots: Array<{ pos: number; data?: Uint8Array; child?: RawNode }> = []
    for (const entry of node.entries) {
      out.u16(entry.tag, little)
      out.u16(entry.type, little)
      out.u32(entry.count, little)
      const pos = out.length
      out.skip(4)
      if (entry.child) {
        slots.push({ pos, child: entry.child })
      } else if (entry.valueBytes.length <= 4) {
        out.writeAt(pos, entry.valueBytes)
      } else {
        slots.push({ pos, data: entry.valueBytes })
      }
    }
    out.u32(0, little)
    for (const slot of slots) {
      out.align(2)
      if (slot.data) {
        const dataOffset = out.length
        out.writeBytes(slot.data)
        out.u32At(slot.pos, dataOffset, little)
      } else if (slot.child) {
        const childOffset = writeNode(slot.child)
        out.u32At(slot.pos, childOffset, little)
      }
    }
    return offset
  }

  writeNode(root)
  return out.toBytes()
}

class ByteWriter {
  private buffer: Uint8Array
  length = 0

  constructor(initialSize: number) {
    this.buffer = new Uint8Array(Math.max(16, initialSize))
  }

  private ensure(extra: number): void {
    const needed = this.length + extra
    if (needed <= this.buffer.length) return
    let size = this.buffer.length
    while (size < needed) size *= 2
    const next = new Uint8Array(size)
    next.set(this.buffer.subarray(0, this.length))
    this.buffer = next
  }

  skip(count: number): void {
    this.ensure(count)
    this.buffer.fill(0, this.length, this.length + count)
    this.length += count
  }

  writeBytes(bytes: Uint8Array): void {
    this.ensure(bytes.length)
    this.buffer.set(bytes, this.length)
    this.length += bytes.length
  }

  u8(value: number): void {
    this.ensure(1)
    this.buffer[this.length++] = value & 0xff
  }

  u16(value: number, little: boolean): void {
    this.ensure(2)
    if (little) {
      this.buffer[this.length++] = value & 0xff
      this.buffer[this.length++] = (value >>> 8) & 0xff
    } else {
      this.buffer[this.length++] = (value >>> 8) & 0xff
      this.buffer[this.length++] = value & 0xff
    }
  }

  u32(value: number, little: boolean): void {
    this.ensure(4)
    const at = this.length
    this.u32At(at, value, little)
    this.length += 4
  }

  u32At(at: number, value: number, little: boolean): void {
    if (little) {
      this.buffer[at] = value & 0xff
      this.buffer[at + 1] = (value >>> 8) & 0xff
      this.buffer[at + 2] = (value >>> 16) & 0xff
      this.buffer[at + 3] = (value >>> 24) & 0xff
    } else {
      this.buffer[at] = (value >>> 24) & 0xff
      this.buffer[at + 1] = (value >>> 16) & 0xff
      this.buffer[at + 2] = (value >>> 8) & 0xff
      this.buffer[at + 3] = value & 0xff
    }
  }

  writeAt(at: number, bytes: Uint8Array): void {
    for (let index = 0; index < 4; index += 1) this.buffer[at + index] = index < bytes.length ? bytes[index] : 0
  }

  align(boundary: number): void {
    const remainder = this.length % boundary
    if (remainder !== 0) this.skip(boundary - remainder)
  }

  toBytes(): Uint8Array {
    return this.buffer.slice(0, this.length)
  }
}

interface JpegSegment {
  marker: number
  start: number
  end: number
  dataStart: number
  dataEnd: number
}

interface JpegStructure {
  segments: JpegSegment[]
  scanStart: number | null
  width: number | null
  height: number | null
}

function scanJpeg(bytes: Uint8Array, strict = true): JpegStructure {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('not a JPEG file')
  const segments: JpegSegment[] = []
  let width: number | null = null
  let height: number | null = null
  let scanStart: number | null = null
  let pos = 2
  while (pos + 1 < bytes.length) {
    const start = pos
    if (bytes[pos] !== 0xff) {
      if (strict) throw new Error('JPEG marker expected')
      break
    }
    let markerPos = pos + 1
    while (markerPos < bytes.length && bytes[markerPos] === 0xff) markerPos += 1
    if (markerPos >= bytes.length) break
    const marker = bytes[markerPos]
    pos = markerPos + 1
    if (marker === 0xd9) {
      break
    }
    if (marker === 0xda) {
      scanStart = start
      break
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      segments.push({ marker, start, end: pos, dataStart: pos, dataEnd: pos })
      continue
    }
    if (pos + 2 > bytes.length) {
      if (strict) throw new Error('truncated JPEG segment')
      break
    }
    const length = u16be(bytes, pos)
    if (length < 2 || pos + length > bytes.length) {
      if (strict) throw new Error('invalid JPEG segment length')
      break
    }
    const dataStart = pos + 2
    const dataEnd = pos + length
    segments.push({ marker, start, end: dataEnd, dataStart, dataEnd })
    const isSof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)
    if (isSof && dataEnd - dataStart >= 5) {
      height = u16be(bytes, dataStart + 1)
      width = u16be(bytes, dataStart + 3)
    }
    pos = dataEnd
  }
  if (strict && scanStart === null) throw new Error('JPEG scan data is missing')
  return { segments, scanStart, width, height }
}

function bytesEqualPrefix(bytes: Uint8Array, start: number, end: number, prefix: string): boolean {
  if (end - start < prefix.length) return false
  for (let index = 0; index < prefix.length; index += 1) {
    if (bytes[start + index] !== prefix.charCodeAt(index)) return false
  }
  return true
}

function isExifSegment(bytes: Uint8Array, seg: JpegSegment): boolean {
  return seg.marker === 0xe1 && bytesEqualPrefix(bytes, seg.dataStart, seg.dataEnd, 'Exif\0\0')
}

function isXmpSegment(bytes: Uint8Array, seg: JpegSegment): boolean {
  return seg.marker === 0xe1 && bytesEqualPrefix(bytes, seg.dataStart, seg.dataEnd, 'http://ns.adobe.com/xap/1.0/\0')
}

function isIccSegment(bytes: Uint8Array, seg: JpegSegment): boolean {
  return seg.marker === 0xe2 && bytesEqualPrefix(bytes, seg.dataStart, seg.dataEnd, 'ICC_PROFILE\0')
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function jpegSegment(marker: number, payload: Uint8Array): Uint8Array {
  if (payload.length + 2 > 0xffff) throw new ToolkitError('EXIF-1004', 'metadata segment is too large to write')
  const out = new Uint8Array(payload.length + 4)
  out[0] = 0xff
  out[1] = marker
  out[2] = ((payload.length + 2) >>> 8) & 0xff
  out[3] = (payload.length + 2) & 0xff
  out.set(payload, 4)
  return out
}

export function stripJpegMetadata(bytes: Uint8Array, options: { keepColorProfile?: boolean } = {}): { bytes: Uint8Array; removed: number } {
  let structure: JpegStructure
  try {
    structure = scanJpeg(bytes, true)
  } catch (error) {
    throw new ToolkitError('EXIF-1002', error instanceof Error ? error.message : 'invalid JPEG')
  }
  const keepIcc = options.keepColorProfile !== false
  const parts: Uint8Array[] = [bytes.subarray(0, 2)]
  let removed = 0
  for (const seg of structure.segments) {
    const metadata = seg.marker === 0xfe || (seg.marker >= 0xe1 && seg.marker <= 0xef)
    if (metadata) {
      if (seg.marker === 0xe2 && keepIcc && isIccSegment(bytes, seg)) {
        parts.push(bytes.subarray(seg.start, seg.end))
      } else {
        removed += 1
      }
    } else {
      parts.push(bytes.subarray(seg.start, seg.end))
    }
  }
  parts.push(bytes.subarray(structure.scanStart ?? bytes.length))
  return { bytes: concatBytes(parts), removed }
}

export function stripJpegGps(bytes: Uint8Array): { bytes: Uint8Array; removedGps: boolean; changed: boolean } {
  let structure: JpegStructure
  try {
    structure = scanJpeg(bytes, true)
  } catch (error) {
    throw new ToolkitError('EXIF-1002', error instanceof Error ? error.message : 'invalid JPEG')
  }
  const parts: Uint8Array[] = [bytes.subarray(0, 2)]
  let removedGps = false
  let changed = false
  let sawExif = false
  for (const seg of structure.segments) {
    if (isExifSegment(bytes, seg)) {
      sawExif = true
      const payload = bytes.subarray(seg.dataStart, seg.dataEnd)
      const tiff = payload.subarray(6)
      let metadata: TiffMetadataResult | null = null
      try {
        metadata = readTiffMetadata(tiff)
      } catch {
        metadata = null
      }
      if (metadata?.hasGps) {
        const rebuilt = stripGpsFromTiff(tiff)
        const payloadParts = [new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00]), rebuilt]
        parts.push(jpegSegment(0xe1, concatBytes(payloadParts)))
        removedGps = true
        changed = true
      } else if (metadata) {
        parts.push(bytes.subarray(seg.start, seg.end))
      } else {
        // Unreadable EXIF: drop it in privacy mode instead of risking a hidden GPS block.
        changed = true
      }
      continue
    }
    if (isXmpSegment(bytes, seg) || seg.marker === 0xed || seg.marker === 0xfe) {
      changed = true
      continue
    }
    parts.push(bytes.subarray(seg.start, seg.end))
  }
  if (!sawExif) {
    // No EXIF, but XMP/IPTC/comments may still carry location data and are already filtered above.
  }
  parts.push(bytes.subarray(structure.scanStart ?? bytes.length))
  return { bytes: concatBytes(parts), removedGps, changed }
}

function metadataFromJpeg(bytes: Uint8Array, fileName: string, totalBytes: number, structure?: JpegStructure): ImageMetadata {
  const jpeg = structure ?? scanJpeg(bytes, false)
  let tiffMeta: TiffMetadataResult | null = null
  let hasExif = false
  let hasXmp = false
  let hasIptc = false
  let hasIcc = false
  let hasComments = false
  for (const seg of jpeg.segments) {
    if (isExifSegment(bytes, seg)) {
      hasExif = true
      if (!tiffMeta) {
        try {
          tiffMeta = readTiffMetadata(bytes.subarray(seg.dataStart + 6, seg.dataEnd))
        } catch {
          tiffMeta = null
        }
      }
    } else if (isXmpSegment(bytes, seg)) hasXmp = true
    else if (seg.marker === 0xed) hasIptc = true
    else if (isIccSegment(bytes, seg)) hasIcc = true
    else if (seg.marker === 0xfe) hasComments = true
  }
  return {
    format: 'jpeg',
    fileName,
    bytes: totalBytes,
    width: jpeg.width,
    height: jpeg.height,
    orientation: tiffMeta?.orientation ?? null,
    hasExif,
    hasGps: Boolean(tiffMeta?.hasGps),
    gps: tiffMeta?.gps ?? null,
    hasXmp,
    hasIptc,
    hasIcc,
    hasComments,
    hasThumbnail: Boolean(tiffMeta?.hasThumbnail),
    tags: tiffMeta?.tags ?? [],
  }
}

/** Parses metadata without decoding pixels; malformed input degrades to `unsupported`. */
export function parseImageMetadata(bytes: Uint8Array, fileName = 'image', totalBytes = bytes.length): ImageMetadata {
  const format = sniffDeclaredFormat(bytes)
  const empty = (declared: 'unsupported' | 'jpeg'): ImageMetadata => ({
    format: declared,
    fileName,
    bytes: totalBytes,
    width: null,
    height: null,
    orientation: null,
    hasExif: false,
    hasGps: false,
    gps: null,
    hasXmp: false,
    hasIptc: false,
    hasIcc: false,
    hasComments: false,
    hasThumbnail: false,
    tags: [],
  })
  if (format === 'unsupported') return empty('unsupported')
  try {
    return metadataFromJpeg(bytes, fileName, totalBytes)
  } catch {
    return empty('jpeg')
  }
}

/** Applies an EXIF orientation (1..8) to raw RGBA pixels. */
export function applyOrientation(data: Uint8ClampedArray, width: number, height: number, orientation: number): { data: Uint8ClampedArray; width: number; height: number } {
  const normalized = orientation >= 1 && orientation <= 8 ? orientation : 1
  if (normalized === 1) return { data, width, height }
  const swapped = normalized >= 5
  const outWidth = swapped ? height : width
  const outHeight = swapped ? width : height
  const out = new Uint8ClampedArray(data.length)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let dx = x
      let dy = y
      switch (normalized) {
        case 2:
          dx = width - 1 - x
          dy = y
          break
        case 3:
          dx = width - 1 - x
          dy = height - 1 - y
          break
        case 4:
          dx = x
          dy = height - 1 - y
          break
        case 5:
          dx = y
          dy = x
          break
        case 6:
          dx = height - 1 - y
          dy = x
          break
        case 7:
          dx = height - 1 - y
          dy = width - 1 - x
          break
        case 8:
          dx = y
          dy = width - 1 - x
          break
        default:
          break
      }
      const src = (y * width + x) * 4
      const dst = (dy * outWidth + dx) * 4
      out[dst] = data[src]
      out[dst + 1] = data[src + 1]
      out[dst + 2] = data[src + 2]
      out[dst + 3] = data[src + 3]
    }
  }
  return { data: out, width: outWidth, height: outHeight }
}

/** Lossless cleanup for JPEG, used when no pixel transform is needed. */
export function cleanBytesLossless(bytes: Uint8Array, config: ExifConfig): { bytes: Uint8Array; removedGps: boolean; changed: boolean } {
  if (sniffDeclaredFormat(bytes) !== 'jpeg') throw new ToolkitError('EXIF-1003', 'only JPEG metadata is supported by this tool')
  if (config.mode === 'gps') {
    const result = stripJpegGps(bytes)
    return { bytes: result.bytes, removedGps: result.removedGps, changed: result.changed }
  }
  const result = stripJpegMetadata(bytes, { keepColorProfile: config.keepColorProfile })
  return { bytes: result.bytes, removedGps: false, changed: result.removed > 0 }
}


export const MAX_THUMBNAIL_BYTES = 1024 * 1024

export type ThumbnailExtractionReason =
  | 'found'
  | 'no-exif'
  | 'invalid-exif'
  | 'no-thumbnail'
  | 'truncated-thumbnail'
  | 'invalid-thumbnail'
  | 'too-large'
  | 'invalid-jpeg'

export interface EmbeddedThumbnailResult {
  found: boolean
  reason: ThumbnailExtractionReason
  bytes?: Uint8Array
  width: number | null
  height: number | null
  declaredLength: number | null
  availableLength: number | null
  offset: number | null
  warnings: string[]
}

function jpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let pos = 2
  while (pos + 3 < bytes.length) {
    if (bytes[pos] !== 0xff) {
      pos += 1
      continue
    }
    let marker = bytes[pos + 1]
    while (marker === 0xff && pos + 2 < bytes.length) {
      pos += 1
      marker = bytes[pos + 1]
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      pos += 2
      continue
    }
    if (marker === 0xd9 || marker === 0xda || pos + 4 > bytes.length) return null
    const length = u16be(bytes, pos + 2)
    if (length < 2 || pos + 2 + length > bytes.length) return null
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isSof && length >= 7) {
      const height = u16be(bytes, pos + 5)
      const width = u16be(bytes, pos + 7)
      return width > 0 && height > 0 ? { width, height } : null
    }
    pos += 2 + length
  }
  return null
}

/** Extracts the raw JPEG thumbnail stored in EXIF IFD1; never generates a substitute from full pixels. */
export function extractExifThumbnail(bytes: Uint8Array, maxBytes = MAX_THUMBNAIL_BYTES): EmbeddedThumbnailResult {
  const empty = (reason: ThumbnailExtractionReason, warnings: string[] = [], extra: Partial<EmbeddedThumbnailResult> = {}): EmbeddedThumbnailResult => ({
    found: false,
    reason,
    width: null,
    height: null,
    declaredLength: null,
    availableLength: null,
    offset: null,
    warnings,
    ...extra,
  })
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return empty('invalid-jpeg', ['not-jpeg'])
  let structure: JpegStructure
  try {
    structure = scanJpeg(bytes, true)
  } catch {
    return empty('invalid-jpeg', ['invalid-jpeg'])
  }
  let tiff: Uint8Array | null = null
  for (const seg of structure.segments) {
    if (!isExifSegment(bytes, seg)) continue
    if (seg.dataStart + 6 <= seg.dataEnd) {
      tiff = bytes.subarray(seg.dataStart + 6, seg.dataEnd)
      break
    }
  }
  if (!tiff) return empty('no-exif', ['no-exif'])
  let parsed: ParsedTiff
  try {
    parsed = parseTiff(tiff)
  } catch {
    return empty('invalid-exif', ['invalid-exif'])
  }
  if (!parsed.ifd1Offset) return empty('no-thumbnail', ['no-thumbnail'])
  let ifd1: RawNode
  try {
    ifd1 = parseRawNode(tiff, parsed.ifd1Offset, parsed.little, 1, new Set())
  } catch {
    return empty('invalid-exif', ['invalid-exif'])
  }
  const offsetEntry = ifd1.entries.find((entry) => entry.tag === 0x0201)
  const lengthEntry = ifd1.entries.find((entry) => entry.tag === 0x0202)
  if (!offsetEntry || !lengthEntry) return empty('no-thumbnail', ['no-thumbnail'])
  const offset = numbersFromEntry(offsetEntry, parsed.little)[0]
  const declaredLength = numbersFromEntry(lengthEntry, parsed.little)[0]
  if (!Number.isInteger(offset) || !Number.isInteger(declaredLength) || declaredLength <= 0) {
    return empty('no-thumbnail', ['no-thumbnail'])
  }
  const availableLength = offset >= 0 && offset < tiff.length ? tiff.length - offset : 0
  if (declaredLength > maxBytes) {
    return empty('too-large', ['thumbnail-too-large'], { declaredLength, availableLength, offset })
  }
  if (availableLength < declaredLength) {
    return empty('truncated-thumbnail', ['truncated-thumbnail'], { declaredLength, availableLength, offset })
  }
  const raw = tiff.slice(offset, offset + declaredLength)
  const size = jpegDimensions(raw)
  if (!size) {
    return empty('invalid-thumbnail', ['invalid-thumbnail'], { declaredLength, availableLength, offset })
  }
  return {
    found: true,
    reason: 'found',
    bytes: raw,
    width: size.width,
    height: size.height,
    declaredLength,
    availableLength,
    offset,
    warnings: [],
  }
}

export interface CopyrightConfig {
  artist: string
  copyright: string
}

export const DEFAULT_COPYRIGHT_CONFIG: CopyrightConfig = { artist: '', copyright: '' }
export const MAX_COPYRIGHT_TEXT = 256

export function normalizeCopyrightConfig(
  input: unknown,
  base: CopyrightConfig = DEFAULT_COPYRIGHT_CONFIG,
): { config: CopyrightConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const field of ['artist', 'copyright'] as const) {
    if (patch[field] === undefined) continue
    if (typeof patch[field] !== 'string') {
      warnings.push({ field, reason: 'expected-string' })
      continue
    }
    let value = patch[field].replace(/\0/g, '').trim()
    const chars = Array.from(value)
    if (chars.length > MAX_COPYRIGHT_TEXT) {
      value = chars.slice(0, MAX_COPYRIGHT_TEXT).join('')
      warnings.push({ field, reason: 'max-256' })
    }
    config[field] = value
  }
  return { config, warnings }
}

function encodeExifText(value: string): Uint8Array {
  const bytes = new TextEncoder().encode(value)
  const out = new Uint8Array(bytes.length + 1)
  out.set(bytes)
  return out
}

/** Appends a new IFD0 with updated ASCII tags; all original TIFF bytes/offsets stay valid. */
export function writeTiffTextTags(tiff: Uint8Array, updates: Record<number, string>): Uint8Array {
  const parsed = parseTiff(tiff)
  const little = parsed.little
  const updated = new Map<number, Uint8Array>()
  for (const key of Object.keys(updates)) {
    const tag = Number(key)
    if (!Number.isInteger(tag)) continue
    updated.set(tag, updates[tag] === '' ? new Uint8Array(0) : encodeExifText(updates[tag]))
  }
  type Descriptor = { tag: number; raw?: Uint8Array; value?: Uint8Array }
  const descriptors: Descriptor[] = []
  const seen = new Set<number>()
  for (const entry of parsed.ifd0.entries) {
    if (updated.has(entry.tag)) {
      if (seen.has(entry.tag)) continue
      seen.add(entry.tag)
      const value = updated.get(entry.tag)!
      if (value.length > 0) descriptors.push({ tag: entry.tag, value })
    } else {
      descriptors.push({ tag: entry.tag, raw: tiff.subarray(entry.entryOffset, entry.entryOffset + 12) })
    }
  }
  for (const [tag, value] of updated) {
    if (!seen.has(tag) && value.length > 0) descriptors.push({ tag, value })
  }
  descriptors.sort((a, b) => a.tag - b.tag)
  const newIfdOffset = (tiff.length + 1) & ~1
  const ifdSize = 2 + descriptors.length * 12 + 4
  const out = new ByteWriter(newIfdOffset + ifdSize + 1024)
  out.writeBytes(tiff)
  out.align(2)
  out.u16(descriptors.length, little)
  const slots: Array<{ pos: number; data: Uint8Array }> = []
  for (const descriptor of descriptors) {
    if (descriptor.raw) {
      out.writeBytes(descriptor.raw)
      continue
    }
    const value = descriptor.value!
    out.u16(descriptor.tag, little)
    out.u16(2, little)
    out.u32(value.length, little)
    const pos = out.length
    out.skip(4)
    if (value.length <= 4) out.writeAt(pos, value)
    else slots.push({ pos, data: value })
  }
  out.u32(parsed.ifd0.nextIfd, little)
  for (const slot of slots) {
    out.align(2)
    const offset = out.length
    out.writeBytes(slot.data)
    out.u32At(slot.pos, offset, little)
  }
  out.u32At(4, newIfdOffset, little)
  return out.toBytes()
}

export interface CopyrightVerification {
  verified: boolean
  artist: string | null
  copyright: string | null
  gpsPreserved: boolean
  bytesOutsideExifUnchanged: boolean
}

function metadataTagValue(meta: ImageMetadata, key: string): string | null {
  return meta.tags.find((tag) => tag.group === 'IFD0' && tag.key === key)?.value ?? null
}

function withoutExifSegment(bytes: Uint8Array): Uint8Array {
  const jpeg = scanJpeg(bytes, true)
  const exif = jpeg.segments.find((segment) => isExifSegment(bytes, segment))
  if (!exif) return bytes
  return concatBytes([bytes.subarray(0, exif.start), bytes.subarray(exif.end)])
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  for (let index = 0; index < a.length; index += 1) if (a[index] !== b[index]) return false
  return true
}

/** Reads the output back and verifies tags, GPS/other metadata and unchanged non-EXIF bytes. */
export function verifyJpegCopyright(original: Uint8Array, output: Uint8Array, config: CopyrightConfig): CopyrightVerification {
  const before = parseImageMetadata(original, 'before.jpg', original.length)
  const after = parseImageMetadata(output, 'after.jpg', output.length)
  const beforeArtist = metadataTagValue(before, 'Artist')
  const beforeCopyright = metadataTagValue(before, 'Copyright')
  const artist = metadataTagValue(after, 'Artist')
  const copyright = metadataTagValue(after, 'Copyright')
  const artistMatch = config.artist ? artist === config.artist : artist === beforeArtist
  const copyrightMatch = config.copyright ? copyright === config.copyright : copyright === beforeCopyright
  const gpsPreserved = before.hasGps === after.hasGps && JSON.stringify(before.gps) === JSON.stringify(after.gps)
  const otherTags = (meta: ImageMetadata) =>
    meta.tags
      .filter((tag) => !(tag.group === 'IFD0' && (tag.key === 'Artist' || tag.key === 'Copyright')))
      .map((tag) => `${tag.group}:${tag.key}:${tag.value}`)
      .sort()
  const otherTagsPreserved = JSON.stringify(otherTags(before)) === JSON.stringify(otherTags(after))
  const flagsPreserved =
    (!before.hasExif || after.hasExif) &&
    before.hasXmp === after.hasXmp &&
    before.hasIptc === after.hasIptc &&
    before.hasIcc === after.hasIcc &&
    before.hasComments === after.hasComments &&
    before.hasThumbnail === after.hasThumbnail &&
    before.orientation === after.orientation &&
    before.width === after.width &&
    before.height === after.height
  let bytesOutsideExifUnchanged = false
  try {
    bytesOutsideExifUnchanged = sameBytes(withoutExifSegment(original), withoutExifSegment(output))
  } catch {
    bytesOutsideExifUnchanged = false
  }
  return {
    verified: artistMatch && copyrightMatch && gpsPreserved && otherTagsPreserved && flagsPreserved && bytesOutsideExifUnchanged,
    artist,
    copyright,
    gpsPreserved,
    bytesOutsideExifUnchanged,
  }
}

export interface CopyrightWriteResult extends CopyrightVerification {
  bytes: Uint8Array
  artist: string
  copyright: string
}

/** Writes only Artist/Copyright into JPEG EXIF without re-encoding pixels or dropping other metadata. */
export function writeJpegCopyright(bytes: Uint8Array, rawConfig: unknown): CopyrightWriteResult {
  const { config } = normalizeCopyrightConfig(rawConfig)
  const updates: Record<number, string> = {}
  if (config.artist) updates[0x013b] = config.artist
  if (config.copyright) updates[0x8298] = config.copyright
  if (Object.keys(updates).length === 0) throw new ToolkitError('COPYRIGHT-1001', 'enter Artist or Copyright')
  if (sniffDeclaredFormat(bytes) !== 'jpeg') throw new ToolkitError('COPYRIGHT-1003', 'only JPEG files are supported')
  let jpeg: JpegStructure
  try {
    jpeg = scanJpeg(bytes, true)
  } catch {
    throw new ToolkitError('COPYRIGHT-1002', 'invalid JPEG structure')
  }
  let output: Uint8Array
  try {
    const exif = jpeg.segments.find((segment) => isExifSegment(bytes, segment))
    if (exif) {
      const newTiff = writeTiffTextTags(bytes.subarray(exif.dataStart + 6, exif.dataEnd), updates)
      const payloadLength = 6 + newTiff.length
      if (payloadLength + 2 > 0xffff) throw new ToolkitError('COPYRIGHT-1004', 'EXIF block is too large')
      const segment = new Uint8Array(4 + payloadLength)
      segment[0] = 0xff
      segment[1] = 0xe1
      segment[2] = (payloadLength + 2) >> 8
      segment[3] = (payloadLength + 2) & 0xff
      segment.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4)
      segment.set(newTiff, 10)
      output = concatBytes([bytes.subarray(0, exif.start), segment, bytes.subarray(exif.end)])
    } else {
      const base = new Uint8Array([0x49, 0x49, 42, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      const newTiff = writeTiffTextTags(base, updates)
      const payloadLength = 6 + newTiff.length
      if (payloadLength + 2 > 0xffff) throw new ToolkitError('COPYRIGHT-1004', 'EXIF block is too large')
      const segment = new Uint8Array(4 + payloadLength)
      segment[0] = 0xff
      segment[1] = 0xe1
      segment[2] = (payloadLength + 2) >> 8
      segment[3] = (payloadLength + 2) & 0xff
      segment.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4)
      segment.set(newTiff, 10)
      const first = jpeg.segments[0]
      const insertAt = first && first.marker === 0xe0 && first.start === 2 ? first.end : 2
      output = concatBytes([bytes.subarray(0, insertAt), segment, bytes.subarray(insertAt)])
    }
  } catch (error) {
    if (error instanceof ToolkitError) throw error
    throw new ToolkitError('COPYRIGHT-1002', 'EXIF could not be updated safely')
  }
  const verification = verifyJpegCopyright(bytes, output, config)
  if (!verification.verified) throw new ToolkitError('COPYRIGHT-1002', 'metadata preservation verification failed')
  return { ...verification, bytes: output, artist: config.artist, copyright: config.copyright }
}
