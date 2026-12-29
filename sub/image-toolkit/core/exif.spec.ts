import { describe, expect, it } from 'vitest'

import {
  applyOrientation,
  cleanBytesLossless,
  DEFAULT_EXIF_CONFIG,
  normalizeExifConfig,
  parseImageMetadata,
  stripGpsFromTiff,
  extractExifThumbnail,
  MAX_THUMBNAIL_BYTES,
  stripJpegGps,
  stripJpegMetadata,
} from './exif'
import { ToolkitError } from './errors'

interface TiffOptions {
  orientation?: number
  withGps?: boolean
  withExif?: boolean
  withThumbnail?: boolean
}

/** Explicit little-endian TIFF/EXIF block with IFD0, Exif IFD, GPS IFD and optional IFD1. */
function makeExifTiff({ orientation = 6, withGps = true, withExif = true, withThumbnail = true }: TiffOptions = {}): Uint8Array {
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const writeU16 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff)
  const writeU32 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
  const writeStr = (value: string) => {
    for (const char of value) bytes.push(char.charCodeAt(0))
    bytes.push(0)
  }
  const pad = () => {
    if (bytes.length % 2 !== 0) bytes.push(0)
  }
  const setU32 = (at: number, value: number) => {
    bytes[at] = value & 0xff
    bytes[at + 1] = (value >>> 8) & 0xff
    bytes[at + 2] = (value >>> 16) & 0xff
    bytes[at + 3] = (value >>> 24) & 0xff
  }

  writeU16(3 + (withExif ? 1 : 0) + (withGps ? 1 : 0))
  writeU16(0x010f); writeU16(2); writeU32(8)
  const makePatch = bytes.length
  writeU32(0)
  writeU16(0x0110); writeU16(2); writeU32(8)
  const modelPatch = bytes.length
  writeU32(0)
  writeU16(0x0112); writeU16(3); writeU32(1); writeU16(orientation); writeU16(0)
  let exifValuePatch = -1
  if (withExif) {
    writeU16(0x8769); writeU16(4); writeU32(1)
    exifValuePatch = bytes.length
    writeU32(0)
  }
  let gpsValuePatch = -1
  if (withGps) {
    writeU16(0x8825); writeU16(4); writeU32(1)
    gpsValuePatch = bytes.length
    writeU32(0)
  }
  const ifd1OffsetAt = bytes.length
  writeU32(0)
  pad()

  const makeOffset = bytes.length
  writeStr('TestCam')
  pad()
  const modelOffset = bytes.length
  writeStr('Model X')
  pad()
  setU32(makePatch, makeOffset)
  setU32(modelPatch, modelOffset)

  if (withExif) {
    setU32(exifValuePatch, bytes.length)
    writeU16(2)
    writeU16(0x9003); writeU16(2); writeU32(20)
    const datePatch = bytes.length
    writeU32(0)
    writeU16(0x829d); writeU16(5); writeU32(1)
    const fPatch = bytes.length
    writeU32(0)
    writeU32(0)
    pad()
    setU32(datePatch, bytes.length)
    writeStr('2026:12:26 10:00:00')
    pad()
    setU32(fPatch, bytes.length)
    writeU32(28); writeU32(10)
    pad()
  }

  if (withGps) {
    setU32(gpsValuePatch, bytes.length)
    writeU16(4)
    writeU16(0x0001); writeU16(2); writeU32(2); bytes.push(78, 0, 0, 0) // "N\0"
    writeU16(0x0002); writeU16(5); writeU32(3)
    const latPatch = bytes.length
    writeU32(0)
    writeU16(0x0003); writeU16(2); writeU32(2); bytes.push(69, 0, 0, 0) // "E\0"
    writeU16(0x0004); writeU16(5); writeU32(3)
    const lonPatch = bytes.length
    writeU32(0)
    writeU32(0)
    pad()
    setU32(latPatch, bytes.length)
    for (const [n, d] of [[39, 1], [54, 1], [26, 1]]) { writeU32(n); writeU32(d) }
    setU32(lonPatch, bytes.length)
    for (const [n, d] of [[116, 1], [23, 1], [29, 1]]) { writeU32(n); writeU32(d) }
    pad()
  }

  if (withThumbnail) {
    setU32(ifd1OffsetAt, bytes.length)
    writeU16(0)
    writeU32(0)
  }
  return new Uint8Array(bytes)
}

