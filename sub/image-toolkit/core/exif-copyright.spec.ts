import { describe, expect, it } from 'vitest'

import {
  DEFAULT_COPYRIGHT_CONFIG,
  MAX_COPYRIGHT_TEXT,
  normalizeCopyrightConfig,
  parseImageMetadata,
  verifyJpegCopyright,
  writeJpegCopyright,
} from './exif'

function textBytes(text: string): number[] {
  return Array.from(text).map((char) => char.charCodeAt(0))
}

function segment(marker: number, payload: number[]): number[] {
  const length = payload.length + 2
  return [0xff, marker, (length >>> 8) & 0xff, length & 0xff, ...payload]
}

function makeTiff(options: { withGps?: boolean; withThumbnail?: boolean; artist?: string; copyright?: string } = {}): Uint8Array {
  const { withGps = true, withThumbnail = true, artist, copyright } = options
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const u16 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff)
  const u32 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
  const str = (value: string) => { bytes.push(...textBytes(value), 0) }
  const pad = () => { if (bytes.length % 2) bytes.push(0) }
  const patch = (at: number, value: number) => {
    bytes[at] = value & 0xff
    bytes[at + 1] = (value >>> 8) & 0xff
    bytes[at + 2] = (value >>> 16) & 0xff
    bytes[at + 3] = (value >>> 24) & 0xff
  }
  const entries = 2 + (withGps ? 1 : 0) + (artist !== undefined ? 1 : 0) + (copyright !== undefined ? 1 : 0)
  u16(entries)
  u16(0x010f); u16(2); u32(8)
  const makePatch = bytes.length
  u32(0)
  u16(0x0112); u16(3); u32(1); u16(6); u16(0)
  let gpsPatch = -1
  if (withGps) {
    u16(0x8825); u16(4); u32(1)
    gpsPatch = bytes.length
    u32(0)
  }
  let artistPatch = -1
  if (artist !== undefined) {
    u16(0x013b); u16(2); u32(artist.length + 1)
    artistPatch = bytes.length
    u32(0)
  }
  let copyrightPatch = -1
  if (copyright !== undefined) {
    u16(0x8298); u16(2); u32(copyright.length + 1)
    copyrightPatch = bytes.length
    u32(0)
  }
  const ifd1Patch = bytes.length
  u32(0)
  pad()
  const makeOffset = bytes.length
  str('TestCam')
  pad()
  patch(makePatch, makeOffset)
  if (artist !== undefined) {
    patch(artistPatch, bytes.length)
    str(artist)
    pad()
  }
  if (copyright !== undefined) {
    patch(copyrightPatch, bytes.length)
    str(copyright)
    pad()
  }
  if (withGps) {
    patch(gpsPatch, bytes.length)
    u16(4)
    u16(0x0001); u16(2); u32(2); bytes.push(78, 0, 0, 0)
    u16(0x0002); u16(5); u32(3)
    const latPatch = bytes.length
    u32(0)
    u16(0x0003); u16(2); u32(2); bytes.push(69, 0, 0, 0)
    u16(0x0004); u16(5); u32(3)
    const lonPatch = bytes.length
    u32(0)
    u32(0)
    pad()
    patch(latPatch, bytes.length)
    for (const [n, d] of [[39, 1], [54, 1], [26, 1]]) { u32(n); u32(d) }
    patch(lonPatch, bytes.length)
    for (const [n, d] of [[116, 1], [23, 1], [29, 1]]) { u32(n); u32(d) }
    pad()
  }
  if (withThumbnail) {
    patch(ifd1Patch, bytes.length)
    u16(0)
    u32(0)
  }
  return new Uint8Array(bytes)
}