function textBytes(text: string): number[] {
  return Array.from(text).map((char) => char.charCodeAt(0))
}

function segment(marker: number, payload: number[]): number[] {
  const length = payload.length + 2
  return [0xff, marker, (length >>> 8) & 0xff, length & 0xff, ...payload]
}

function buildJpeg(options: TiffOptions & { withXmp?: boolean; withIptc?: boolean; withIcc?: boolean; withComment?: boolean } = {}): Uint8Array {
  const { withXmp = true, withIptc = true, withIcc = true, withComment = true } = options
  const tiff = makeExifTiff(options)
  const bytes: number[] = [0xff, 0xd8]
  bytes.push(...segment(0xe0, [...textBytes('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]))
  bytes.push(...segment(0xe1, [...textBytes('Exif\0\0'), ...tiff]))
  if (withXmp) bytes.push(...segment(0xe1, [...textBytes('http://ns.adobe.com/xap/1.0/\0'), ...textBytes('<x:xmpmeta/>')]))
  if (withIcc) bytes.push(...segment(0xe2, [...textBytes('ICC_PROFILE\0'), 1, 1, 1, 2, 3]))
  if (withIptc) bytes.push(...segment(0xed, [...textBytes('Photoshop 3.0\0'), ...textBytes('IPTC')]))
  if (withComment) bytes.push(...segment(0xfe, textBytes('secret comment')))
  bytes.push(...segment(0xc0, [8, 0, 2, 0, 2, 1, 1, 0x11, 0]))
  bytes.push(...segment(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0x34, 0xff, 0xd9)
  return new Uint8Array(bytes)
}

describe('EXIF parsing', () => {
  it('reads JPEG camera tags, GPS, flags and dimensions', () => {
    const meta = parseImageMetadata(buildJpeg(), 'photo.jpg', 1234)
    expect(meta).toMatchObject({
      format: 'jpeg',
      width: 2,
      height: 2,
      orientation: 6,
      hasExif: true,
      hasGps: true,
      hasXmp: true,
      hasIptc: true,
      hasIcc: true,
      hasComments: true,
      hasThumbnail: true,
    })
    expect(meta.gps!.latitude).toBeCloseTo(39 + 54 / 60 + 26 / 3600, 5)
    expect(meta.gps!.longitude).toBeCloseTo(116 + 23 / 60 + 29 / 3600, 5)
    expect(meta.tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ group: 'IFD0', key: 'Make', value: 'TestCam' }),
        expect.objectContaining({ group: 'IFD0', key: 'Model', value: 'Model X' }),
        expect.objectContaining({ group: 'IFD0', key: 'Orientation', value: '6' }),
        expect.objectContaining({ group: 'EXIF', key: 'DateTimeOriginal', value: '2026:12:26 10:00:00' }),
        expect.objectContaining({ group: 'GPS', key: 'GPSLatitudeRef', value: 'N' }),
      ]),
    )
  })

  it('degrades unsupported or malformed input without throwing', () => {
    expect(parseImageMetadata(new Uint8Array([1, 2, 3])).format).toBe('unsupported')
    const brokenJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x0f, 0x45, 0x78])
    expect(parseImageMetadata(brokenJpeg)).toMatchObject({ format: 'jpeg', hasExif: false })
  })
})

describe('EXIF privacy cleaning', () => {
  it('removes GPS IFD and location blocks while preserving camera EXIF on JPEG', () => {
    const result = stripJpegGps(buildJpeg())
    expect(result.removedGps).toBe(true)
    expect(result.changed).toBe(true)
    const meta = parseImageMetadata(result.bytes, 'clean.jpg')
    expect(meta.hasGps).toBe(false)
    expect(meta.gps).toBeNull()
    expect(meta.hasXmp).toBe(false)
    expect(meta.hasIptc).toBe(false)
    expect(meta.hasComments).toBe(false)
    expect(meta.hasThumbnail).toBe(false)
    expect(meta.hasIcc).toBe(true)
    expect(meta.orientation).toBe(6)
    expect(meta.tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ group: 'IFD0', key: 'Make', value: 'TestCam' }),
        expect.objectContaining({ group: 'IFD0', key: 'Model', value: 'Model X' }),
        expect.objectContaining({ group: 'EXIF', key: 'DateTimeOriginal', value: '2026:12:26 10:00:00' }),
      ]),
    )
    expect(meta.tags.some((tag) => tag.group === 'GPS')).toBe(false)
    expect(result.bytes[0]).toBe(0xff)
    expect(result.bytes[1]).toBe(0xd8)
    expect(result.bytes[result.bytes.length - 2]).toBe(0xff)
    expect(result.bytes[result.bytes.length - 1]).toBe(0xd9)
  })

  it('is a no-op when no GPS or location metadata exists', () => {
    const clean = buildJpeg({ withGps: false, withThumbnail: false, withXmp: false, withIptc: false, withComment: false, withIcc: false })
    expect(stripJpegGps(clean)).toMatchObject({ removedGps: false, changed: false })
    expect(stripGpsFromTiff(makeExifTiff({ withGps: false })).length).toBeGreaterThan(8)
  })

  it('removes all metadata losslessly and optionally keeps ICC', () => {
    const original = buildJpeg()
    const kept = stripJpegMetadata(original, { keepColorProfile: true })
    expect(parseImageMetadata(kept.bytes, 'kept.jpg')).toMatchObject({
      hasExif: false,
      hasGps: false,
      hasXmp: false,
      hasIptc: false,
      hasComments: false,
      hasIcc: true,
      width: 2,
      height: 2,
    })
    const stripped = stripJpegMetadata(original, { keepColorProfile: false })
    expect(parseImageMetadata(stripped.bytes, 'stripped.jpg').hasIcc).toBe(false)
    expect(stripped.removed).toBeGreaterThan(kept.removed)
    expect(cleanBytesLossless(original, { ...DEFAULT_EXIF_CONFIG, keepColorProfile: false }).changed).toBe(true)
  })

  it('rejects unsupported formats and truncated JPEG on cleaning', () => {
    expect(() => cleanBytesLossless(new Uint8Array([1, 2, 3]), DEFAULT_EXIF_CONFIG)).toThrow(ToolkitError)
    expect(() => stripJpegMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x50]))).toThrow(ToolkitError)
  })
})

describe('orientation and config', () => {
  it('applies EXIF orientation 6 by rotating pixels clockwise', () => {
    const data = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 255,
      0, 0, 255, 255, 255, 255, 255, 255,
    ])
    const out = applyOrientation(data, 2, 2, 6)
    expect(out.width).toBe(2)
    expect(out.height).toBe(2)
    // Clockwise rotation of [R G; B W] is [B R; W G].
    expect(Array.from(out.data.slice(0, 4))).toEqual([0, 0, 255, 255])
    expect(Array.from(out.data.slice(4, 8))).toEqual([255, 0, 0, 255])
    expect(Array.from(out.data.slice(8, 12))).toEqual([255, 255, 255, 255])
    expect(Array.from(out.data.slice(12, 16))).toEqual([0, 255, 0, 255])
  })

  it('swaps dimensions for orientations 5-8', () => {
    const data = new Uint8ClampedArray(3 * 2 * 4).fill(255)
    const out = applyOrientation(data, 3, 2, 8)
    expect(out.width).toBe(2)
    expect(out.height).toBe(3)
  })

  it('normalizes configuration and reports warnings', () => {
    expect(normalizeExifConfig({ mode: 'gps', fixOrientation: false, keepColorProfile: false })).toEqual({
      config: { mode: 'gps', fixOrientation: false, keepColorProfile: false },
      warnings: [],
    })
    const bad = normalizeExifConfig({ mode: 'nope', fixOrientation: 'yes' })
    expect(bad.warnings.map((warning) => warning.field)).toEqual(['mode', 'fixOrientation'])
    expect(bad.config).toEqual(DEFAULT_EXIF_CONFIG)
    expect(normalizeExifConfig('bad').warnings[0]).toEqual({ field: 'config', reason: 'expected-object' })
  })
})