function buildJpeg(options: { withExif?: boolean; withGps?: boolean; withThumbnail?: boolean; artist?: string; copyright?: string; corruptExif?: boolean } = {}): Uint8Array {
  const { withExif = true, withGps = true, withThumbnail = true, artist, copyright, corruptExif = false } = options
  const bytes: number[] = [0xff, 0xd8]
  bytes.push(...segment(0xe0, [...textBytes('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]))
  if (withExif) {
    const tiff = corruptExif ? new Uint8Array([1, 2, 3, 4]) : makeTiff({ withGps, withThumbnail, artist, copyright })
    bytes.push(...segment(0xe1, [...textBytes('Exif\0\0'), ...tiff]))
  }
  bytes.push(...segment(0xe1, [...textBytes('http://ns.adobe.com/xap/1.0/\0'), ...textBytes('<x:xmpmeta/>')]))
  bytes.push(...segment(0xe2, [...textBytes('ICC_PROFILE\0'), 1, 1, 1, 2, 3]))
  bytes.push(...segment(0xfe, textBytes('comment kept')))
  bytes.push(...segment(0xc0, [8, 0, 2, 0, 2, 1, 1, 0x11, 0]))
  bytes.push(...segment(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0x34, 0x56, 0x78, 0xff, 0xd9)
  return new Uint8Array(bytes)
}

describe('JPEG Artist/Copyright EXIF writer', () => {
  it('writes only selected tags, preserves GPS/other metadata and leaves non-EXIF bytes unchanged', () => {
    const original = buildJpeg({ artist: 'Old Artist', copyright: 'Old Copyright' })
    const result = writeJpegCopyright(original, { artist: 'New Artist', copyright: '© 2026 New Copyright' })
    expect(result).toMatchObject({
      artist: 'New Artist',
      copyright: '© 2026 New Copyright',
      gpsPreserved: true,
      bytesOutsideExifUnchanged: true,
      verified: true,
    })
    const meta = parseImageMetadata(result.bytes, 'out.jpg', result.bytes.length)
    expect(meta).toMatchObject({ format: 'jpeg', hasExif: true, hasGps: true, hasXmp: true, hasIcc: true, hasComments: true, hasThumbnail: true, orientation: 6, width: 2, height: 2 })
    expect(meta.gps?.latitude).toBeCloseTo(39.907222, 5)
    expect(meta.gps?.longitude).toBeCloseTo(116.391389, 5)
    expect(meta.tags).toEqual(expect.arrayContaining([
      expect.objectContaining({ group: 'IFD0', key: 'Make', value: 'TestCam' }),
      expect.objectContaining({ group: 'IFD0', key: 'Artist', value: 'New Artist' }),
      expect.objectContaining({ group: 'IFD0', key: 'Copyright', value: '© 2026 New Copyright' }),
    ]))
    expect(verifyJpegCopyright(original, result.bytes, { artist: 'New Artist', copyright: '© 2026 New Copyright' })).toMatchObject({ verified: true, gpsPreserved: true, bytesOutsideExifUnchanged: true })
    // Scan data and other segments are byte-identical; only the EXIF APP1 segment changed.
    expect(result.bytes.subarray(-8)).toEqual(original.subarray(-8))
  })

  it('inserts a new EXIF APP1 when the JPEG has no EXIF and preserves all original bytes', () => {
    const original = buildJpeg({ withExif: false })
    const result = writeJpegCopyright(original, { artist: 'Only Artist', copyright: '' })
    expect(result).toMatchObject({ artist: 'Only Artist', copyright: '', gpsPreserved: true, bytesOutsideExifUnchanged: true, verified: true })
    const meta = parseImageMetadata(result.bytes, 'new.jpg', result.bytes.length)
    expect(meta).toMatchObject({ hasExif: true, hasGps: false, hasXmp: true, hasIcc: true, hasComments: true, width: 2, height: 2 })
    expect(meta.tags).toEqual(expect.arrayContaining([expect.objectContaining({ group: 'IFD0', key: 'Artist', value: 'Only Artist' })]))
    expect(meta.tags.find((tag) => tag.key === 'Copyright')).toBeUndefined()
  })

  it('normalizes config and rejects empty, unsupported, corrupt and oversized cases', () => {
    expect(normalizeCopyrightConfig(undefined)).toEqual({ config: DEFAULT_COPYRIGHT_CONFIG, warnings: [] })
    expect(normalizeCopyrightConfig({ artist: 42, copyright: 'x'.repeat(MAX_COPYRIGHT_TEXT + 5) })).toEqual({
      config: { artist: '', copyright: 'x'.repeat(MAX_COPYRIGHT_TEXT) },
      warnings: [
        { field: 'artist', reason: 'expected-string' },
        { field: 'copyright', reason: 'max-256' },
      ],
    })
    expect(normalizeCopyrightConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => writeJpegCopyright(buildJpeg(), {})).toThrowError(/Artist or Copyright/)
    expect(() => writeJpegCopyright(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), { artist: 'A' })).toThrowError(/only JPEG/)
    expect(() => writeJpegCopyright(buildJpeg({ corruptExif: true }), { artist: 'A' })).toThrowError(/EXIF could not be updated safely/)
  })
})