function tinyJpeg(width = 4, height = 3): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xc0, 0x00, 0x0b, 0x08, (height >> 8) & 255, height & 255, (width >> 8) & 255, width & 255,
    0x01, 0x01, 0x11, 0x00,
    0xff, 0xda, 0x00, 0x06, 0x01, 0x01, 0x00, 0x00,
    0x12, 0x34,
    0xff, 0xd9,
  ])
}

interface ThumbnailTiffOptions {
  withIfd1?: boolean
  declaredLength?: number
  offsetBias?: number
}

/** Little-endian TIFF whose IFD1 carries a real JPEG thumbnail (tags 0x0201 / 0x0202). */
function makeTiffWithThumbnail(thumbnail: Uint8Array, { withIfd1 = true, declaredLength, offsetBias = 0 }: ThumbnailTiffOptions = {}): Uint8Array {
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const writeU16 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff)
  const writeU32 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
  // IFD0 at 8: one Orientation tag, then next-IFD pointer.
  writeU16(1)
  writeU16(0x0112); writeU16(3); writeU32(1); writeU16(1); writeU16(0)
  if (!withIfd1) {
    writeU32(0)
    return new Uint8Array(bytes)
  }
  writeU32(26)
  // IFD1 at 26: JPEGInterchangeFormat (0x0201) + JPEGInterchangeFormatLength (0x0202).
  writeU16(2)
  writeU16(0x0201); writeU16(4); writeU32(1); writeU32(56 + offsetBias)
  writeU16(0x0202); writeU16(4); writeU32(1); writeU32(declaredLength ?? thumbnail.length)
  writeU32(0)
  for (const value of thumbnail) bytes.push(value)
  return new Uint8Array(bytes)
}

function buildJpegWithTiff(tiff: Uint8Array): Uint8Array {
  const bytes: number[] = [0xff, 0xd8]
  bytes.push(...segment(0xe1, [...textBytes('Exif\0\0'), ...tiff]))
  bytes.push(...segment(0xc0, [8, 0, 2, 0, 2, 1, 1, 0x11, 0]))
  bytes.push(...segment(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0x34, 0xff, 0xd9)
  return new Uint8Array(bytes)
}

describe('EXIF thumbnail extraction', () => {
  const thumbnail = tinyJpeg(4, 3)

  it('returns the exact original IFD1 thumbnail bytes and dimensions', () => {
    const result = extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(thumbnail)))
    expect(result).toMatchObject({
      found: true,
      reason: 'found',
      width: 4,
      height: 3,
      declaredLength: thumbnail.length,
      availableLength: thumbnail.length,
      offset: 56,
      warnings: [],
    })
    expect(Array.from(result.bytes ?? [])).toEqual(Array.from(thumbnail))
    expect(MAX_THUMBNAIL_BYTES).toBe(1024 * 1024)
  })

  it('preserves legacy thumbnail dimension parsing: skips non-marker bytes and standalone SOI, and stops at first valid SOF', () => {
    const sof = (marker: number, width: number, height: number) =>
      segment(marker, [8, (height >> 8) & 255, height & 255, (width >> 8) & 255, width & 255, 1, 1, 0x11, 0])
    const scan = (...parts: number[]) =>
      new Uint8Array([0xff, 0xd8, ...parts, ...segment(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0xff, 0xd9])

    // Legacy jpegDimensions scans non-marker bytes one at a time instead of stopping early.
    const withLeadingJunk = scan(0x00, 0x11, ...segment(0xc0, [8, 0, 5, 0, 7, 1, 1, 0x11, 0]))
    expect(extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(withLeadingJunk)))).toMatchObject({
      found: true,
      reason: 'found',
      width: 7,
      height: 5,
    })

    // Legacy parser skips a standalone SOI marker inside the stream and continues to SOF.
    const withStandaloneSoi = scan(0xff, 0xd8, ...sof(0xc0, 7, 5))
    expect(extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(withStandaloneSoi)))).toMatchObject({
      found: true,
      reason: 'found',
      width: 7,
      height: 5,
    })

    // Legacy parser returns the first valid SOF immediately instead of taking a later SOF.
    const multipleSof = scan(...sof(0xc0, 7, 5), ...sof(0xc2, 9, 8))
    expect(extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(multipleSof)))).toMatchObject({
      found: true,
      reason: 'found',
      width: 7,
      height: 5,
    })

    // A first SOF with zero dimensions is rejected without falling through to a later SOF.
    const zeroThenValid = scan(...sof(0xc0, 0, 0), ...sof(0xc0, 9, 8))
    expect(extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(zeroThenValid)))).toMatchObject({
      found: false,
      reason: 'invalid-thumbnail',
      warnings: ['invalid-thumbnail'],
    })
  })

  it('reports explicit empty results when EXIF or an IFD1 thumbnail is absent', () => {
    expect(extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(thumbnail, { withIfd1: false })))).toMatchObject({
      found: false,
      reason: 'no-thumbnail',
      warnings: ['no-thumbnail'],
    })
    const plainJpeg = new Uint8Array([0xff, 0xd8, ...segment(0xc0, [8, 0, 1, 0, 1, 1, 1, 0x11, 0]), ...segment(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0xff, 0xd9])
    const missing = extractExifThumbnail(plainJpeg)
    expect(missing).toMatchObject({ found: false, reason: 'no-exif', warnings: ['no-exif'] })
    expect(missing.bytes).toBeUndefined()
  })

  it('detects truncated, oversized, invalid and malformed thumbnails without throwing', () => {
    const truncated = extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(thumbnail, { declaredLength: thumbnail.length + 5 })))
    expect(truncated).toMatchObject({
      found: false,
      reason: 'truncated-thumbnail',
      declaredLength: thumbnail.length + 5,
      availableLength: thumbnail.length,
      offset: 56,
    })
    expect(truncated.bytes).toBeUndefined()

    expect(extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(thumbnail)), thumbnail.length - 1)).toMatchObject({
      found: false,
      reason: 'too-large',
      warnings: ['thumbnail-too-large'],
      declaredLength: thumbnail.length,
    })

    const invalidThumb = new Uint8Array([1, 2, 3, 4])
    expect(extractExifThumbnail(buildJpegWithTiff(makeTiffWithThumbnail(invalidThumb)))).toMatchObject({
      found: false,
      reason: 'invalid-thumbnail',
      warnings: ['invalid-thumbnail'],
    })

    const brokenExif = new Uint8Array([0xff, 0xd8, ...segment(0xe1, [...textBytes('Exif\0\0'), 1, 2, 3]), ...segment(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0xff, 0xd9])
    expect(extractExifThumbnail(brokenExif)).toMatchObject({ found: false, reason: 'invalid-exif' })
  })

  it('classifies non-JPEG and truncated JPEG containers as invalid-jpeg', () => {
    expect(extractExifThumbnail(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toMatchObject({ found: false, reason: 'invalid-jpeg' })
    const cut = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x50, 0x45, 0x78])
    expect(extractExifThumbnail(cut)).toMatchObject({ found: false, reason: 'invalid-jpeg' })
  })
})
